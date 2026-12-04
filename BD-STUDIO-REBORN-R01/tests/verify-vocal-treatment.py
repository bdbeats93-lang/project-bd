"""Run against Vite: pip install playwright; playwright install chromium; python tests/verify-vocal-treatment.py."""
import base64
import json
import math
import os
import struct
from playwright.sync_api import sync_playwright

base=os.getenv('BD_TEST_URL','http://127.0.0.1:5173')
rate=16000
pcm=base64.b64encode(b''.join(struct.pack('<f',
    .017*math.sin(2*math.pi*1400*i/rate)+(.55 if .42<i/rate<1.53 else 0)*math.sin(2*math.pi*223*i/rate))
    for i in range(2*rate))).decode()
raw={'rate':rate,'channels':[pcm]}
fixture={'format':'bd-studio-project','name':'Treatment Test','patternName':'Beat','patternId':'start','master':78,'bpm':120,
         'channels':[{'id':'test1','name':'Drum 1','steps':[False]*16,'volume':100,'muted':False},
                     {'id':'test2','name':'Drum 2','steps':[False]*16,'volume':100,'muted':False}],
         'audioClips':[{'id':'untouched','name':'Lead Take','buffer':raw,'start':0,'track':0,'region':'playlist','offset':0,'duration':1,'gain':1},
                       {'id':'to-treat','name':'Lead Take','buffer':raw,'start':4,'track':1,'region':'playlist','offset':.1,'duration':1.4,'gain':.81,
                        'playbackRate':1.12,'preservePitch':True,'vocalSource':1,'pan':-21}]}
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    p=browser.new_page(viewport={'width':1052,'height':974},accept_downloads=True)
    p.set_default_timeout(12000)
    p.add_init_script('window.showSaveFilePicker=undefined')
    p.goto(base)
    p.locator('dialog.bd-startup-intro').wait_for(state='hidden')
    def btn(name):return p.get_by_role('button',name=name,exact=True)
    def menu(parent,item):
        btn(parent).click()
        p.locator('#studio-menu').get_by_role('button',name=item,exact=True).click()
    def open_project(data):
        btn('FILE').click()
        with p.expect_file_chooser() as picker:
            p.locator('#studio-menu').get_by_role('button',name='Open project…',exact=True).click()
        picker.value.set_files({'name':'test.bdstudio.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
        p.get_by_role('textbox',name='Project name').wait_for()
    def save():
        with p.expect_download() as downloaded:btn('Save').click()
        return json.loads(downloaded.value.path().read_text())
    open_project(fixture)
    menu('VIEW','Playlist')
    target=p.locator('.playlist-audio-clip[data-audio-select="to-treat"]')
    p.locator('.track-grid[data-playlist-track="1"]').get_by_role('slider',name='Clip gain: Lead Take',exact=True).press('Enter')
    btn('Treat in Vocal Studio').click()
    treatment=p.get_by_role('region',name='Vocal treatment',exact=True)
    treatment.wait_for()
    chooser=treatment.get_by_role('combobox',name='Choose Playlist take',exact=True)
    assert chooser.input_value()=='to-treat'
    assert treatment.locator('.vocal-grid').count()==0
    assert treatment.get_by_role('img',name='Waveform of Lead Take',exact=True).locator('path').count()>30
    assert treatment.get_by_role('button',name='Record in Playlist',exact=True).count()==0
    btn('Audition Original').click()
    p.wait_for_function("document.querySelector('.treatment-audition button').getAttribute('aria-pressed')==='true'")
    btn('Audition Treated').click()
    p.wait_for_function("document.querySelectorAll('.treatment-audition button')[1].getAttribute('aria-pressed')==='true'")
    p.wait_for_function("parseFloat(document.querySelector('[data-live-peak]').textContent)>-16",timeout=6000)
    clock=treatment.locator('[aria-label="Audition elapsed"]')
    identity=clock.get_attribute('data-session')
    at=float(clock.get_attribute('data-elapsed'))
    ceiling=treatment.get_by_role('slider',name='Output ceiling',exact=True)
    ceiling.press('Home')
    p.wait_for_function("""()=>{
     const peak=parseFloat(document.querySelector('[data-live-peak]').textContent)
     return peak>-21&&peak<=-17.85
    }""")
    assert clock.get_attribute('data-session')==identity and float(clock.get_attribute('data-elapsed'))>at
    presence=treatment.get_by_role('slider',name='Presence EQ',exact=True)
    box=presence.bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x,y-38,steps=6);p.mouse.up()
    assert float(presence.input_value())>0 and clock.get_attribute('data-session')==identity
    assert treatment.get_by_role('img',name='Compression transfer model',exact=True).count()==1
    rack=treatment.get_by_label('Vocal restoration effects',exact=True)
    assert rack.locator('.vocal-extra-module').count()==6
    hum=rack.get_by_role('button',name='50 Hz',exact=True)
    hum.click()
    assert hum.get_attribute('aria-pressed')=='true' and clock.get_attribute('data-session')==identity
    warmth=rack.get_by_role('slider',name='Warmth amount',exact=True)
    warmth.press('End')
    assert warmth.input_value()=='100' and clock.get_attribute('data-session')==identity
    if os.getenv('BD_TEST_SCREENSHOT'):p.screenshot(path=os.environ['BD_TEST_SCREENSHOT'])
    chooser.select_option('untouched')
    assert btn('Stop audition').is_disabled()
    chooser.select_option('to-treat')
    btn('Replace in Playlist').click()
    btn('Restore original').wait_for()
    treatment.get_by_role('button',name='Playlist',exact=True).click()
    assert p.locator('.playlist-audio-clip').count()==2
    assert target.get_attribute('data-clip-start')=='4'
    data=save()
    a,b=data['audioClips']
    assert a['buffer']==raw and a['id']=='untouched' and a.get('originalVocalBuffer') is None
    assert b['buffer']!=raw and b['originalVocalBuffer']==raw
    for key in ('id','start','track','duration','offset','gain','playbackRate','preservePitch','vocalSource','pan'):
        assert b[key]==fixture['audioClips'][1][key],key
    p.locator('.track-grid[data-playlist-track="1"]').get_by_role('slider',name='Clip gain: Lead Take',exact=True).press('Enter')
    btn('Treat in Vocal Studio').click()
    btn('Restore original').click()
    assert btn('Restore original').count()==0
    p.keyboard.press('Meta+z')
    btn('Restore original').wait_for()
    open_project(data)
    if not treatment.is_visible():menu('VIEW','Vocal Studio')
    p.wait_for_function("document.querySelector('[aria-label=\"Choose Playlist take\"]')?.value===''")
    chooser.select_option('to-treat')
    assert btn('Audition Treated').is_enabled()
    btn('Restore original').click()
    restored=save()['audioClips'][1]
    assert restored['buffer']==raw and restored.get('originalVocalBuffer') is None
    treatment.get_by_role('button',name='Playlist',exact=True).click()
    p.locator('.playlist-recorder').first.wait_for()
    print('PASS: live original/treated, audible changes without restart, exact replacement, unchanged position/routing, undo, save/reopen/restore, recording only in Playlist.')
