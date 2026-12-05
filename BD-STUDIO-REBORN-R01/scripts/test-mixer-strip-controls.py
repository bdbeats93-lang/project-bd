"""Full Mixer UI regression; open fresh project and verify controls, FX and saved state."""
import json
from wave import open as wave_open
from struct import iter_unpack
from os import environ
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'), args=['--no-sandbox', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 1658, 'height': 974}, accept_downloads=True)
    # Headless browser: exercise the download fallback instead of the OS dialog.
    page.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
    page.set_default_timeout(10000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(environ.get('BD_TEST_URL', 'http://127.0.0.1:5173/'))
    page.locator('.bd-startup-intro').wait_for(state='hidden')
    def button(name):
        return page.get_by_role('button', name=name, exact=True)
    def slider(name):
        return page.get_by_role('slider', name=name, exact=True)
    pan, vol, fader = slider('Clap pan'), slider('Clap Mixer volume'), slider('Clap fader')
    expect(pan).to_have_value('0')
    expect(slider('MASTER pan')).to_have_value('0')
    bounds = pan.bounding_box()
    assert bounds and bounds['width'] >= 14 and bounds['height'] >= 15, bounds
    dock = pan.locator("xpath=ancestor::div[contains(@class,'pro-mixer')]")
    tops = dock.locator("[data-control=pan]").evaluate_all("(els) => els.map(el => el.getBoundingClientRect().top)")
    assert max(tops)-min(tops) < 1, tops
    x,y=bounds['x']+bounds['width']/2,bounds['y']+7
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x,y-48,steps=8);page.mouse.up()
    assert int(pan.input_value()) >= 50
    pan.dblclick()
    expect(pan).to_have_value('0')
    pan.press('Home')
    expect(pan).to_have_attribute('aria-valuetext','100% left')
    expect(slider('Clap Rack pan')).to_have_value('0')
    vol.press('End')
    expect(fader).to_have_value('120')
    fader.press('ArrowDown')
    expect(vol).to_have_value('119')
    if environ.get('BD_MIXER_SCREEN'):
        page.screenshot(path=environ['BD_MIXER_SCREEN'])
    pan.click(button='right')
    button('Create Playlist automation').click()
    button('Show insert effects').click()
    insert = page.get_by_label('Mixer insert channel')
    labels = insert.locator('option').all_text_contents()
    assert labels[0]=='Master' and labels[1:5]==['Insert 01','Insert 02','Insert 03','Insert 04'],labels
    insert.select_option(label='Insert 02')
    for index in range(1,11):
        slot = page.get_by_label(f'Effect slot {index}',exact=True)
        expect(slot).to_have_value('')
        expect(slot.locator('option:checked')).to_have_text('＋ Add plugin')
    slot = page.get_by_label('Effect slot 1',exact=True)
    slot.select_option('compressor')
    expect(slot).to_have_value('compressor')
    insert.select_option(label='Insert 01')
    expect(slot).to_have_value('')
    insert.select_option(label='Insert 02')
    expect(slot).to_have_value('compressor')
    if environ.get('BD_INSERT_SCREEN'):
        page.screenshot(path=environ['BD_INSERT_SCREEN'])
    with page.expect_download() as downloaded:
        button('FILE').click()
        page.locator('#studio-menu').get_by_role('button',name='Save',exact=True).click()
    data=json.loads(downloaded.value.path().read_bytes())
    clap=next(c['id'] for c in data['channels'] if c['name']=='Clap')
    assert data['mix'][clap]['pan']==-100 and data['mix'][clap]['level']==119
    assert data['mix'][clap]['slots'][0]['kind']=='compressor'
    assert any(l['target']==clap and l['parameter']=='pan' for l in data['lanes']),data['lanes']
    slot.select_option('')
    expect(slot).to_have_value('')
    page.locator('input[accept*=".bdstudio"]').set_input_files({
        'name':'mixer.bdstudio.json','mimeType':'application/json','buffer':json.dumps(data).encode()
    })
    expect(slot).to_have_value('compressor')
    button('Clap step 5').click()
    button('TOOLS').click()
    button('Render WAV / stems').click()
    page.get_by_label('Bit depth').select_option('16')
    page.get_by_label('Effect tail (seconds)').fill('0')
    with page.expect_download() as rendered:
        button('RENDER / DOWNLOAD').click()
    with wave_open(str(rendered.value.path())) as wav:
        assert wav.getnchannels()==2
        peaks=[0,0]
        for left,right in iter_unpack('<hh',wav.readframes(wav.getnframes())):
            peaks[0]=max(peaks[0],abs(left))
            peaks[1]=max(peaks[1],abs(right))
        assert peaks[0]>100 and peaks[1]<peaks[0]*.02,peaks
    assert not errors,errors
    browser.close()
    print('Mixer UI: rotate/reset PAN, independent Rack pan, VOL/fader synchronization, pan automation, numbered empty inserts, plugin state preserved after Save/Open, and hard-left placement in exported stereo WAV.')
