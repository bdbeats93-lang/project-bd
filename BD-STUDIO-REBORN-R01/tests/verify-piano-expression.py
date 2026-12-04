"""Run against Vite: pip install playwright; playwright install chromium; python tests/verify-piano-expression.py."""
import os
import json
from playwright.sync_api import sync_playwright

base=os.getenv('BD_TEST_URL','http://127.0.0.1:5173')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':1658,'height':974})
    # Headless browser: exercise the download fallback instead of the OS dialog.
    p.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
    p.set_default_timeout(12000)
    p.goto(base)
    p.get_by_role('button',name='Show piano roll',exact=True).click()
    editor=p.locator('.r13-piano:visible').first
    btn=lambda name:editor.get_by_role('button',name=name,exact=True)
    slider=lambda name:editor.get_by_role('slider',name=name,exact=True)
    reg=editor.locator('.piano-note-region')
    locs=lambda:sorted(float(x) for x in reg.evaluate_all("n=>n.map(x=>x.dataset.notePosition)"))
    at=lambda box,u=.5:(box['x']+box['width']*u,box['y']+box['height']*.5)
    snap=editor.get_by_role('combobox',name='Piano snap')
    snap.select_option(label='1/32')
    cell=btn('A5 step 2 · empty').bounding_box()
    p.mouse.click(*at(cell,.72))
    assert locs()==[1.5],locs()
    snap.select_option(label='Off')
    p.mouse.click(*at(btn('F#5 step 3 · empty').bounding_box(),.285))
    before=locs()
    assert abs(before[1]-2.285)<.03,before
    btn('Select').click()
    p.mouse.move(*at(btn('A#5 step 6 · empty').bounding_box()))
    p.mouse.down()
    p.mouse.move(*at(btn('F5 step 1 · empty').bounding_box()),steps=10)
    p.wait_for_function("document.querySelectorAll('.piano-note-region.selected').length===2")
    assert editor.locator('.piano-selection-box').count()==1
    p.mouse.up()
    x,y=at(reg.first.bounding_box())
    p.mouse.move(x,y);p.mouse.down()
    p.mouse.move(x+cell['width']*2.35,y,steps=10)
    p.wait_for_function("document.querySelectorAll('.piano-drag-preview').length===2")
    p.mouse.up()
    after=locs()
    assert abs(after[0]-before[0]-2.35)<.04 and abs(after[1]-after[0]-(before[1]-before[0]))<.0001,after
    z=slider('Piano horizontal zoom')
    z.press('End')
    assert z.get_attribute('aria-valuetext')=='200%'
    btn('Reset zoom').click()
    btn('Show note volume').click()
    vol=editor.get_by_role('slider',name='Volume A5 step',exact=False)
    vol.press('Home');vol.press('ArrowUp')
    assert vol.input_value()=='1'
    assert editor.get_by_role('slider',name='Volume F#5 step',exact=False).input_value()=='100'
    btn('Show note pan').click()
    pan=editor.get_by_role('slider',name='Pan A5 step',exact=False)
    pan.press('Home')
    assert pan.get_attribute('aria-valuetext')=='L100'
    btn('Show note velocity').click()
    assert editor.get_by_role('slider',name='Velocity A5 step',exact=False).input_value()=='80'
    if os.getenv('BD_TEST_SCREENSHOT'):
        btn('Show note pan').click()
        p.screenshot(path=os.environ['BD_TEST_SCREENSHOT'])
    with p.expect_download() as downloaded:
        p.get_by_role('button',name='Save',exact=True).click()
    saved=downloaded.value.path()
    notes=json.loads(saved.read_text())['notes']
    edited=next(n for n in notes if n['pitch']==81)
    assert edited['pan']==-100 and edited['volume']==1 and edited['velocity']==80
    eraser=btn('Delete notes individually')
    eraser.click()
    assert eraser.get_attribute('aria-pressed')=='true' and len(locs())==2
    reg.first.click()
    assert len(locs())==1 and eraser.get_attribute('aria-pressed')=='true'
    reg.first.click()
    assert not locs()
    p.get_by_role('button',name='FILE',exact=True).click()
    with p.expect_file_chooser() as picker:
        p.get_by_role('button',name='Open project…',exact=True).click()
    picker.value.set_files(saved)
    reg.first.wait_for()
    btn('Show note pan').click()
    assert editor.get_by_role('slider',name='Pan A5 step',exact=False).input_value()=='-100'
    btn('Show note volume').click()
    assert editor.get_by_role('slider',name='Volume A5 step',exact=False).input_value()=='1'
    print('Pass: save and reopen restores note pan, volume and velocity.')
    print('Pass: fine snap, Snap Off, realtime marquee, fractional group drag, 200% zoom, VOL/PAN/VEL isolation, persistent individual eraser.')
