"""Run against Vite: pip install playwright; playwright install chromium; python tests/verify-piano-velocity.py."""
import json
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'), args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 p=b.new_page(viewport={'width':1360,'height':750})
 p.on('pageerror',lambda e: print('JS error:',e))
 base=os.getenv('BD_TEST_URL','http://127.0.0.1:5173').rstrip('/')
 p.goto(base+'/tests/piano-velocity.html')
 p.get_by_role('region',name='Note velocity timeline').wait_for()
 def align_and_dock():
  maxx,bottom,overflow=p.evaluate('''() => {
   let diffs=[...document.querySelectorAll('.piano-velocity-onset')].map(v=>Math.abs(v.getBoundingClientRect().left-document.querySelector('[data-note-position="'+v.dataset.velocityPosition+'"]').getBoundingClientRect().left))
   const lane=document.querySelector('.piano-velocity-lane'), sc=document.querySelector('.piano-scroll');
   return [Math.max(...diffs),Math.abs(sc.getBoundingClientRect().top+sc.clientHeight-lane.getBoundingClientRect().bottom),sc.scrollWidth-sc.clientWidth]
  }''')
  assert maxx<0.7, maxx
  assert bottom<1.1, bottom
  return overflow
 assert align_and_dock()==0
 p.evaluate('document.querySelector(".piano-scroll").scrollTop=160')
 assert align_and_dock()==0
 p.evaluate('document.querySelector(".piano-scroll").scrollTop=0')
 if os.getenv('BD_TEST_SCREENSHOT'):
  p.screenshot(path=os.environ['BD_TEST_SCREENSHOT'])
 sl=p.get_by_role('slider',name='Velocity A5 step 5.375')
 sl.focus()
 sl.press('ArrowUp')
 assert sl.input_value()=='72', sl.input_value()
 s=lambda:json.loads(p.locator('#fixture-state').text_content())
 assert next(n for n in s() if n['step']==4.375)['velocity']==72
 first=p.get_by_role('slider',name='Velocity F#5 step 1',exact=True)
 sibling=p.get_by_role('slider',name='Velocity C#5 step 1',exact=True)
 muted=p.get_by_role('slider',name='Velocity F#4 step 1 · muted',exact=True)
 assert sibling.input_value()=='61'
 x=first.bounding_box()
 p.mouse.move(x['x']+x['width']/2,x['y']+x['height']*.16)
 p.mouse.down()
 p.mouse.move(x['x']+x['width']/2,x['y']+x['height']*.77,steps=6)
 p.mouse.up()
 assert int(first.input_value())<=35, first.input_value()
 assert sibling.input_value()=='61' and muted.input_value()=='55'
 muted.press('Home')
 assert muted.input_value()=='1' and s()[2]['muted'] is True
 zoom=p.get_by_role('slider',name='Piano horizontal zoom')
 zoom.press('End')
 assert zoom.input_value()=='50' and align_and_dock()>0
 p.evaluate('document.querySelector(".piano-scroll").scrollLeft=502')
 assert align_and_dock()>0
 zoom.press('Home')
 assert align_and_dock()==0
 before=zoom.input_value()
 p.evaluate("""document.querySelector('.note-cell').dispatchEvent(new WheelEvent('wheel',{ctrlKey:true,deltaY:-120,clientX:376,cancelable:true,bubbles:true}))""")
 p.wait_for_function(f"document.querySelector('[aria-label=\"Piano horizontal zoom\"]').value!=='{before}'")
 assert align_and_dock()>=0
 p.evaluate("""document.querySelector('.piano-velocity-time').dispatchEvent(new WheelEvent('wheel',{ctrlKey:true,deltaY:-120,clientX:500,cancelable:true,bubbles:true}))""")
 p.wait_for_function("document.querySelector('.piano-scroll').scrollWidth>document.querySelector('.piano-scroll').clientWidth")
 assert align_and_dock()>0
 print('Pass: chord isolated pointer edit, muted-note keyboard edit, exact fractional alignment at 3 zoom levels, horizontal and vertical scroll, trackpad wheel zoom on grid and lane')

 p.goto(base)
 p.get_by_role('button',name='Show piano roll',exact=True).click()
 editor=p.locator('.r13-piano:visible').first
 editor.get_by_role('button',name='A5 step 3 · empty',exact=True).click()
 created=editor.get_by_role('slider',name='Velocity A5 step 3',exact=True)
 assert created.input_value()=='80'
 created.press('End')
 assert created.input_value()=='100'
 assert editor.locator('[data-piano-pitch="81"][data-piano-step="2"]').get_attribute('title').endswith('velocity 100')
 print('Pass: opened app Piano Roll, drew a note, edited velocity, and note data updated')
