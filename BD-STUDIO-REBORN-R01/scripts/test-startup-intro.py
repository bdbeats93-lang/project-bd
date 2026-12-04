"""E2E: with Vite running, run python scripts/test-startup-intro.py (Playwright)."""
from os import environ
from time import monotonic

from playwright.sync_api import sync_playwright

url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=browser.new_page(viewport={'width':1440,'height':1000})
 page.set_default_timeout(5000)
 errors=[]
 page.on('pageerror',lambda error: errors.append(str(error)))
 page.goto(url,wait_until='domcontentloaded')
 intro=page.get_by_role('dialog',name='BD Studio opening')
 skip=intro.get_by_role('button',name='Skip intro')
 intro.wait_for()
 assert intro.get_by_role('region',name='BD INFERNO pre-intro').is_visible()
 assert not intro.get_by_text('PROFESSIONAL EDITION').is_visible()
 assert skip.evaluate('(e) => e.getBoundingClientRect().width > 45')
 assert page.locator('.topbar .menu button').first.evaluate('(e) => {e.focus(); return document.activeElement!==e}') # inert under the modal
 page.keyboard.press('Escape')
 intro.wait_for(state='hidden')
 assert page.get_by_role('button',name='FILE',exact=True).is_visible()

 page.reload(wait_until='domcontentloaded')
 skip.click()
 intro.wait_for(state='hidden')
 assert page.get_by_role('button',name='FILE',exact=True).is_visible()

 page.reload(wait_until='domcontentloaded')
 start=monotonic()
 intro.wait_for()
 if environ.get('BD_INTRO_SCREENSHOT'):
  page.wait_for_timeout(680)
  page.screenshot(path=environ['BD_INTRO_SCREENSHOT'])
 intro.get_by_text('PROFESSIONAL EDITION').wait_for()
 assert not intro.get_by_role('region',name='BD INFERNO pre-intro').is_visible()
 intro.wait_for(state='hidden')
 assert 3.8<monotonic()-start<5
 assert page.get_by_role('button',name='FILE',exact=True).is_visible()
 assert not errors,errors

 reduced=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
 reduced.goto(url,wait_until='domcontentloaded')
 still=reduced.get_by_role('dialog',name='BD Studio opening')
 start=monotonic()
 still.wait_for()
 portrait=still.locator('.bd-preintro-portrait img')
 assert portrait.evaluate('(e) => getComputedStyle(e).animationName')=='none'
 assert portrait.bounding_box()['width']<=390
 still.get_by_text('PROFESSIONAL EDITION').wait_for()
 wordmark=still.locator('.bd-intro-wordmark')
 assert wordmark.evaluate('(e) => getComputedStyle(e).animationName')=='none'
 assert wordmark.bounding_box()['width']<=390
 still.wait_for(state='hidden')
 assert 3.8<monotonic()-start<5
 browser.close()
 print('Two-stage INFERNO → Signature; automatic, Escape and button dismissal; inert editor; static reduced motion all passed')
