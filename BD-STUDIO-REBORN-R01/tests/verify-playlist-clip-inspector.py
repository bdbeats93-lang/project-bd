"""Run against Vite: pip install playwright; playwright install chromium; python tests/verify-playlist-clip-inspector.py."""
import json
import os
from playwright.sync_api import sync_playwright

base=os.getenv('BD_TEST_URL','http://127.0.0.1:5173')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':1052,'height':974},accept_downloads=True)
    p.set_default_timeout(12000)
    p.add_init_script('window.showSaveFilePicker=undefined')
    p.goto(base)
    p.locator('dialog.bd-startup-intro').wait_for(state='hidden')
    def btn(name): return p.get_by_role('button',name=name,exact=True)
    def menu(parent,item):
        btn(parent).click()
        p.locator('#studio-menu').get_by_role('button',name=item,exact=True).click()
    menu('VIEW','Playlist')
    p.locator('.arr-cell[data-track="1"][data-bar="0"]').evaluate("""el=>{
      const hz=22050,n=4*hz,data=new ArrayBuffer(44+n*4),v=new DataView(data)
      const tag=(i,str)=>Array.from(str,(c,j)=>v.setUint8(i+j,c.charCodeAt(0)))
      const u=(i,n)=>v.setUint32(i,n,true),s=(i,n)=>v.setUint16(i,n,true)
      tag(0,'RIFF');u(4,36+n*4);tag(8,'WAVE');tag(12,'fmt ');u(16,16);s(20,1);s(22,2);u(24,hz);u(28,hz*4);s(32,4);s(34,16);tag(36,'data');u(40,n*4)
      for(let i=0;i<n;i++)for(let ch=0;ch<2;ch++){
       const t=i/hz,x=(.89*Math.exp(-(t%.35)*9)+.1)*Math.sin(t*2*Math.PI*(ch?350:220))
       v.setInt16(44+i*4+ch*2,Math.round(10000*x),true)
      }
      const ds=new DataTransfer()
      ds.items.add(new File([data],'Drum Loop.wav',{type:'audio/wav'}))
      const r=el.getBoundingClientRect()
      for(const type of ['dragover','drop'])el.dispatchEvent(new DragEvent(type,{bubbles:true,cancelable:true,clientX:r.left+r.width*.16,dataTransfer:ds}))
    }""")
    clip=p.locator('.playlist-audio-clip').first
    gain=p.get_by_role('slider',name='Clip gain: Drum Loop',exact=True).first
    clip.wait_for()
    clip.dblclick(position={'x':9,'y':5})
    inspect=p.get_by_role('dialog',name='Audio Clip · Drum Loop',exact=True)
    inspect.wait_for()
    assert inspect.get_by_role('img',name='Audio waveform of Drum Loop',exact=True).locator('path').count()>30
    inspect.get_by_role('button',name='Close window',exact=True).click()
    old=float(gain.get_attribute('aria-valuenow'))
    xy=gain.bounding_box();x=xy['x']+xy['width']/2;y=xy['y']+xy['height']/2
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x,y+24,steps=6);p.mouse.up()
    now=float(gain.get_attribute('aria-valuenow'))
    assert now<old
    gain.dblclick()
    assert inspect.is_visible() and abs(float(gain.get_attribute('aria-valuenow'))-now)<.01
    inspect.get_by_role('button',name='Reset gain',exact=True).click()
    assert float(gain.get_attribute('aria-valuenow'))==0
    inspect.get_by_role('slider',name='Audio clip gain',exact=True).press('ArrowDown')
    inspect.get_by_role('slider',name='Audio clip pan',exact=True).press('Home')
    inspect.get_by_role('combobox',name='Mode',exact=True).select_option('pitch')
    inspect.get_by_role('slider',name='Audio clip stretch rate',exact=True).press('ArrowRight')
    assert clip.get_attribute('data-stretch-mode')=='pitch' and float(clip.get_attribute('data-clip-rate'))>1
    route=inspect.get_by_role('combobox',name='Mixer destination',exact=True)
    assert 'Automatic' in route.locator('option').first.inner_text()
    route.select_option('kick')
    assert route.input_value()=='kick'
    p.keyboard.press('Meta+z')
    assert route.input_value()==''
    p.keyboard.press('Meta+Shift+z')
    assert route.input_value()=='kick'
    timeline=inspect.get_by_role('spinbutton',name='Timeline start (beats)',exact=True)
    timeline.fill('3.250');timeline.press('Enter')
    assert abs(float(clip.get_attribute('data-clip-start'))-3.25)<1e-6
    trim=inspect.get_by_role('spinbutton',name='Source start (s)',exact=True)
    trim.fill('0.150');trim.press('Enter')
    for effect in ('Normalize','Remove DC offset','Reverse polarity','Swap stereo'):
        inspect.get_by_role('checkbox',name=effect,exact=True).check()
    p.keyboard.press('Meta+z')
    assert not inspect.get_by_role('checkbox',name='Swap stereo',exact=True).is_checked()
    p.keyboard.press('Meta+Shift+z')
    assert inspect.get_by_role('checkbox',name='Swap stereo',exact=True).is_checked()
    if os.getenv('BD_TEST_SCREENSHOT'):
        p.screenshot(path=os.environ['BD_TEST_SCREENSHOT'])
    inspect.get_by_role('button',name='Close window',exact=True).click()
    btn('Playlist Select tool').click()
    clip.click(position={'x':9,'y':5})
    p.keyboard.press('Meta+c')
    btn('Seek to bar 5').press('Enter')
    p.keyboard.press('Meta+v')
    assert p.locator('.playlist-audio-clip').count()==2
    with p.expect_download() as downloaded:
        btn('Save').click()
    data=json.loads(downloaded.value.path().read_text())
    saved=data['audioClips'][0]
    assert saved['track']==1 and saved['mixerDestination']=='kick' and saved['pan']==-100 and saved['offset']==.15 and saved['start']==3.25
    assert saved['preservePitch'] is True and saved['playbackRate']>1 and saved['gain']<1
    assert all(c['mixerDestination']=='kick' and c['pan']==saved['pan'] and c['sampleEffects']==saved['sampleEffects'] for c in data['audioClips'])
    assert saved['sampleEffects']=={'normalize':True,'removeDC':True,'reversePolarity':True,'swapStereo':True}
    btn('FILE').click()
    with p.expect_file_chooser() as picker:
        p.locator('#studio-menu').get_by_role('button',name='Open project…',exact=True).click()
    picker.value.set_files({'name':'inspector-test.bdstudio.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
    clip.wait_for()
    gain.press('Enter')
    assert inspect.get_by_role('checkbox',name='Swap stereo',exact=True).is_checked()
    assert inspect.get_by_role('slider',name='Audio clip pan',exact=True).input_value()=='-100'
    assert route.input_value()=='kick'
    print('Pass: body and gain double-click, gain drag and reset, waveform, timing and routing, real undo/redo, save and reopen.')
