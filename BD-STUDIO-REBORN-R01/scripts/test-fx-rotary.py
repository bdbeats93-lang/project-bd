"""E2E: hit and drag visible FX artwork, and create HALO's Palette automation from the dial."""
from os import environ
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1052,'height':974})
    page.set_default_timeout(10000)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'))
    page.locator('.bd-startup-intro').wait_for(state='hidden')
    def button(name,scope=page):
        return scope.get_by_role('button',name=name,exact=True)
    button('Float Mixer',page.locator('.module-tabs')).click()
    mixer=page.get_by_role('dialog',name='BD MIXER · CONSOLE')
    button('Show insert effects',mixer).click()
    slot=mixer.get_by_label('Effect slot 1',exact=True)
    for name,param in [
        ('vocalDouble','Blend'),('tune','RETUNE'),('noiseGate','Threshold'),('deesser','Threshold'),
        ('drive','Drive'),('compressor','THRESHOLD'),('limiter','THRESHOLD'),('filter','AMOUNT'),('gain','AMOUNT'),
        ('delay','MIX'),('reverb','MIX')
    ]:
        slot.select_option(name)
        button('Edit effect slot 1',mixer).click()
        fx=page.locator('section.floating-window').filter(has=page.locator('.bd-fx-rotary'))
        knob=fx.get_by_role('slider',name=param,exact=True)
        art=knob.locator('xpath=preceding-sibling::*')
        art.scroll_into_view_if_needed()
        box=art.bounding_box()
        assert box and box['width']>=28,(name,box)
        hit=knob.bounding_box()
        for key in ('x','y','width','height'):
            assert abs(hit[key]-box[key])<=1,(name,key,hit,box)
        x,y=box['x']+box['width']/2,box['y']+box['height']/2
        before=float(knob.input_value())
        direction=1 if before>float(knob.get_attribute('max'))-.1*(float(knob.get_attribute('max'))-float(knob.get_attribute('min'))) else -1
        style=art.get_attribute('style')
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x,y+direction*22,steps=6);page.mouse.up()
        assert float(knob.input_value())!=before,name
        assert art.get_attribute('style')!=style,name
        knob.press('Home')
        expect(knob).to_have_value(knob.get_attribute('min'))
        if name=='vocalDouble':
            knob.press('ArrowRight')
            assert float(knob.input_value())>0
            if environ.get('BD_FX_ROTARY_SCREEN'):
                page.screenshot(path=environ['BD_FX_ROTARY_SCREEN'])
            knob.click(button='right')
            button('Create Playlist automation').click()
            expect(page.locator('.playlist-automation')).to_contain_text('HALO')
        button('Close window',fx).click()
    assert not errors,errors
    browser.close()
    print('PASS 1052×974: HALO BLEND, INFERNO, SILENCE, SIBILANCE, VOLCANO and Signature FX drag on art; keyboard and right-click automation.')
