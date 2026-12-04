"""E2E: run against Vite dev/preview with Python Playwright."""
from os import environ
from io import BytesIO
from struct import pack
from wave import open as wave_open
import json
from playwright.sync_api import sync_playwright

url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
pcm=BytesIO()
with wave_open(pcm,'wb') as f:
 f.setparams((1,2,16000,0,'NONE','raw'))
 f.writeframes(b''.join(pack('<h', int(5000*(i%64-32)/32)) for i in range(16000)))
sample=pcm.getvalue()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1440,'height':1000},accept_downloads=True)
 # Headless browser: exercise the download fallback instead of the OS dialog.
 p.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
 p.set_default_timeout(6000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.goto(url)
 p.locator('.bd-startup-intro').wait_for(state='hidden')
 def blank():
  assert p.locator('.channel-row .channel-name b').all_text_contents()==['Kik','Clap','Snare','Hit']
  assert p.locator('.channel-row .step-grid button').count()==64
  assert p.locator('.channel-row .step-grid button[aria-pressed=true]').count()==0
  assert p.locator('.playlist-pattern-clip,.playlist-audio-clip,.piano-note-region').count()==0
 blank()
 p.get_by_role('textbox',name='Project name').fill('Before New')
 p.get_by_role('button',name='Kik step 1',exact=True).click()
 p.get_by_role('button',name='Piano Roll',exact=True).click()
 p.locator('[data-piano-pitch="81"][data-piano-step="1"]').click()
 p.get_by_role('button',name='Playlist',exact=True).click()
 p.locator('[data-track="0"][data-bar="0"]').click()
 p.get_by_label('Choose audio files for Playlist').set_input_files({'name':'Saved Vox.wav','mimeType':'audio/wav','buffer':sample})
 p.locator('.playlist-audio-clip').wait_for()
 with p.expect_download() as downloaded:
  p.keyboard.press('Control+s')
 path=downloaded.value.path()
 saved=json.load(open(path))
 assert saved['channels'][0]['steps'][0] and saved['notes'] and saved['audioClips'] and saved['clips']
 p.get_by_role('button',name='FILE',exact=True).click()
 p.once('dialog',lambda d:d.dismiss())
 p.get_by_role('button',name='New project',exact=True).click()
 assert p.get_by_role('textbox',name='Project name').input_value()=='Before New'
 p.get_by_role('button',name='Channel Rack',exact=True).click()
 p.get_by_role('button',name='FILE',exact=True).click()
 p.once('dialog',lambda d:d.accept())
 p.get_by_role('button',name='New project',exact=True).click()
 blank()
 assert p.get_by_role('textbox',name='Project name').input_value()=='Untitled Project'
 assert not p.locator('.bd-startup-intro').is_visible()
 p.keyboard.press('Control+z')
 blank()
 def open_data(data):
  p.get_by_role('button',name='FILE',exact=True).click()
  with p.expect_file_chooser() as picker:
   p.get_by_role('button',name='Open project…',exact=True).click()
  picker.value.set_files({'name':'My project.bdstudio.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
 open_data(saved)
 p.wait_for_function("document.querySelector('[aria-label=\"Project name\"]').value==='Before New'")
 assert p.locator('.channel-row .step-grid button[aria-pressed=true]').count()==1
 assert p.locator('.playlist-pattern-clip').count()==1
 assert p.locator('.playlist-audio-clip').count()==1
 p.get_by_role('textbox',name='Project name').fill('Keep me')
 saved['audioClips'][0]['buffer']={'rate':44100,'channels':['invalid!']}
 open_data(saved)
 p.get_by_text('Invalid project file.',exact=True).wait_for()
 assert p.get_by_role('textbox',name='Project name').input_value()=='Keep me'
 assert p.locator('.playlist-audio-clip').count()==1
 assert not errors,errors
 print('New project: exactly four silent channels, decline/confirm, clear notes/audio/pattern, no intro replay; project save/open and atomic rejection')
 b.close()
