"""E2E: Project Vault in the main editor, with Playwright and a running Vite preview."""
from io import BytesIO
from os import environ
from wave import open as wave_open
import json
from playwright.sync_api import sync_playwright

pcm=BytesIO()
with wave_open(pcm,'wb') as wav:
 wav.setparams((1,2,16000,0,'NONE','raw'))
 wav.writeframes((b'\x00\x18\x00\xe8')*8000)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1440,'height':1000},accept_downloads=True)
 # Headless browser: exercise the download fallback instead of the OS dialog.
 p.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
 p.set_default_timeout(6000)
 errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
 p.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'))
 p.locator('.bd-startup-intro').wait_for(state='hidden')
 def menu(name):
  p.get_by_role('button',name='FILE',exact=True).click()
  p.get_by_role('button',name=name,exact=True).click()
 def vault():
  menu('Project Vault…')
  return p.get_by_role('dialog',name='Project Vault')
 def close_vault(panel):
  panel.get_by_role('button',name='Close Project Vault').click()
  panel.wait_for(state='hidden')
 def title(value):
  p.get_by_role('textbox',name='Project name').fill(value)
 title('Vocal Draft A')
 p.get_by_role('button',name='Kik step 1',exact=True).click()
 p.get_by_label('Choose audio files for Playlist').set_input_files({'name':'Saved Take.wav','mimeType':'audio/wav','buffer':pcm.getvalue()})
 p.locator('.playlist-audio-clip').wait_for()
 first=vault()
 first.get_by_role('button',name='Save snapshot').click()
 first.get_by_text('Snapshot saved: Vocal Draft A.').wait_for()
 close_vault(first)
 title('Vocal Draft B')
 p.get_by_role('button',name='Clap step 5',exact=True).click()
 second=vault()
 second.get_by_role('button',name='Save snapshot').click()
 second.get_by_text('Snapshot saved: Vocal Draft B.').wait_for()
 assert second.get_by_role('listitem').count()==2
 close_vault(second)
 p.reload()
 p.locator('.bd-startup-intro').wait_for(state='hidden')
 assert p.get_by_role('textbox',name='Project name').input_value()=='Untitled Project'
 third=vault()
 third.get_by_role('button',name='Restore Vocal Draft A').wait_for()
 with p.expect_download() as save:
  third.get_by_role('button',name='Download Vocal Draft A').click()
 portable=json.load(open(save.value.path()))
 assert portable['name']=='Vocal Draft A'
 assert portable['audioClips'][0]['buffer']['channels'][0]
 p.once('dialog',lambda dialog:dialog.dismiss())
 third.get_by_role('button',name='Restore Vocal Draft A').click()
 assert third.is_visible()
 p.once('dialog',lambda dialog:dialog.accept())
 third.get_by_role('button',name='Restore Vocal Draft A').click()
 third.wait_for(state='hidden')
 assert p.get_by_role('textbox',name='Project name').input_value()=='Vocal Draft A'
 assert p.get_by_role('button',name='Kik step 1',exact=True).get_attribute('aria-pressed')=='true'
 assert p.get_by_role('button',name='Clap step 5',exact=True).get_attribute('aria-pressed')=='false'
 assert p.locator('.playlist-audio-clip').filter(has_text='Saved Take').count()==1
 if environ.get('BD_VAULT_SCREENSHOT'):
  again=vault()
  again.get_by_role('button',name='Restore Vocal Draft A').wait_for()
  p.screenshot(path=environ['BD_VAULT_SCREENSHOT'])
 assert not errs,errs
 print('Vault saves both versions with real audio, persists through reload, downloads JSON, confirms and restores the older version')
 b.close()
