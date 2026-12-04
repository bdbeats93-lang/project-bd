"""R14 E2E: categorized picker, audition, playable preset/drum, and sample chops."""
from os import environ
from io import BytesIO
from pathlib import Path
from struct import pack
from wave import open as wave_open
import base64
import json
from playwright.sync_api import sync_playwright,expect
url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
pcm=BytesIO()
with wave_open(pcm,'wb') as f:
 f.setparams((1,2,16000,0,'NONE','raw'))
 f.writeframes(b''.join(pack('<h', int(5000*(i%64-32)/32)*(1+i//4000)) for i in range(16000)))
sample=pcm.getvalue()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1500,'height':1000},accept_downloads=True)
 # Headless browser: exercise the download fallback instead of the OS dialog.
 p.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
 p.set_default_timeout(10000)
 errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
 def button(name):return p.get_by_role('button',name=name,exact=True)
 def picker():
  button('ADD').click()
  button('Instrument picker…').click()
  return p.get_by_role('dialog',name='Instrument picker')
 p.goto(url)
 p.locator('.bd-startup-intro').wait_for(state='hidden')
 panel=picker()
 expect(panel.get_by_label('Search instruments')).to_be_focused()
 panel.get_by_role('button',name='Pianos & Keys',exact=True).click()
 panel.get_by_label('Search instruments').fill('ember')
 expect(panel.get_by_role('article')).to_have_count(1)
 panel.get_by_role('button',name='Audition Ember Felt').click()
 expect(panel.get_by_role('status')).to_have_text('Audition: Ember Felt')
 if environ.get('BD_PICKER_SCREEN'):p.screenshot(path=environ['BD_PICKER_SCREEN'])
 panel.get_by_role('button',name='Add to Rack · Ember Felt').click()
 expect(p.get_by_label('Piano Roll sound').locator('option:checked')).to_contain_text('Ember Felt')
 p.locator('[data-piano-pitch="60"][data-piano-step="0"]').click()
 panel=picker()
 panel.get_by_role('button',name='Drums',exact=True).click()
 panel.get_by_role('button',name='Add to Rack · BD Hi-Hat').click()
 expect(p.get_by_label('Piano Roll sound').locator('option:checked')).to_contain_text('BD Hi-Hat')
 panel=picker()
 panel.get_by_role('button',name='Sampler',exact=True).click()
 panel.get_by_label('Number of sample chops').select_option(value='4')
 panel.get_by_label('Audio file to slice').set_input_files({'name':'Beat Fixture.wav','mimeType':'audio/wav','buffer':sample})
 expect(p.get_by_label('Piano Roll sound').locator('option:checked')).to_contain_text('Beat Fixture · Chop 1')
 p.locator('[data-piano-pitch="60"][data-piano-step="1"]').click()
 expect(button('Send to Playlist')).to_be_enabled()
 panel=picker()
 panel.get_by_role('button',name='External & MIDI',exact=True).click()
 panel.get_by_role('button',name='External instruments').click()
 expect(p.get_by_role('dialog',name='External instruments')).to_be_visible()
 button('Close External instruments').click()
 with p.expect_download() as downloaded:
  button('FILE').click()
  p.locator('#studio-menu').get_by_role('button',name='Save',exact=True).click()
 data=json.loads(Path(downloaded.value.path()).read_bytes())
 rack={c['name']:c for c in data['channels']}
 assert rack['Ember Felt']['instrumentPresetId']=='ember-felt' and rack['BD Hi-Hat']['sample']['channels']
 chops=[rack[f'Beat Fixture · Chop {i}'] for i in range(1,5)]
 assert len({c['sample']['channels'][0] for c in chops})==4
 for chop in chops:
  length=len(base64.b64decode(chop['sample']['channels'][0]))/4
  assert abs(length-.25*chop['sample']['rate'])<2
 assert any(note['channelId']==chops[0]['id'] for note in data['notes'])
 assert not errors,errors
 b.close()
 print('Rack picker preview, preset and drum insertion, four distinct playable sample chops, and external handoff verified.')
