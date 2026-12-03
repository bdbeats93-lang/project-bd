"""E2E: with Vite running, run python scripts/test-playlist-import-zoom.py.
Requires Playwright; set BD_TEST_URL or BD_CHROMIUM when needed.
"""
from io import BytesIO
from math import sin, tau
from os import environ
from struct import pack
from wave import open as wave_open

from playwright.sync_api import sync_playwright

pcm=BytesIO()
with wave_open(pcm,'wb') as wav:
 wav.setparams((1,2,16000,0,'NONE','not compressed'))
 wav.writeframes(b''.join(pack('<h', int(7000*sin(tau*220*n/16000))) for n in range(16000)))
sample=pcm.getvalue()

with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=browser.new_page(viewport={'width':1440,'height':1000})
 page.set_default_timeout(6000)
 errors=[]
 page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'))
 page.get_by_role('button',name='Playlist',exact=True).click()

 section=page.get_by_role('region',name='Playlist audio import')
 section.get_by_role('combobox',name='Audio import track').select_option(label='Track 5')
 section.get_by_role('combobox',name='Audio import start bar').select_option(label='3')
 section.get_by_role('combobox',name='Audio import start beat').select_option(label='2')
 with page.expect_file_chooser() as picker:
  section.get_by_role('button',name='Import audio / samples').click()
 picker.value.set_files([
  {'name':'Test Lead.wav','mimeType':'audio/wav','buffer':sample},
  {'name':'Test Double.wav','mimeType':'audio/wav','buffer':sample},
  {'name':'Broken.wav','mimeType':'audio/wav','buffer':b'invalid audio'},
 ])
 lead=page.locator('[data-playlist-track="4"] .playlist-audio-clip').filter(has_text='Test Lead')
 lead.wait_for()
 assert lead.get_attribute('data-clip-start')=='9', lead.get_attribute('data-clip-start')
 assert lead.locator('svg path').count()>10
 assert page.locator('[data-playlist-track="4"] .playlist-audio-clip').count()==2
 assert page.get_by_role('slider',name='Clip gain: Test Lead').get_attribute('aria-valuenow')=='0'
 page.keyboard.press('Control+z')
 assert page.locator('.playlist-audio-clip').count()==0
 page.keyboard.press('Control+Shift+z')
 assert page.locator('.playlist-audio-clip').count()==2

 # File drop uses the same decoder and lands on the chosen grid track/position.
 cell=page.locator('[data-track="6"][data-bar="0"]')
 box=cell.bounding_box()
 dt=page.evaluate_handle('''bytes => {const t=new DataTransfer();
 t.items.add(new File([Uint8Array.from(bytes)],'Dropped.wav',{type:'audio/wav'}));return t}''',list(sample))
 data={'dataTransfer':dt,'clientX':box['x']+8,'clientY':box['y']+7}
 cell.dispatch_event('dragover',data)
 cell.dispatch_event('drop',data)
 page.locator('[data-playlist-track="6"] .playlist-audio-clip').filter(has_text='Dropped').wait_for()

 timeline=page.locator('[data-playlist-track="0"]')
 zoom=page.get_by_role('slider',name='Playlist zoom')
 def width(locator):
  return locator.bounding_box()['width']
 def around(locator):
  rect=locator.bounding_box()
  return rect['x']+rect['width']*.45,rect['y']+12
 def wheel(locator,delta,modifier=True):
  x,y=around(locator)
  return locator.evaluate('''(e,[x,y,delta,ctrl])=>!e.dispatchEvent(new WheelEvent('wheel',
    {bubbles:true,cancelable:true,clientX:x,clientY:y,deltaY:delta,ctrlKey:ctrl}))''',[x,y,delta,modifier])
 def gesture(locator,phase,scale):
  x,y=around(locator)
  return locator.evaluate('''(e,[phase,scale,x,y])=>{
   const ev=new Event(phase,{bubbles:true,cancelable:true})
   Object.assign(ev,{scale,clientX:x,clientY:y});return !e.dispatchEvent(ev)
  }''',[phase,scale,x,y])
 def wait_value(locator,value):
  page.wait_for_function('''([s,v])=>Number(document.querySelector(s)?.value)===v''',
   arg=[f'[aria-label="{locator.get_attribute("aria-label")}"]',value])

 initial=width(timeline)
 x,y=around(timeline)
 # Send an actual Ctrl-wheel through Chromium's browser input path.
 page.mouse.move(x,y);page.keyboard.down('Control');page.mouse.wheel(0,-60);page.keyboard.up('Control')
 wait_value(zoom,65)
 assert width(timeline)>initial*1.5
 after=timeline.bounding_box()
 assert abs((x-after['x'])/after['width']-.45)<.012
 assert not wheel(timeline,50,False)
 assert zoom.input_value()=='65'
 # The Safari event path has its own integration check.
 assert gesture(timeline,'gesturestart',1)
 assert gesture(timeline,'gesturechange',.5)
 wait_value(zoom,32)
 assert width(timeline)<initial
 gesture(timeline,'gestureend',.5)
 assert wheel(timeline,-120)
 wait_value(zoom,84)
 start=lead.get_attribute('data-clip-start')
 assert start=='9'
 # Controls outside the timeline don't suppress browser zoom.
 assert not wheel(section.get_by_role('button'),-30)
 # Test a browser-generated pinch as well as an explicit Ctrl-wheel.
 cdp=page.context.new_cdp_session(page)
 visible=page.locator('.arrangement').bounding_box()
 track=timeline.bounding_box()
 px,py=visible['x']+visible['width']*.45,track['y']+12
 cdp.send('Input.synthesizePinchGesture', {'x':px,'y':py,'scaleFactor':1.3,
          'relativeSpeedFactor':800,'gestureSourceType':'mouse'})
 page.wait_for_function("document.querySelector('[aria-label=\"Playlist zoom\"]').value > 84")
 cdp.send('Input.synthesizePinchGesture', {'x':px,'y':py,'scaleFactor':.75,
          'relativeSpeedFactor':800,'gestureSourceType':'mouse'})
 page.wait_for_function("document.querySelector('[aria-label=\"Playlist zoom\"]').value < 90")

 page.get_by_role('button',name='Piano Roll',exact=True).click()
 piano=page.locator('.piano-grid')
 pzoom=page.get_by_role('slider',name='Piano horizontal zoom')
 first=width(piano)
 assert wheel(piano,-50)
 wait_value(pzoom,37)
 assert width(piano)>first*1.4
 assert gesture(piano,'gesturestart',1)
 assert gesture(piano,'gesturechange',.5)
 wait_value(pzoom,19)
 assert width(piano)<first
 gesture(piano,'gestureend',.5)
 # Pass through to the next view without stale gesture listeners.
 page.get_by_role('button',name='Workspace',exact=True).click()
 assert page.get_by_role('button',name='Import audio / samples').is_visible()
 assert not errors,errors
 if environ.get('BD_DRAG_SCREENSHOTS'):
  page.get_by_role('button',name='Playlist',exact=True).click()
  page.get_by_role('button',name='Reset',exact=True).click()
  page.screenshot(path=environ['BD_DRAG_SCREENSHOTS']+'/bd-playlist-import-zoom.png')
 print('Playlist file chooser, batch, invalid file, undo/redo, native drop, horizontal zoom and anchor, Safari event path, Piano Roll, Workspace')
 browser.close()
