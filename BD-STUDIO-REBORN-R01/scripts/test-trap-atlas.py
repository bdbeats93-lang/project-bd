"""R14 workflow: add multiple native instruments, arrange editable notes, and save."""
from os import environ
from io import BytesIO
from pathlib import Path
from struct import pack
from wave import open as wave_open
import json
from playwright.sync_api import sync_playwright,expect
url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
pcm=BytesIO()
with wave_open(pcm,'wb') as f:
 f.setparams((1,2,16000,0,'NONE','raw'))
 f.writeframes(b''.join(pack('<h', int(5000*(i%64-32)/32)) for i in range(16000)))
sample=pcm.getvalue()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1500,'height':1000},accept_downloads=True)
 # Headless browser: exercise the download fallback instead of the OS dialog.
 p.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
 p.set_default_timeout(10000)
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('dialog',lambda d:d.accept())
 def button(name):return p.get_by_role('button',name=name,exact=True)
 def file(name):
  button('FILE').click()
  p.locator('#studio-menu').get_by_role('button',name=name,exact=True).click()
 def track(number):return button(f'Rename track {number}').locator('span')
 def drop(number,name):
  grid=p.locator(f'[data-playlist-track="{number-1}"] .arr-cell[data-bar="2"]')
  grid.evaluate("""(node,{name,bytes})=>{
   const dataTransfer=new DataTransfer()
   dataTransfer.items.add(new File([Uint8Array.from(bytes)],name,{type:'audio/wav'}))
   const rect=node.getBoundingClientRect()
   for(const kind of ['dragover','drop'])node.dispatchEvent(new DragEvent(kind,{bubbles:true,cancelable:true,dataTransfer,clientX:rect.left+rect.width*.5}))
  }""",{'name':name,'bytes':list(sample)})
 p.goto(url)
 p.locator('.bd-startup-intro').wait_for(state='hidden')
 assert p.locator('.playlist-track-rename span').all_text_contents()==[f'Track {n}' for n in range(1,9)]
 expect(track(1)).to_have_text('Track 1')
 button('Playlist').click()
 button('Rename track 2').click()
 p.get_by_role('textbox',name='Track 2 name').fill('Topline')
 p.get_by_role('textbox',name='Track 2 name').press('Enter')
 drop(1,'Moon Kick.wav')
 expect(track(1)).to_have_text('Moon Kick')
 p.keyboard.press('Control+z')
 expect(track(1)).to_have_text('Track 1')
 p.keyboard.press('Control+Shift+z')
 expect(track(1)).to_have_text('Moon Kick')
 drop(2,'Piano take.wav')
 p.get_by_text('Piano take',exact=True).wait_for(state='attached')
 expect(track(2)).to_have_text('Topline')
 p.get_by_label('Audio import track').select_option('2')
 p.get_by_label('Choose audio files for Playlist').set_input_files({'name':'FX.wav','mimeType':'audio/wav','buffer':sample})
 expect(p.get_by_text('FX',exact=True).first).to_be_attached()
 expect(track(3)).to_have_text('Track 3')
 for patch,pitch in [('Ember Felt',60),('Pressure 808',48)]:
  button('Instruments').click()
  p.get_by_label('Trap instrument preset').select_option(label=patch)
  button('Audition instrument preset').click()
  expect(p.get_by_text(f'Audition: {patch}',exact=True)).to_be_visible()
  button('Add preset as Rack instrument').click()
  p.locator(f'[data-piano-pitch="{pitch}"][data-piano-step="0"]').click()
 with p.expect_download() as downloaded:file('Save')
 saved=Path(downloaded.value.path()).read_bytes()
 state=json.loads(saved)
 assert state['playlistTrackNames'][:3]==['Moon Kick','Topline','']
 rack={c['name']:c for c in state['channels']}
 assert rack['Ember Felt']['instrumentPresetId']=='ember-felt' and rack['Pressure 808']['instrumentPresetId']=='pressure-808'
 assert {(n['channelId'],n['pitch']) for n in state['notes']}=={(rack['Ember Felt']['id'],60),(rack['Pressure 808']['id'],48)}
 file('New project')
 assert p.locator('.playlist-track-rename span').all_text_contents()==[f'Track {n}' for n in range(1,9)]
 p.locator('input[accept*=".bdstudio"]').set_input_files({'name':'Trap.bdstudio.json','mimeType':'application/json','buffer':saved})
 expect(track(2)).to_have_text('Topline')
 for patch in ('Ember Felt','Pressure 808'):
  expect(p.locator('.channel-name b').get_by_text(patch,exact=True)).to_be_visible()
 assert not errors,errors
 b.close()
 print('Trap Atlas: layered editable instruments; neutral/manual/drop-only names, Undo/Redo, preserving named tracks and save/reopen.')
