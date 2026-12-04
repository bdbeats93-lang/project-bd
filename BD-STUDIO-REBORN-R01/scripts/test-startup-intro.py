"""E2E: with Vite running, run python scripts/test-startup-intro.py (Playwright)."""
from os import environ
from playwright.sync_api import sync_playwright

url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=[
  '--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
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
 intro=page.locator('.bd-startup-intro')
 splash=intro.get_by_role('region',name='BD INFERNO pre-intro')
 meter=splash.get_by_role('progressbar')
 field=intro.locator('.bd-intro-field')

 page.goto(url,wait_until='domcontentloaded')
 intro.wait_for()
 assert splash.is_visible() and not field.is_visible()
 assert not intro.get_by_role('button',name='Skip intro').is_visible()
 assert not intro.get_by_text('PROFESSIONAL EDITION').is_visible()
 assert page.locator('.topbar .menu button').first.evaluate('(e) => {e.focus(); return document.activeElement!==e}')
 page.keyboard.press('Escape')
 intro.wait_for(state='hidden')
 assert intro.locator('audio').evaluate('(e)=>e.paused')

 page.reload(wait_until='domcontentloaded')
 intro.wait_for()
 assert splash.evaluate("(e)=>Array.from(e.children).map(c=>c.tagName.toLowerCase()).join(',')==='svg,div'")
 assert splash.locator('svg').evaluate("""(e)=>{
  const b=e.getBoundingClientRect()
  return Math.abs(b.x+b.width/2-innerWidth/2)<1 && Math.abs(b.y+b.height/2-innerHeight/2)<1
 }""")
 page.wait_for_function("document.querySelector('.bd-inferno-meter progress').value>=20")
 p1=meter.evaluate('(e)=>e.value')
 if environ.get('BD_INTRO_SCREENSHOT'):
  page.screenshot(path=environ['BD_INTRO_SCREENSHOT'])
 page.wait_for_function("document.querySelector('.bd-inferno-meter progress').value>=55")
 assert meter.evaluate('(e)=>e.value')>p1
 assert field.evaluate("(e)=>getComputedStyle(e).visibility")=='hidden'
 intro.get_by_text('PROFESSIONAL EDITION').wait_for()
 elapsed=page.evaluate("bdTestSignatureAt-Number(document.querySelector('.bd-startup-intro').dataset.startedAt)")
 assert 3950<=elapsed<=4450,elapsed
 assert not splash.is_visible() and field.is_visible()
 assert intro.get_by_role('button',name='Skip intro').is_visible()
 assert intro.locator('progress').evaluate('(e)=>e.value')==100
 intro.wait_for(state='hidden')
 elapsed=page.evaluate("bdTestClosedAt-Number(document.querySelector('.bd-startup-intro').dataset.startedAt)")
 assert 5950<=elapsed<=6500,elapsed
 assert page.get_by_role('button',name='FILE',exact=True).is_visible()

 sound=page.evaluate("""async () => {
  const src=document.querySelector('.bd-startup-intro audio').src
  const context=new OfflineAudioContext(2,288000,48000)
  const data=await context.decodeAudioData(await (await fetch(src)).arrayBuffer())
  let before=0,after=0
  for(let ch=0;ch<data.numberOfChannels;ch++){
   const samples=data.getChannelData(ch)
   for(let i=0;i<samples.length;i++){
    if(i<192000) before=Math.max(before,Math.abs(samples[i]))
    else after=Math.max(after,Math.abs(samples[i]))
   }
  }
  return [data.duration,before,after]
 }""")
 assert sound[0]==6 and sound[1]==0 and .2<sound[2]<1,sound
 assert not errors,errors

 reduced=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
 reduced.goto(url,wait_until='domcontentloaded')
 still=reduced.locator('.bd-startup-intro')
 still.wait_for()
 assert still.locator('.bd-preintro-icon').bounding_box()['width']<=390
 reduced.wait_for_function("document.querySelector('.bd-inferno-meter progress').value>=18")
 still.get_by_text('PROFESSIONAL EDITION').wait_for()
 assert still.locator('.bd-intro-field').evaluate('(e)=>getComputedStyle(e).animationName')=='none'
 still.get_by_role('button',name='Skip intro').click()
 still.wait_for(state='hidden')
 browser.close()
 print('Centered icon-only opening, progress, exactly four seconds of digital silence, Signature sound and reduced motion passed')
