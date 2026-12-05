"""Browser E2E for scoped Trap Atlas editing, undo, project save and automation."""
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
 errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 def button(name):return p.get_by_role('button',name=name,exact=True)
 def menu(menu,name):
  button(menu).click()
  p.locator('#studio-menu').get_by_role('button',name=name,exact=True).click()
 def saved():
  with p.expect_download() as downloaded:menu('FILE','Save')
  return json.loads(Path(downloaded.value.path()).read_bytes())
 p.goto(url)
 p.locator('.bd-startup-intro').wait_for(state='hidden')
 for patch in ('Ember Felt','Pressure 808'):
  button('Instruments').click()
  p.get_by_label('Trap instrument preset').select_option(label=patch)
  button('Add preset as Rack instrument').click()
  p.locator('[data-piano-pitch="60"][data-piano-step="0"]').click()
 menu('PATTERNS','Duplicate pattern')
 button('Edit instrument').click()
 scope=p.get_by_label('Instrument edit target')
 expect(scope.locator('option:checked')).to_have_text('Pressure 808')
 drive=p.get_by_role('slider',name='drive',exact=True)
 expect(drive).to_have_value('0.19')
 drive.press('End')
 expect(drive).to_have_value('1')
 button('Reset to preset').click()
 expect(drive).to_have_value('0.19')
 menu('EDIT','Undo')
 expect(drive).to_have_value('1')
 scope.select_option(label='Ember Felt')
 attack=p.get_by_role('slider',name='attack',exact=True)
 expect(attack).to_have_value('0.006')
 attack.press('End')
 expect(attack).to_have_value('1')
 assert float(drive.input_value()) < .06, 'Piano drive must not inherit 808 drive'
 if environ.get('BD_EDIT_SCREEN'):p.screenshot(path=environ['BD_EDIT_SCREEN'])
 bounds=attack.bounding_box()
 p.mouse.click(bounds['x']+bounds['width']/2,bounds['y']+bounds['height']/2,button='right')
 expect(p.locator('.bd-rotary-menu')).to_be_visible()
 button('Create Playlist automation').click()
 data=saved()
 assert data['voiceSettings']['presetId']=='pressure-808' and data['voiceSettings']['drive']==.19
 for pattern in [data,*data['bank']]:
  rack={c['name']:c for c in pattern['channels']}
  assert rack['Ember Felt']['instrumentVoice']['attack']==1
  assert rack['Pressure 808']['instrumentVoice']['drive']==1
 assert any(l['target']==rack['Ember Felt']['id'] and l['parameter']=='voice:attack' for l in data['lanes'])
 p.reload()
 p.locator('.bd-startup-intro').wait_for(state='hidden')
 p.locator('input[accept*=".bdstudio"]').set_input_files({'name':'Saved.bdstudio.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
 p.get_by_text('Project opened.',exact=True).wait_for()
 button('Instruments').click()
 scope.select_option(label='Ember Felt')
 expect(attack).to_have_value('1')
 scope.select_option(label='Pressure 808')
 expect(drive).to_have_value('1')
 button('Audition instrument preset').click()
 expect(p.get_by_text('Audition: Pressure 808',exact=True)).to_be_visible()
 assert not errors,errors
 b.close()
 print('Trap channel editing: two isolated settings, automation target, reset/undo, all patterns and reopened project verified.')
