"""Verify manual project saving, replacement labels, and Vocal Studio snap in Chromium."""
import json
from os import environ
from io import BytesIO
from pathlib import Path
from struct import pack
from wave import open as wave_open
from playwright.sync_api import sync_playwright,expect

wav=BytesIO()
with wave_open(wav,'wb') as f:
    f.setparams((1,2,16000,0,'NONE','raw'))
    f.writeframes(b''.join(pack('<h', int(5000*(i%64-32)/32)) for i in range(32000)))
audio={'name':'Dark Air.wav','mimeType':'audio/wav','buffer':wav.getvalue()}
base=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1420,'height':974},accept_downloads=True)
    page.add_init_script("""Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:async opts=>{
        window.pickerName=opts.suggestedName; window.pickerActivated=navigator.userActivation.isActive;
        if(window.cancelSave)throw new DOMException('Cancel','AbortError');
        return {createWritable:async()=>({write:async data=>{window.savedProject=JSON.parse(data)},close:async()=>{window.savedOK=true},abort:async()=>{window.savedOK=false}})};
    }})""")
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(base)
    page.locator('.bd-startup-intro').wait_for(state='hidden')
    def btn(name):
        return page.get_by_role('button',name=name,exact=True)
    def menu(key,item):
        btn(key).click()
        page.locator('#studio-menu').get_by_role('button',name=item,exact=True).click()

    btn('Kik step 1').click()
    page.get_by_role('slider',name='Kik fader',exact=True).press('ArrowDown')
    btn('Channel options: Kik').click()
    btn('Replace instrument').click()
    panel=page.get_by_role('dialog',name='Instrument picker')
    panel.get_by_label('Search instruments').fill('Ember Felt')
    btn('Replace sound · Ember Felt').click()
    rack=page.locator('.channel-row').filter(has_text='Ember Felt')
    expect(rack.locator('.rack-channel-label')).to_have_attribute('title','Ember Felt')
    expect(btn('Ember Felt step 1')).to_have_attribute('aria-pressed','true')
    expect(page.get_by_role('slider',name='Ember Felt fader',exact=True)).to_have_value('99')
    page.keyboard.press('Meta+z')
    expect(btn('Kik step 1')).to_have_attribute('aria-pressed','true')
    page.keyboard.press('Meta+Shift+z')
    expect(btn('Ember Felt step 1')).to_have_attribute('aria-pressed','true')

    menu('VIEW','Vocal Studio')
    btn('Legacy vocal editor').click()
    vocal=page.get_by_role('dialog',name='Legacy vocal editor',exact=True).locator('.vocal-studio')
    vocal.locator('input[accept="audio/*"]').set_input_files(audio)
    wave=vocal.locator('.wave-clip')
    wave.wait_for()
    snap=vocal.get_by_label('Vocal Studio snap')
    snap.select_option('bar')
    def drag_px(item,dx):
        bounds=item.bounding_box()
        x,y=bounds['x']+8,bounds['y']+bounds['height']/2
        page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+dx,y,steps=8);page.mouse.up()
    drag_px(wave,68)
    expect(vocal.locator('.clip-inspector input').first).to_have_value('4')
    snap.select_option('off')
    drag_px(wave,31)
    start=float(vocal.locator('.clip-inspector input').first.input_value())
    assert 6.1<start<6.3,start
    if environ.get('BD_VOCAL_SCREEN'):
        page.screenshot(path=environ['BD_VOCAL_SCREEN'])
    page.get_by_role('dialog',name='Legacy vocal editor',exact=True).get_by_role('button',name='Close window',exact=True).click()
    menu('FILE','Save')
    page.wait_for_function('window.savedOK===true')
    outcome=page.evaluate('({p:window.savedProject,n:window.pickerName,a:window.pickerActivated})')
    assert outcome['n']=='Untitled Project.bdstudio.json' and outcome['a'],outcome
    clip=outcome['p']['audioClips'][0]
    assert abs(clip['start']-start)<1e-8
    assert outcome['p']['channels'][0]['name']=='Ember Felt'
    page.evaluate('window.cancelSave=true;window.savedOK=false;window.savedProject=null')
    page.keyboard.press('Meta+s')
    assert page.evaluate('window.savedProject') is None
    page.evaluate('delete window.showSaveFilePicker')
    page.evaluate('Object.defineProperty(window,"showSaveFilePicker",{value:undefined})')
    with page.expect_download() as downloaded:
        menu('FILE','Save')
    assert json.loads(Path(downloaded.value.path()).read_bytes())['channels'][0]['name']=='Ember Felt'
    assert not errors,errors
    browser.close()
    print('PASS Project picker activation, content, cancel and download fallback; Rack replacement name, steps, Mixer and undo; Vocal snap and free drag.')
