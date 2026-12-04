"""Run against Vite: pip install playwright; playwright install chromium; python tests/verify-rack-note-previews.py."""
import json
import os
from playwright.sync_api import sync_playwright

base=os.getenv('BD_TEST_URL','http://127.0.0.1:5173')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=['--no-sandbox'])
    p=browser.new_page(viewport={'width':1658,'height':974})
    p.set_default_timeout(12000)
    p.add_init_script('window.showSaveFilePicker=undefined')  # Test portable browser download, not the native file chooser.
    p.goto(base)
    rack=p.locator('.rack-panel:visible').first
    rack.locator('.channel-row').first.wait_for()
    assert rack.locator('.channel-row').count()==4 and rack.locator('.rack-note-preview').count()==0
    p.get_by_role('button',name='Show piano roll',exact=True).click()
    editor=p.locator('.piano-editor:visible').first
    sounds=p.get_by_role('combobox',name='Piano Roll sound',exact=True)
    sounds.select_option('kick')
    editor.get_by_role('button',name='A5 step 1 · empty',exact=True).click()
    editor.get_by_role('combobox',name='Piano snap').select_option(label='Off')
    cell=editor.get_by_role('button',name='F#5 step 4 · empty',exact=True).bounding_box()
    p.mouse.click(cell['x']+cell['width']*.42, cell['y']+cell['height']*.5)
    rack_note=rack.get_by_role('button',name='Open Kik Piano Roll preview',exact=True)
    marks=rack_note.locator('.rack-note-mark')
    assert marks.count()==2
    assert marks.locator('xpath=self::*[@data-note-start="0"]').count()==1
    assert any(abs(float(x)-3.42)<.025 for x in marks.evaluate_all("n=>n.map(x=>+x.getAttribute('x'))"))
    assert all(abs(x-2)<1e-6 for x in marks.evaluate_all("n=>n.map(x=>+x.getAttribute('width'))"))
    drum=rack.get_by_role('button',name='Kik step 6',exact=True)
    drum.click()
    assert drum.get_attribute('aria-pressed')=='true' and marks.count()==2
    rack_note.press('Space')
    assert sounds.input_value()=='kick'
    sounds.select_option('keys')
    editor.get_by_role('button',name='G5 step 2 · empty',exact=True).click()
    assert rack.locator('.rack-global-note-row').count()==1
    assert rack.locator('.channel-row').count()==5
    rack.get_by_role('button',name='Open global BD Keys Piano Roll',exact=True).click()
    assert sounds.input_value()=='keys'
    with p.expect_download() as downloaded:
        p.get_by_role('button',name='Save',exact=True).click()
    data=json.loads(downloaded.value.path().read_text())
    sink=data['channels'][1]
    sink['midiReceiveFrom']='kick'
    data['clips']=[{'pattern':data['patternId'],'track':0,'bar':0,'startBeat':0,'trimBeats':.25,'stretchRate':.5,'lengthBeats':2}]
    p.get_by_role('button',name='FILE',exact=True).click()
    with p.expect_file_chooser() as picker:
        p.get_by_role('button',name='Open project…',exact=True).click()
    picker.value.set_files({'name':'rack-visual-test.bdstudio.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
    routed=rack.get_by_role('button',name='Open Kik Piano Roll · routed to '+sink['name'],exact=True)
    routed.wait_for()
    assert routed.locator('[data-note-source="kick"]').count()==2
    routed.click()
    assert sounds.input_value()=='kick'
    p.get_by_role('button',name='PAT',exact=True).click()
    p.get_by_title('Play / Pause',exact=True).click()
    rack_note.locator('.rack-note-playhead').wait_for(state='attached')
    rack_note.locator('.rack-note-mark.playing').first.wait_for()
    p.get_by_title('Stop',exact=True).click()
    p.get_by_role('button',name='SONG',exact=True).click()
    p.get_by_title('Play / Pause',exact=True).click()
    rack_note.locator('[data-note-playhead="1"]').wait_for(state='attached')
    p.get_by_title('Stop',exact=True).click()
    p.get_by_role('button',name='PAT',exact=True).click()
    if os.getenv('BD_TEST_SCREENSHOT'):
        p.screenshot(path=os.environ['BD_TEST_SCREENSHOT'])
    editor.get_by_role('button',name='Delete notes individually',exact=True).click()
    editor.locator('.piano-note-region').first.click()
    assert marks.count()==1 and routed.locator('[data-note-source="kick"]').count()==1
    print('Pass: clean 4-channel startup, exact fractional preview, drum hits unaffected, global BD Keys, source-aware MIDI route, playback, keyboard link, live eraser updates.')
