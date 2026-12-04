"""Run against Vite: pip install playwright; playwright install chromium; python tests/verify-instrument-rotaries.py."""
import os
import re
from playwright.sync_api import sync_playwright
base=os.getenv('BD_TEST_URL','http://127.0.0.1:5173')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':1052,'height':974})
    p.set_default_timeout(12000)
    p.goto(base)
    def turn(face, slider):
        face.scroll_into_view_if_needed()
        box=face.bounding_box()
        x=box['x']+box['width']/2; y=box['y']+box['height']/2
        assert p.evaluate('(xy)=>document.elementFromPoint(...xy)?.classList.contains("bd-rotary-input")',[x,y]), slider.get_attribute('aria-label')
        slider.press('Home')
        low=float(slider.input_value())
        before=face.locator('i').first.get_attribute('style') if face.locator('i').count() else face.get_attribute('style')
        p.mouse.move(x,y);p.mouse.down();p.mouse.move(x,y-38,steps=6);p.mouse.up()
        high=float(slider.input_value())
        assert high>low,(slider.get_attribute('aria-label'),low,high)
        after=face.locator('i').first.get_attribute('style') if face.locator('i').count() else face.get_attribute('style')
        assert before!=after,(slider.get_attribute('aria-label'),before,after)
        slider.press('ArrowUp')
        assert float(slider.input_value())>high
    p.locator('.module-tabs').get_by_role('button',name=re.compile('^Instruments')).click()
    panel=p.locator('.r13-instrument:visible').first
    for name in ['BD SYNTH','BD KEYS','BD 808 LAB','BD SAMPLER']:
        panel.get_by_role('button',name=name,exact=True).click()
        assert panel.get_attribute('data-instrument')==name
        for param in ('attack','decay','sustain','release','cutoff','drive'):
            slider=panel.get_by_role('slider',name=param,exact=True)
            face=slider.locator('xpath=..')
            assert face.get_attribute('class')=='instrument-knob'
            turn(face,slider)
    slider.press('Shift+F10')
    p.get_by_role('button',name='Create Playlist automation',exact=True).wait_for()
    p.keyboard.press('Escape')
    panel.get_by_role('button',name='Open SUBFORGE Bass',exact=True).click()
    sub=panel.locator('.subforge')
    for face in sub.locator('.subforge-dial').all():
        turn(face,face.get_by_role('slider'))
    for macro in sub.locator('.subforge-macro input').all():
        assert macro.evaluate('e=>getComputedStyle(e).writingMode')=='vertical-lr'
    if os.getenv('BD_TEST_SCREENSHOT'):
        sub.scroll_into_view_if_needed()
        p.screenshot(path=os.environ['BD_TEST_SCREENSHOT'])
    p.locator('.module-tabs').get_by_role('button',name=re.compile('^Workspace')).click()
    for name,selector in [('Kik volume','.bd-rack-knob'),('Kik Rack pan','.bd-rack-knob'),('Kik Mixer volume','.mixer-strip-control'),('Kik pan','.mixer-strip-control'),('Master output','.bd-master-rotary')]:
        slider=p.get_by_role('slider',name=name,exact=True).first
        wrapper=slider.locator('xpath=..')
        assert selector[1:] in wrapper.get_attribute('class')
        face=wrapper.locator('i, .master-dial').first
        turn(face,slider)
    print('Pass: drag and arrow on all 4 instrument variants, all SUBFORGE circular dials, Rack VOL/PAN, Mixer VOL/PAN and Master; faders unchanged; keyboard automation.')
