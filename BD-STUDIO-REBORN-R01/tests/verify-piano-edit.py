"""Run against Vite: pip install playwright; playwright install chromium; python tests/verify-piano-edit.py."""
import os
from playwright.sync_api import sync_playwright

base = os.environ.get('BD_TEST_URL', 'http://127.0.0.1:5173')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'), args=['--no-sandbox'])
    page = browser.new_page(viewport={'width': 1658, 'height': 974})
    page.goto(base)
    page.get_by_role('button', name='Show piano roll', exact=True).click()
    editor = page.locator('.r13-piano:visible').first
    btn = lambda name: editor.get_by_role('button', name=name, exact=True)
    region = editor.locator('.piano-note-region')
    positions = lambda: sorted(float(x) for x in region.evaluate_all("n=>n.map(x=>x.dataset.notePosition)"))
    center = lambda x: (x['x'] + x['width'] / 2, x['y'] + x['height'] / 2)
    btn('A5 step 2 · empty').click()
    btn('F#5 step 3 · empty').click()
    low = editor.get_by_role('slider', name='Velocity F#5 step 3', exact=True)
    low.press('Home')
    low.press('ArrowUp')
    notes = region.all()
    x, y = center(notes[1].bounding_box())
    cell = btn('F#5 step 1 · empty').bounding_box()
    page.keyboard.down('Alt')
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x+cell['width']*.375, y, steps=6)
    page.mouse.up()
    page.keyboard.up('Alt')
    assert 2.35 < positions()[1] < 2.40, positions()
    delta = positions()[1]-1
    btn('Select').click()
    x,y = center(btn('A#5 step 6 · empty').bounding_box())
    xx,yy = center(btn('F5 step 1 · empty').bounding_box())
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(xx,yy,steps=10);page.mouse.up()
    assert editor.locator('.piano-note-region.selected').count()==2
    if os.getenv('BD_TEST_SCREENSHOT'):
        page.screenshot(path=os.environ['BD_TEST_SCREENSHOT'])
    page.keyboard.press('Meta+c')
    btn('Set paste step 9').click()
    page.keyboard.press('Meta+v')
    assert len(positions())==4 and positions()[2]==8 and abs(positions()[3]-8-delta)<1e-8, positions()
    pasted=editor.get_by_role('slider',name='Velocity F#5 step ',exact=False).last
    assert pasted.input_value()=='2'
    assert sorted(region.evaluate_all("ns=>ns.map(n=>n.dataset.noteDuration)"))==['2','2','2','2']
    btn('Paste notes').click()
    assert len(positions())==4 and 'Paste blocked' in editor.locator('.piano-edit-status').inner_text()
    page.wait_for_timeout(250)
    page.keyboard.press('Meta+z');assert len(positions())==2
    page.keyboard.press('Meta+Shift+z');assert len(positions())==4
    btn('Select all notes').click()
    btn('Delete selected notes').click()
    assert not positions()
    page.wait_for_timeout(250)
    btn('Undo edit').click();assert len(positions())==4
    print('Pass: real app draw + fractional move, rectangle selection, Mac copy/paste, velocity and length preserved, collision guard, delete, undo/redo.')
