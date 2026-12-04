"""E2E: with Vite running, run python scripts/test-startup-intro.py (Playwright)."""
from os import environ
from time import monotonic

from playwright.sync_api import sync_playwright

url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=[
  '--no-sandbox','--single-process','--no-zygote','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader',
  '--autoplay-policy=no-user-gesture-required'])
 page=browser.new_page(viewport={'width':1366,'height':900})
 page.set_default_timeout(6500)
 errors=[]
 page.on('pageerror',lambda error: errors.append(str(error)))
 page.add_init_script("""new MutationObserver(records=>{
  for (const {target,attributeName} of records) {
   if (!target.matches?.('.bd-startup-intro')) continue
   if (attributeName==='data-stage' && target.dataset.stage==='signature')
    window.bdTestSignatureAt=performance.now()
   if (attributeName==='open' && !target.open) window.bdTestClosedAt=performance.now()
  }
 }).observe(document,{subtree:true,attributes:true,attributeFilter:['data-stage','open']})""")
 page.goto(url,wait_until='domcontentloaded')
 intro=page.get_by_role('dialog',name='BD Studio opening')
 skip=intro.get_by_role('button',name='Skip intro')
 splash=intro.get_by_role('region',name='BD INFERNO pre-intro')
 meter=splash.get_by_role('progressbar')
 field=intro.locator('.bd-intro-field')
 intro.wait_for()
 assert splash.is_visible() and field.is_visible()
 assert not intro.get_by_text('PROFESSIONAL EDITION').is_visible()
 assert skip.is_visible() and not skip.locator('.bd-intro-control-label').is_visible()
 assert meter.is_visible()
 assert page.locator('.topbar .menu button').first.evaluate('(e) => {e.focus(); return document.activeElement!==e}')
 page.keyboard.press('Escape')
 intro.wait_for(state='hidden')
 assert page.locator('.bd-startup-intro audio').evaluate('(e)=>e.paused')
 assert page.get_by_role('button',name='FILE',exact=True).is_visible()

 page.reload(wait_until='domcontentloaded')
 skip.click()
 intro.wait_for(state='hidden')

 page.reload(wait_until='domcontentloaded')
 intro.wait_for()
 if environ.get('BD_REQUIRE_GPU'):
  page.wait_for_function("document.querySelector('.bd-preintro').dataset.gpu==='on'")
 assert not splash.locator(':is(h1,p)').count()
 page.wait_for_function("document.querySelector('.bd-inferno-meter progress').value>=21")
 p1=meter.evaluate('(e)=>e.value')
 if environ.get('BD_INTRO_SCREENSHOT'):
  page.screenshot(path=environ['BD_INTRO_SCREENSHOT'])
 page.wait_for_function("document.querySelector('.bd-inferno-meter progress').value>=53")
 assert meter.evaluate('(e)=>e.value')>p1
 assert intro.locator('audio').evaluate('(e)=>!e.paused&&e.currentTime>1.5')
 assert splash.is_visible() and field.is_visible()
 if environ.get('BD_INTRO_SCREENSHOT'):
  page.screenshot(path=environ['BD_INTRO_SCREENSHOT'].replace('.png','-turn.png'))
 page.wait_for_function("document.querySelector('.bd-inferno-meter progress').value>=88")
 if environ.get('BD_INTRO_SCREENSHOT'):
  page.screenshot(path=environ['BD_INTRO_SCREENSHOT'].replace('.png','-handoff.png'))
 intro.get_by_text('PROFESSIONAL EDITION').wait_for()
 elapsed=page.evaluate("bdTestSignatureAt-Number(document.querySelector('.bd-startup-intro').dataset.startedAt)")
 assert 3950<=elapsed<=4900,elapsed
 assert not splash.is_visible()
 assert field.is_visible() and skip.locator('.bd-intro-control-label').is_visible()
 intro.wait_for(state='hidden')
 elapsed=page.evaluate("bdTestClosedAt-Number(document.querySelector('.bd-startup-intro').dataset.startedAt)")
 assert 5950<=elapsed<=6700,elapsed
 assert not errors,errors

 reduced=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
 reduced.goto(url,wait_until='domcontentloaded')
 still=reduced.get_by_role('dialog',name='BD Studio opening')
 start=monotonic()
 still.wait_for()
 portrait=still.locator('.bd-preintro-portrait img')
 assert portrait.evaluate('(e) => getComputedStyle(e).animationName')=='none'
 assert portrait.bounding_box()['width']<=390
 assert still.locator('.bd-inferno-canvas').evaluate('(e)=>getComputedStyle(e).opacity')=='0'
 reduced.wait_for_function("document.querySelector('.bd-inferno-meter progress').value>=18")
 still.get_by_text('PROFESSIONAL EDITION').wait_for()
 assert still.locator('.bd-intro-wordmark').evaluate('(e) => getComputedStyle(e).animationName')=='none'
 still.wait_for(state='hidden')
 assert 5.7<monotonic()-start<7
 browser.close()
 print('INFERNO WebGL opening, live progress, audio playback, four-second transition, skip and reduced motion passed')
