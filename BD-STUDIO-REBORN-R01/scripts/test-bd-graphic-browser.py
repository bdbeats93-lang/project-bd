"""BD Graphic EQ: Browser → Mixer, independent stereo, genuine meters and project save."""
import json
from os import environ
from playwright.sync_api import expect, sync_playwright
import re

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1420,'height':974},accept_downloads=True)
    page.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
    errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
    page.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'))
    page.locator('.bd-startup-intro').wait_for(state='hidden')
    def button(name,scope=page):
        return scope.get_by_role('button',name=name,exact=True)
    for step in (1,5,9,13):button(f'Kik step {step}').click()
    button('Plugins').click()
    button('Mixer BD').click()
    button('Insert BD Graphic EQ').click()
    plugin=page.get_by_role('region',name='BD Graphic EQ stereo plugin')
    editor=page.locator('.floating-window').filter(has=plugin)
    button('Maximize window',editor).click()
    expect(plugin.get_by_role('slider',name=re.compile(r'Hz gain$'))).to_have_count(60)
    factory=editor.get_by_role('combobox',name='BD Graphic EQ factory preset')
    expect(factory.locator('optgroup option')).to_have_count(24)
    factory.select_option(label='808 Foundation')
    left=plugin.get_by_role('slider',name='Left 40 Hz gain',exact=True)
    right=plugin.get_by_role('slider',name='Right 40 Hz gain',exact=True)
    expect(left).to_have_value('2.2')
    expect(right).to_have_value('2.2')
    button('Link left and right bands',plugin).click()
    right.press('Home')
    expect(right).to_have_value('-6')
    expect(left).to_have_value('2.2')
    expect(plugin.locator('[data-geq-response="left"]')).to_have_count(1)
    assert plugin.locator('[data-geq-response="left"]').get_attribute('d') != plugin.locator('[data-geq-response="right"]').get_attribute('d')
    button('Difference',plugin).click()
    expect(plugin.locator('.bd-geq-diff')).to_be_visible()
    button('Difference',plugin).click()
    button('Switch EQ setup A or B',plugin).click()
    button('Flatten graphic EQ',plugin).click()
    expect(left).to_have_value('0')
    button('Switch EQ setup A or B',plugin).click()
    expect(right).to_have_value('-6')
    page.evaluate('document.activeElement?.blur()')
    page.keyboard.press('Space')
    page.wait_for_function("document.querySelector('.bd-geq meter[aria-label=\"OUT left\"]').value>5")
    page.wait_for_function("document.querySelector('.bd-geq meter[aria-label=\"OUT right\"]').value>5")
    expect(plugin.locator('.bd-geq-fft')).to_have_count(2)
    if environ.get('BD_GRAPHIC_SHOT'):page.screenshot(path=environ['BD_GRAPHIC_SHOT'])
    page.keyboard.press('Space')
    button('Close window',editor).click()
    button('Close window',page.get_by_role('dialog',name='BD MIXER · CONSOLE')).click()
    with page.expect_download() as downloaded:
        button('FILE').click()
        button('Save',page.locator('#studio-menu')).click()
    slot=json.loads(downloaded.value.path().read_bytes())['mix']['master']['slots'][0]
    assert slot['kind']=='bdGraphic' and not slot['bdGraphic']['linked']
    assert slot['bdGraphic']['left']['bands'][2]==2.2 and slot['bdGraphic']['right']['bands'][2]==-6
    assert not errors,errors
    browser.close()
    print('PASS library insert, 60 sliders, 24 presets, linked/unlinked, A/B, difference, real stereo meter/analyzer and portable save.')
