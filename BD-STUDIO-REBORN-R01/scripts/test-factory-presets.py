"""Factory preset browsing and project persistence; all effects at the real UI."""
import json
from os import environ
from playwright.sync_api import expect, sync_playwright

kinds=('eq','compressor','limiter','filter','drive','gain','delay','reverb','tune','vocalDouble','noiseGate','deesser')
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

    button('Show insert effects').click()
    slot=page.get_by_label('Effect slot 1',exact=True)
    for i,kind in enumerate(kinds):
        slot.select_option(kind)
        button('Edit effect slot 1').click()
        dialog=page.get_by_role('dialog').filter(visible=True)
        chooser=dialog.locator('.bd-factory-presets select')
        expect(chooser.locator('optgroup option')).to_have_count(24)
        options=chooser.locator('optgroup option').all_text_contents()
        assert len(set(options))==24
        assert chooser.locator('optgroup').count()>=3
        if i==0:
            button('ACTIVE',dialog).click()
        chooser.select_option(label=options[13])
        factory=dialog.locator('.bd-factory-presets')
        expect(factory.get_by_role('button')).to_have_count(0)
        expect(factory.get_by_role('status')).to_have_text('Loaded · '+options[13])
        if kind=='tune' and environ.get('BD_FACTORY_SCREEN'):
            page.screenshot(path=environ['BD_FACTORY_SCREEN'])
        if i==0:
            expect(button('BYPASS',dialog)).to_be_visible()
        expect(dialog.get_by_role('group',name='Plugin presets',exact=True)).to_be_visible()
        button('Close window',dialog).click()
    assert page.evaluate("!localStorage.getItem('bd-studio-user-presets-v1')"),'Factory banks should not overwrite personal presets'
    final=save()
    assert final['mix']['master']['slots'][0]['kind']=='deesser'
    assert final['mix']['master']['slots'][0]['vocalCleanup']

    button('Plugins').click()
    button('Presets').click()
    button('Factory effect presets').click()
    page.get_by_label('Factory effect plugin',exact=True).select_option('delay')
    presets=page.locator('.bd-browser-factory-chooser .bd-factory-presets')
    browser_names=presets.locator('optgroup option').all_text_contents()
    assert len(browser_names)==24
    presets.locator('select').select_option(label=browser_names[6])
    dialog=page.get_by_role('dialog').filter(visible=True).last
    expect(dialog.locator('.bd-factory-presets optgroup option')).to_have_count(24)
    dialogs=page.get_by_role('dialog').filter(visible=True)
    while dialogs.count():
        button('Close window',dialogs.last).click()
    final=save()
    assert final['mix']['master']['slots'][0]['kind']=='deesser'
    assert final['mix']['master']['slots'][1]['kind']=='delay'
    assert 'feedback' in final['mix']['master']['slots'][1]
    eq=page.locator('.reborn-eq').first
    eq.get_by_text('FACTORY EQ PRESETS · 24',exact=True).click()
    eq_picker=eq.locator('.bd-factory-presets')
    expect(eq_picker.locator('optgroup option')).to_have_count(24)
    eq_picker.locator('select').select_option(label='Lead Pocket')
    eq_saved=save()
    assert eq_saved['mix']['master']['eq'][0]['type']=='highpass'
    assert eq_saved['mix']['master']['eq'][0]['frequency']==76
    chain=page.get_by_label('Vocal chain preset',exact=True)
    page.get_by_text('VOCAL CHAIN PRESETS',exact=True).click()
    expect(chain).to_have_value('')
    chain.select_option(label='Close Lead')
    expect(page.get_by_text('Close Lead added to MASTER.',exact=True)).to_be_visible()
    expect(slot).to_have_value('deesser')
    expect(page.get_by_label('Effect slot 3',exact=True)).to_have_value('noiseGate')
    chain.select_option(label='Wide Ad-libs')
    expect(page.get_by_text('Need 5 free insert slots; 4 available.',exact=True)).to_be_visible()
    expect(page.get_by_label('Effect slot 7',exact=True)).to_have_value('')
    assert not errors,errors
    browser.close()
    print('PASS all factory effect banks in Mixer, instant recall, bypass kept, Browser add in a vacant insert, BD EQ, saved settings and separate user presets.')
