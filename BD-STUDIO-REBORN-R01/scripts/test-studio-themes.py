"""E2E: with Vite running, run python scripts/test-studio-themes.py (Playwright)."""
from os import environ
from pathlib import Path
from playwright.sync_api import sync_playwright

url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
expected={'emerald':'Signature Emerald','inferno':'INFERNO','midnight':'Midnight Blue','nebula':'Nebula Violet','aperture':'Aperture Gold'}
pictures=environ.get('BD_TEST_SCREENSHOTS')

with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 for width,height in [(1052,680),(1440,1000)]:
  page=browser.new_page(viewport={'width':width,'height':height})
  errors=[]
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.goto(url)
  page.locator('.bd-startup-intro').wait_for(state='hidden')
  root=page.locator('.signature-workspace')
  assert root.get_attribute('data-studio-theme')=='emerald'
  def open_picker():
   page.get_by_role('button',name='OPTIONS',exact=True).click()
   page.get_by_role('button',name='Workspace theme…',exact=True).click()
   dialog=page.get_by_role('dialog',name='Workspace theme')
   assert dialog.locator('[data-theme-card]').count()==5
   return dialog

  dialog=open_picker()
  if pictures: page.screenshot(path=str(Path(pictures)/f'bd-theme-chooser-{width}.png'))
  palette={}
  for key,name in expected.items():
   card=dialog.get_by_role('button',name=name,exact=False)
   card.focus()
   page.keyboard.press('Space')
   assert root.get_attribute('data-studio-theme')==key
   assert card.get_attribute('aria-pressed')=='true'
   palette[key]=root.locator('.topbar').evaluate('(it)=>getComputedStyle(it).backgroundImage')
  assert len(set(palette.values()))==5,palette
  page.keyboard.press('Escape')
  dialog.wait_for(state='hidden')
  dialog=open_picker()
  dialog.get_by_role('button',name='INFERNO',exact=False).click()
  dialog.get_by_role('button',name='Close workspace theme').click()
  assert 'inferno-skull' in root.locator('.sound-pack-plate').evaluate('(it)=>getComputedStyle(it).backgroundImage')
  if pictures: page.screenshot(path=str(Path(pictures)/f'bd-theme-inferno-{width}.png'))
  page.reload()
  page.locator('.bd-startup-intro').wait_for(state='hidden')
  assert root.get_attribute('data-studio-theme')=='inferno'
  dialog=open_picker()
  dialog.get_by_role('button',name='Signature Emerald',exact=False).click()
  dialog.get_by_role('button',name='Close workspace theme').click()
  assert root.get_attribute('data-studio-theme')=='emerald'
  assert not errors,errors
  page.close()
 browser.close()
 print('Five themes change chrome, keyboard selection/Escape work, Inferno has artwork, palette persists, two desktop widths')
