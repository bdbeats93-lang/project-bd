"""Browser E2E for SUBFORGE, native Rack routing and its own Playlist automation."""
from os import environ
from pathlib import Path
import json
from playwright.sync_api import sync_playwright,expect
url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1500,'height':1000},accept_downloads=True)
 # Headless browser: exercise the download fallback instead of the OS dialog.
 p.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
 p.set_default_timeout(10000)
 errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
 def button(name):return p.get_by_role('button',name=name,exact=True)
 p.goto(url)
 p.locator('.bd-startup-intro').wait_for(state='hidden')
 button('Instruments').click()
 button('Open SUBFORGE Bass').click()
 button('Textured bass').click()
 button('Tape Rubble').click()
 button('FFT').click()
 expect(p.get_by_role('img',name='Live bass spectrum')).to_be_visible()
 button('Audition instrument preset').click()
 expect(p.get_by_text('Audition: Tape Rubble',exact=True)).to_be_visible()
 echo=p.get_by_role('slider',name='Subforge Echo',exact=True)
 echo.press('End')
 expect(echo).to_have_value('0.65')
 if environ.get('BD_SUBFORGE_SCREEN'):p.screenshot(path=environ['BD_SUBFORGE_SCREEN'])
 button('Add preset as Rack instrument').click()
 expect(p.get_by_label('Piano Roll sound').locator('option:checked')).to_contain_text('Tape Rubble')
 p.locator('[data-piano-pitch="60"][data-piano-step="0"]').click()
 button('Edit instrument').click()
 expect(echo).to_have_value('0.65')
 bounds=echo.bounding_box()
 p.mouse.click(bounds['x']+bounds['width']/2,bounds['y']+bounds['height']/2,button='right')
 button('Create Playlist automation').click()
 with p.expect_download() as downloaded:
  button('FILE').click()
  p.locator('#studio-menu').get_by_role('button',name='Save',exact=True).click()
 data=json.loads(Path(downloaded.value.path()).read_bytes())
 rack=next(c for c in data['channels'] if c['name']=='Tape Rubble')
 assert rack['instrumentVoice']['bassEcho']==.65 and data['notes'][0]['channelId']==rack['id']
 assert any(l['parameter']=='voice:bassEcho' and l['target']==rack['id'] and l['points'][0]['value']==.65 for l in data['lanes'])
 assert not errors,errors
 b.close()
 print('SUBFORGE preset library, FFT, audition, per-channel macro editing, Rack routing, and automation export verified.')
