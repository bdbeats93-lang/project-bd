"""Drag a real INFERNO sidebar effect to independent Mixer channels/slots."""
import json
from os import environ
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1420,'height':974},accept_downloads=True)
    page.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
    page.set_default_timeout(10000)
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'))
    page.locator('.bd-startup-intro').wait_for(state='hidden')
    def button(name,scope=page):
        return scope.get_by_role('button',name=name,exact=True)
    button('Plugins').click()
    button('INFERNO Pack').click()
    ember=button('Insert INFERNO · EMBER EQ')
    cinder=button('Insert INFERNO · CINDER GRAPHIC')
    mixer=page.locator('.pro-mixer:visible').first
    target=mixer.locator('.strip').filter(has=button('Insert 02'))
    expect(target).to_be_visible()
    controls=mixer.get_by_label('Effect slot 1',exact=True)
    def drag(src,dest,blocked=False):
        dest.scroll_into_view_if_needed()
        src.hover(position={'x':12,'y':9})
        s=src.bounding_box();t=dest.bounding_box()
        sx,sy=s['x']+12,s['y']+9
        tx,ty=t['x']+t['width']/2,t['y']+t['height']/2
        page.mouse.move(sx,sy);page.mouse.down()
        page.mouse.move(sx+18,sy,steps=4)
        page.mouse.move(tx,ty,steps=12);page.mouse.move(tx+1,ty)
        expect(dest).to_have_attribute('data-fx-drop-hover','blocked' if blocked else 'ready')
        if environ.get('BD_FX_DRAG_SCREEN'):
            page.screenshot(path=environ['BD_FX_DRAG_SCREEN'])
        page.mouse.up()
        expect(dest).not_to_have_attribute('data-fx-drop-hover','ready')
    drag(ember,target)
    expect(button('Insert 02',mixer)).to_have_attribute('aria-pressed','true')
    expect(mixer.get_by_role('status').filter(has_text='added to Insert 02')).to_be_visible()
    button('Show insert effects',mixer).click()
    expect(controls).to_have_value('infernoEq')
    first=mixer.locator('.fx-slot').nth(0)
    drag(cinder,first,blocked=True)
    expect(first).not_to_have_attribute('data-fx-drop-hover','blocked')
    expect(controls).to_have_value('infernoEq')
    fourth=mixer.locator('.fx-slot').nth(3)
    drag(cinder,fourth)
    expect(mixer.get_by_label('Effect slot 4',exact=True)).to_have_value('infernoGraphic')
    expect(mixer.get_by_label('Effect slot 2',exact=True)).to_have_value('')
    button('Show insert effects',mixer).click()
    master=mixer.locator('[data-mixer-strip="master"]')
    drag(cinder,master)
    expect(button('MASTER',mixer)).to_have_attribute('aria-pressed','true')
    button('Show insert effects',mixer).click()
    expect(controls).to_have_value('infernoGraphic')
    for index in range(2,11):mixer.get_by_label(f'Effect slot {index}',exact=True).select_option('gain')
    button('Show insert effects',mixer).click()
    drag(ember,master,blocked=True)
    button('Show insert effects',mixer).click()
    expect(controls).to_have_value('infernoGraphic')
    expect(mixer.get_by_label('Effect slot 10',exact=True)).to_have_value('gain')
    with page.expect_download() as downloaded:
        button('FILE').click()
        button('Save',page.locator('#studio-menu')).click()
    channels=json.loads(downloaded.value.path().read_bytes())['mix']
    assert channels['master']['slots'][0]['kind']=='infernoGraphic'
    assert channels['clap']['slots'][0]['kind']=='infernoEq'
    assert channels['clap']['slots'][3]['kind']=='infernoGraphic'
    assert not errors, errors
    browser.close()
    print('PASS native sidebar drag on Insert 02 and Master, highlight, first-free and specific slot, blocked overwrites/full rack and project persistence.')
