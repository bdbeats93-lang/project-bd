"""Browser E2E for Channel Rack context and Insert/Replace preservation."""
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
 p.on('dialog',lambda d:d.accept())
 errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
 def button(name):return p.get_by_role('button',name=name,exact=True)
 def context(name):button('Channel options: '+name).click()
 def cmd(name,action):context(name);button(action).click()
 def steps(name):return [int(x.split()[-1]) for x in p.locator('.step-grid button[aria-pressed=true]').evaluate_all('(nodes)=>nodes.map(n=>n.getAttribute("aria-label"))') if x.startswith(name+' step ')]
 def save():
  with p.expect_download() as downloaded:
   button('FILE').click()
   p.locator('#studio-menu').get_by_role('button',name='Save',exact=True).click()
  return json.loads(Path(downloaded.value.path()).read_bytes())
 p.goto(url)
 p.locator('.bd-startup-intro').wait_for(state='hidden')
 p.locator('.rack-channel-label').first.click(button='right')
 if environ.get('BD_RACK_SCREEN'):p.screenshot(path=environ['BD_RACK_SCREEN'])
 button('Fill each 4 steps').click()
 assert steps('Kik')==[1,5,9,13]
 cmd('Kik','Graph editor · velocity')
 p.get_by_label('Step 1 velocity').press('Home')
 expect(p.get_by_label('Step 2 velocity')).to_be_disabled()
 button('Close channel options').click()
 cmd('Kik','Rotate right')
 assert steps('Kik')==[2,6,10,14]
 cmd('Kik','Rename, color and icon…')
 p.get_by_label('Channel name').fill('Pulse')
 p.get_by_label('Color',exact=True).select_option(value='#d687d7')
 p.get_by_label('Icon',exact=True).select_option(value='drum')
 button('Apply appearance').click()
 cmd('Pulse','Clone channel')
 assert steps('Pulse copy')==[2,6,10,14]
 state=save()
 copy=next(c for c in state['channels'] if c['name']=='Pulse copy')
 assert copy['factorySoundName']=='Kick' and copy['rackColor']=='#d687d7' and copy['stepVelocity'][1]==1 and copy['rackIcon']=='drum'
 cmd('Pulse copy','Delete channel…')
 cmd('Pulse','Open Piano Roll')
 p.locator('[data-piano-pitch="60"][data-piano-step="0"]').click()
 cmd('Pulse','Replace instrument')
 picker=p.get_by_role('dialog',name='Instrument picker')
 expect(picker.get_by_text('Replace Pulse',exact=False)).to_be_visible()
 picker.get_by_role('button',name='Replace sound · Pressure 808').click()
 expect(p.get_by_label('Piano Roll sound').locator('option:checked')).to_contain_text('Pulse')
 assert steps('Pulse')==[2,6,10,14]
 assert p.locator('.piano-note-region').count()==1
 updated=save()
 c=next(c for c in updated['channels'] if c['name']=='Pulse')
 assert c['id']=='kick' and c['instrumentPresetId']=='pressure-808' and c['stepVelocity'][1]==1
 assert updated['notes'][0]['channelId']=='kick'
 cmd('Pulse','Insert instrument')
 picker=p.get_by_role('dialog',name='Instrument picker')
 picker.get_by_role('button',name='Add to Rack · Ember Felt').click()
 updated=save()
 assert [c['name'] for c in updated['channels']][:2]==['Pulse','Ember Felt']
 assert updated['channels'][1]['id']!='kick'
 cmd('Pulse','Copy steps and notes')
 cmd('Clap','Paste steps and notes')
 assert steps('Clap')==[2,6,10,14]
 p.keyboard.press('Control+z')
 assert steps('Clap')==[]
 assert not errors,errors
 b.close()
 print('Rack right-click, velocity, fills, stable drum identity, clone/delete, note-preserving replace, anchored insert, clipboard and undo verified.')
