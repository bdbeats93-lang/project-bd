"""Browser E2E for global Atlas notes → Rack → editable Playlist pattern."""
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
 def draw(pitch,step):p.locator(f'[data-piano-pitch="{pitch}"][data-piano-step="{step}"]').click()
 def save():
  with p.expect_download() as downloaded:
   button('FILE').click()
   p.locator('#studio-menu').get_by_role('button',name='Save',exact=True).click()
  return json.loads(Path(downloaded.value.path()).read_bytes())
 p.goto(url)
 p.locator('.bd-startup-intro').wait_for(state='hidden')
 button('Kik step 1').click()
 button('Instruments').click()
 p.get_by_label('Trap instrument preset').select_option(label='Ember Felt')
 button('Piano Roll').click()
 draw(60,0)
 button('Move notes to new Rack channel').click()
 expect(p.get_by_label('Piano Roll sound').locator('option:checked')).to_contain_text('Ember Felt')
 expect(p.locator('.piano-note-region')).to_have_count(1)
 button('Instruments').click()
 p.get_by_label('Trap instrument preset').select_option(label='Pressure 808')
 button('Add preset as Rack instrument').click()
 expect(button('Send to Playlist')).to_be_disabled()
 draw(48,4)
 button('Send to Playlist').click()
 dialog=p.get_by_role('dialog',name='Send pattern to Playlist')
 expect(dialog).to_be_visible()
 dialog.get_by_label('Pattern destination track').select_option('2')
 bars=dialog.get_by_label('Pattern destination bar')
 bars.press('Home')
 for _ in range(3):bars.press('ArrowDown')
 expect(bars).to_have_value('3')
 if environ.get('BD_PATTERN_SCREEN'):p.screenshot(path=environ['BD_PATTERN_SCREEN'])
 dialog.get_by_role('button',name='Add pattern to Playlist',exact=True).click()
 result=p.locator('.playlist-pattern-clip')
 expect(result).to_have_count(1)
 expect(result).to_have_attribute('data-clip-start','12')
 expect(result).to_have_attribute('aria-label','Track 3, bar 4, clip')
 data=save()
 channels={c['name']:c for c in data['channels']}
 assert channels['Kik']['steps'][0] and len(data['notes'])==2
 assert sorted((n['channelId'],n['pitch']) for n in data['notes'])==sorted([
  (channels['Ember Felt']['id'],60),(channels['Pressure 808']['id'],48)])
 pattern=data['bank'][0]
 assert pattern['id']==data['clips'][0]['pattern']
 assert not any(any(c['steps']) for c in pattern['channels'])
 assert [(n['pitch'],n['step'],n['channelId']) for n in pattern['notes']]==[(48,4,channels['Pressure 808']['id'])]
 p.keyboard.press('Control+z')
 expect(result).to_have_count(0)
 p.keyboard.press('Control+Shift+z')
 expect(result).to_have_count(1)
 result.dblclick()
 expect(p.get_by_role('textbox',name='Pattern name')).to_have_value('Pressure 808 · Pattern')
 expect(p.get_by_label('Piano Roll sound').locator('option:checked')).to_contain_text('Pressure 808')
 expect(p.locator('.piano-note-region')).to_have_count(1)
 draw(50,5)
 assert len(save()['notes'])==2
 assert not errors,errors
 b.close()
 print('Global Piano Roll notes moved to Rack; isolated editable pattern placed, undo/redo and double-click editing verified.')
