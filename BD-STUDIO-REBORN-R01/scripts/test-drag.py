"""E2E: with Vite running, run python scripts/test-drag.py (requires Playwright).
Set BD_TEST_URL to a local dev or preview server; optionally set BD_CHROMIUM.
"""
from os import environ
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'), args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport=dict(width=1440,height=1000))
 p.set_default_timeout(5000)
 errs=[]
 p.on('pageerror',lambda e:errs.append(str(e)))
 p.goto(environ.get('BD_TEST_URL', 'http://127.0.0.1:5173/'))
 p.get_by_role('button',name='Piano Roll',exact=True).click()
 def at(loc, dx=.5,dy=.5):
  box=loc.bounding_box()
  assert box,loc
  return box['x']+box['width']*dx,box['y']+box['height']*dy
 a=p.locator('[data-piano-pitch="81"][data-piano-step="1"]')
 a.click()
 n=p.locator('.piano-note-region')
 assert n.count()==1
 c=a.bounding_box()['width']
 def drag(loc,dx,dy,button='left',modifier=None,cancel=False,ghost='.piano-drag-preview'):
  x,y=at(loc)
  p.mouse.move(x,y)
  if modifier: p.keyboard.down(modifier)
  p.mouse.down(button=button)
  p.mouse.move(x+dx*.6,y+dy*.6,steps=9)
  previous=p.locator('.piano-note-region' if ghost=='.piano-drag-preview' else '.playlist-pattern-clip,.playlist-audio-clip').evaluate_all('(elements)=>elements.map(e=>e.dataset.notePosition ?? e.dataset.clipStart)')
  g=p.locator(ghost)
  g.wait_for(state='visible')
  assert g.bounding_box()['width']>0
  if environ.get('BD_DRAG_SCREENSHOTS') and not cancel:
   p.screenshot(path=environ['BD_DRAG_SCREENSHOTS']+'/'+ghost[1:]+'.png')
  assert previous==p.locator('.piano-note-region' if ghost=='.piano-drag-preview' else '.playlist-pattern-clip,.playlist-audio-clip').evaluate_all('(elements)=>elements.map(e=>e.dataset.notePosition ?? e.dataset.clipStart)')
  p.mouse.move(x+dx,y+dy)
  if cancel: p.keyboard.press('Escape')
  p.mouse.up(button=button)
  if modifier: p.keyboard.up(modifier)
  g.wait_for(state='hidden')
 drag(n,2*c,20)
 assert float(n.get_attribute('data-note-position'))==3
 assert p.locator('[data-piano-pitch="80"]').locator('..').locator('.piano-note-region').count()==1
 drag(n,c*1.35,-20,'right')
 first=float(n.get_attribute('data-note-position'))
 assert 4.2<first<4.5,first
 drag(n,c*.6,20,modifier='Alt')
 second=float(n.get_attribute('data-note-position'))
 assert .5<second-first<.7,(first,second)
 drag(n,c*1.5,20,'right',cancel=True)
 assert float(n.get_attribute('data-note-position'))==second
 drag(n.locator('[data-note-edge="end"]'),c,0)
 assert float(n.get_attribute('data-note-duration'))==3
 assert n.count()==1
 print('Piano: primary snapped, physical right and Alt free, Escape cancels, edge resizes')
 p.get_by_role('button',name='Playlist',exact=True).click()
 p.locator('[data-track="0"][data-bar="0"]').click()
 pat=p.locator('.playlist-pattern-clip')
 track=p.locator('[data-playlist-track="0"]')
 per_beat=track.bounding_box()['width']/64
 dy=at(p.locator('[data-playlist-track="1"]'))[1]-at(track)[1]
 drag(pat,per_beat*5.7,dy,ghost='.playlist-drag-preview')
 assert p.locator('[data-playlist-track="1"] .playlist-pattern-clip').count()==1
 assert float(pat.get_attribute('data-clip-start'))==4
 drag(pat,per_beat*2.35,0,'right',ghost='.playlist-drag-preview')
 s=float(pat.get_attribute('data-clip-start'))
 assert 6.1<s<6.6,s
 drag(pat,per_beat*1.55,0,modifier='Alt',ghost='.playlist-drag-preview')
 s2=float(pat.get_attribute('data-clip-start'))
 assert 1.3<s2-s<1.8,(s,s2)
 drag(pat,per_beat*5,0,'right',cancel=True,ghost='.playlist-drag-preview')
 assert float(pat.get_attribute('data-clip-start'))==s2
 p.keyboard.press('Control+z')
 assert float(pat.get_attribute('data-clip-start'))==s
 p.keyboard.press('Control+Shift+z')
 assert float(pat.get_attribute('data-clip-start'))==s2
 print('Playlist: cross-track snapped, physical right and Alt free, cancel, undo/redo')
 p.get_by_role('button',name='Kicks',exact=True).click()
 p.get_by_role('button',name='Kick · Built-in',exact=True).drag_to(p.locator('[data-track="2"][data-bar="1"]'))
 t=p.locator('[data-playlist-track="2"]')
 aud=t.locator('.playlist-audio-clip')
 aud.wait_for()
 audstart=float(aud.get_attribute('data-clip-start'))
 drag(aud,per_beat*2.3,0,'right',ghost='.playlist-drag-preview')
 audend=float(aud.get_attribute('data-clip-start'))
 assert 2.0<audend-audstart<2.6
 slider=t.get_by_role('slider',name='Clip gain: Kick')
 slider.focus(); p.keyboard.press('ArrowDown'); assert slider.get_attribute('aria-valuenow')=='-1'
 print('Audio: sample drop, free move and clip gain')
 assert not errs,errs
 b.close()
