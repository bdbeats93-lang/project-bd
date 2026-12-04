"""Cross-feature release verification at the annotated 1257×665 viewport."""
from io import BytesIO
from os import environ
from math import sin, tau
from random import Random
from struct import pack, iter_unpack
from wave import open as wav
import json
from playwright.sync_api import sync_playwright, expect
rng=Random(55)
fixture=BytesIO()
hz=16000
with wav(fixture,'wb') as f:
    f.setparams((1,2,hz,0,'NONE','raw'))
    frames=[]
    for i in range(5*hz):
        t=i/hz
        syllable=max(0,sin(tau*t*2.7))**.45
        envelope=(.18 if t<2.8 else .52)*syllable if .64<t<4.2 else 0
        voice=sum(sin(tau*(162+3*sin(tau*.5*t))*j*t)/j for j in range(1,8))
        frames.append(pack('<h', int(21000*(envelope*voice+.017*(2*rng.random()-1)+.027*sin(tau*60*t)))))
    f.writeframes(b''.join(frames))
raw=fixture.getvalue()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM','/tmp/chromium'), args=['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
    p=b.new_page(viewport={'width':1257,'height':665},accept_downloads=True)
    p.set_default_timeout(12000)
    p.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{configurable:true,value:undefined})")
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'))
    p.locator('.bd-startup-intro').wait_for(state='hidden')
    def btn(name,scope=None):
        return (scope or p).get_by_role('button',name=name,exact=True)
    def menu(parent,item):
        btn(parent).click()
        btn(item,p.locator('#studio-menu')).click()
    def save():
        with p.expect_download() as downloaded:
            menu('FILE','Save')
        return json.loads(downloaded.value.path().read_bytes())
    def load(saved):
        p.locator('input[accept=".json"]').set_input_files({'name':'test.bdstudio.json','mimeType':'application/json','buffer':json.dumps(saved).encode()})
    menu('VIEW','Playlist')
    target=p.locator('.arr-cell[data-track="1"][data-bar="0"]')
    target.evaluate("""(el,raw)=>{
        const dataTransfer=new DataTransfer()
        dataTransfer.items.add(new File([Uint8Array.from(raw)],'Lead Test Voice.wav',{type:'audio/wav'}))
        const b=el.getBoundingClientRect()
        for (const type of ['dragover','drop'])el.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,clientX:b.left+b.width*.2,dataTransfer}))
    }""",list(raw))
    lead=p.locator('.playlist-audio-clip')
    expect(lead).to_have_count(1)
    original=save()
    assert len(original['audioClips'])==1
    print('Fixture imported and portable save intact.')
    lead.dblclick(position={'x':9,'y':5})
    inspector=p.get_by_role('dialog',name='Audio Clip · Lead Test Voice',exact=True)
    expect(inspector).to_be_visible()
    destination=inspector.get_by_role('combobox',name='Mixer destination',exact=True)
    destination.select_option('vocal-0')
    expect(destination).to_have_value('vocal-0')
    btn('Close window',inspector).click()
    routed=save()
    rawclip=original['audioClips'][0]
    routeclip=routed['audioClips'][0]
    assert routeclip['mixerDestination']=='vocal-0'
    assert all(rawclip[k]==routeclip[k] for k in ['buffer','start','duration','offset','id','track'])
    print('Mixer rerouted clip without moving or touching audio.')
    lead.dblclick(position={'x':9,'y':5})
    btn('Treat in Vocal Studio',inspector).click()
    vocal=p.get_by_role('region',name='Vocal treatment',exact=True)
    expect(vocal).to_be_visible()
    expect(vocal.get_by_role('combobox',name='Choose Playlist take')).to_have_value(rawclip['id'])
    vocal.get_by_role('slider',name='Output ceiling').fill('-6')
    btn('Prepare treatment',vocal).click()
    expect(btn('Replace in Playlist',vocal)).to_be_enabled()
    if environ.get("BD_TEST_SCREENSHOT"): p.screenshot(path=environ["BD_TEST_SCREENSHOT"])
    btn('Replace in Playlist',vocal).click()
    expect(btn('Restore original',vocal)).to_be_visible()
    btn('Playlist',vocal).click()
    expect(lead).to_have_count(1)
    treated=save()
    take=treated['audioClips'][0]
    assert len(treated['audioClips'])==1 and take['buffer']!=rawclip['buffer']
    assert take['originalVocalBuffer']==rawclip['buffer']
    assert all(take[k]==routeclip[k] for k in ['mixerDestination','track','start','duration','offset','id','gain'])
    from base64 import b64decode
    samples=tuple(x for (x,) in iter_unpack('<f',b64decode(take['buffer']['channels'][0])))
    assert max(map(abs,samples))<=10**(-6/20)+.0001
    load(treated)
    expect(lead).to_have_count(1)
    lead.dblclick(position={'x':9,'y':5})
    expect(destination).to_have_value('vocal-0')
    btn('Treat in Vocal Studio',inspector).click()
    btn('Restore original',vocal).click()
    expect(btn('Restore original',vocal)).to_have_count(0)
    assert save()['audioClips'][0]['buffer']==rawclip['buffer']
    assert not errors,errors
    print('Vocal treatment kept clip, track and Mixer destination; measured ceiling and original recoverable from saved project.')
