"""Desktop-browser smoke: edit the internal routing graph and confirm project persistence."""
from os import environ
from playwright.sync_api import sync_playwright,expect
import json

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1658,'height':974},accept_downloads=True)
    # Headless browser: exercise the download fallback instead of the OS dialog.
    page.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
    page.set_default_timeout(10000)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'))
    page.locator('.bd-startup-intro').wait_for(state='hidden')
    def button(name):return page.get_by_role('button',name=name,exact=True)
    def open_map():
        button('TOOLS').click()
        button('MIDI Routing…').click()
        pane=page.get_by_role('dialog',name='MIDI Routing')
        expect(pane).to_be_visible()
        return pane
    pane=open_map()
    expect(pane.get_by_role('status')).to_have_text('0 connections')
    pane.get_by_label('MIDI source for Clap',exact=True).select_option('kick')
    pane.get_by_label('MIDI source for Snare',exact=True).select_option('clap')
    expect(pane.get_by_role('status')).to_have_text('2 connections')
    expect(pane.locator('[data-source="kick"][data-receiver="clap"]')).to_have_count(1)
    expect(pane.locator('[data-receiver="snare"]')).to_have_attribute('data-source','clap')
    assert pane.get_by_label('MIDI source for Kik',exact=True).locator('option[value="snare"]').evaluate('el => el.disabled')
    pane.get_by_role('button',name='01 Kik 1 OUT').click()
    expect(pane.locator('g.is-dim')).to_have_count(1)
    diff=pane.locator('.midi-route-wire').evaluate('el=>Math.abs(el.getBoundingClientRect().height-4*44)')
    assert diff<1,diff
    if environ.get('BD_MIDI_MAP_SCREEN'):page.screenshot(path=environ['BD_MIDI_MAP_SCREEN'])
    pane.get_by_label('MIDI source for Hit',exact=True).select_option('kick')
    expect(pane.get_by_role('status')).to_have_text('3 connections')
    pane.get_by_label('MIDI source for Clap',exact=True).select_option('')
    expect(pane.get_by_role('status')).to_have_text('2 connections')
    page.keyboard.press('Escape')
    expect(pane).to_be_hidden()
    page.keyboard.press('Control+z')
    pane=open_map()
    expect(pane.get_by_role('status')).to_have_text('3 connections')
    pane.get_by_role('button',name='Close MIDI Routing').click()
    with page.expect_download() as downloaded:
        button('FILE').click()
        page.locator('#studio-menu').get_by_role('button',name='Save',exact=True).click()
    content=downloaded.value.path().read_bytes()
    data=json.loads(content)
    assert next(c for c in data['channels'] if c['id']=='clap')['midiReceiveFrom']=='kick'
    page.reload()
    page.locator('.bd-startup-intro').wait_for(state='hidden')
    page.locator('input[accept*=".bdstudio"]').set_input_files({'name':'midi-map.bdstudio.json','mimeType':'application/json','buffer':content})
    pane=open_map()
    expect(pane.get_by_role('status')).to_have_text('3 connections')
    pane.get_by_role('button',name='Close MIDI Routing').click()
    button('Channel options: Kik').click()
    button('Transmit notes to…').click()
    expect(page.get_by_role('checkbox',name='2. Clap')).to_be_checked()
    assert not errors,errors
    browser.close()
    print('MIDI map: fan-out, chain, visible SVG, focus highlight, invalid cycle, remove/undo, save/reopen and Rack context all verified.')
