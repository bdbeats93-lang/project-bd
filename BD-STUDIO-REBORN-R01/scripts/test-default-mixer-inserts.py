"""New projects start with Master plus exactly 30 real inserts; old projects stay intact."""
import json
from os import environ
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1420,'height':974},accept_downloads=True)
    page.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'))
    page.locator('.bd-startup-intro').wait_for(state='hidden')
    def button(name,scope=page):
        return scope.get_by_role('button',name=name,exact=True)
    def save():
        with page.expect_download() as downloaded:
            button('FILE').click()
            button('Save',page.locator('#studio-menu')).click()
        return json.loads(downloaded.value.path().read_bytes())
    def load(project):
        page.locator('input[accept*=".bdstudio"]').set_input_files({
            'name':'template.bdstudio.json','mimeType':'application/json','buffer':json.dumps(project).encode()
        })
    mixer=page.locator('.reborn-mixer .mixer-dock > .pro-mixer')
    strips=mixer.locator('.strip-name')
    baseline=['MASTER']+[f'Insert {i:02}' for i in range(1,31)]
    expect(strips).to_have_text(baseline)
    start=save()
    assert len(set(start['mixerOrder']))==30
    assert len(start['mix'])==20
    assert start['mixerOrder'][29]=='bus-default-30'
    button('Kik step 1').click()
    expect(strips.first).to_have_text('MASTER')
    expect(strips.nth(1)).to_have_text('Kik')
    expect(strips.nth(30)).to_have_text('Insert 30')
    button('Kik',mixer).click()
    destination=button('Route Kik to Insert 30',mixer)
    destination.press('Enter')
    expect(destination).to_have_attribute('aria-pressed','true')
    button('Insert 30',mixer).click()
    button('Show insert effects',mixer).click()
    mixer.get_by_label('Effect slot 1',exact=True).select_option('gain')
    button('Show insert effects',mixer).click()
    button('Add Mixer channel',mixer).click()
    expect(strips).to_have_count(32)
    expect(strips.nth(31)).to_have_text('Insert 31')
    after=save()
    assert after['mix']['kick']['routes']['bus-default-30']==100
    assert after['mix']['bus-default-30']['slots'][0]['kind']=='gain'
    assert after['mixerOrder']==start['mixerOrder']  # newly added custom inserts append without renumbering
    legacy={**start,'name':'Mixer legacy order regression','mixerOrder':['bus-legacy','snare'],'neutralMixerNames':False,'mix':{
        'bus-legacy':{**start['mix']['bus-default-30'],'busName':'Legacy Group'},
        'kick':{**start['mix']['bus-default-30'],'routes':{'bus-legacy':76}},
    }}
    load(legacy)
    expect(strips).to_have_count(12)
    expect(strips.nth(1)).to_have_text('Legacy Group')
    expect(strips.nth(2)).to_have_text('Snare')
    reopened=save()
    assert reopened['mix']['kick']['routes']=={'bus-legacy':76}
    assert reopened['mixerOrder']==['bus-legacy','snare']
    page.once('dialog',lambda dialog:dialog.accept())
    button('FILE').click()
    button('New project',page.locator('#studio-menu')).click()
    expect(strips).to_have_text(baseline)
    assert not errors,errors
    browser.close()
    print('PASS 30 real neutral inserts and Master, source activation, routing and plugin on 30, add 31, legacy names/order/routes, New reset.')
