"""Reproduce the two annotated areas together at the submitted viewport size."""
from os import environ
from playwright.sync_api import sync_playwright, expect
import json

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
    seed = {
        'format':'bd-studio-project', 'version':11, 'name':'Rack & Piano Roll · 32 steps',
        'bpm':115, 'master':78, 'patternId':'p1', 'patternName':'Pattern 1',
        'channels':[
            {'id': cid, 'name':name, 'factorySoundName':voice, 'volume':volume, 'muted':False,
             'steps':[col in steps for col in range(32)]}
            for cid, name, voice, volume, steps in [
                ('kick','Kik','Kick',90,[0,20]), ('clap','Clap','Clap',43,[12,14,28,30]),
                ('snare','Snare','Snare',82,[4,13]), ('hat','Hit','Hi-Hat',66,range(0,32,2)),
                ('bonus','Open Hat','Hi-Hat',80,[2,22]),
            ]
        ],
        'notes':[
            {'pitch':pitch,'step':step,'length':length,'velocity':vel,'channelId':'snare'}
            for (pitch,step,length,vel) in [(66,0,2,35),(69,2,2,74),(71,4,2,58),
                                          (73,6,2,96),(71,8,2,65),(73,10.25,2,83),(73,13,2,53)]
        ],
        'bank':[], 'clips':[], 'assets':[],
    }
    page.locator('input[accept*=".bdstudio"]').set_input_files({
        'name':'workspace-fixture.bdstudio.json','mimeType':'application/json','buffer':json.dumps(seed).encode('utf-8')
    })
    page.get_by_role('button',name='Piano Roll',exact=True).click()
    page.get_by_label('Piano Roll sound').select_option('snare')
    expect(page.locator('.piano-note-region')).to_have_count(7)
    volume = page.get_by_role('slider',name='Clap volume',exact=True)
    pan = page.get_by_role('slider',name='Clap Rack pan',exact=True)
    expect(volume).to_have_value('43')
    expect(pan).to_have_value('0')
    page.locator('.piano-scroll').evaluate("(el) => {const a=el.querySelector('[data-piano-pitch=\"73\"]'); if (a) el.scrollTop=a.offsetTop-el.clientHeight*.3}")
    page.get_by_label('Piano horizontal zoom').fill('22')
    for onset in ('0','2','4','6','8','10.25','13'):
        note = page.locator(f'.piano-note-region[data-note-position="{onset}"]').first
        delta = note.evaluate('(el, target) => Math.abs(el.getBoundingClientRect().left - document.querySelector(target).getBoundingClientRect().left)', f'.piano-velocity-onset[data-velocity-position="{onset}"]')
        assert delta <= 1, (onset, delta)

    if environ.get('BD_ANNOTATED_SCREEN'):
        page.screenshot(path=environ['BD_ANNOTATED_SCREEN'])
    pan.press('End')
    assert int(pan.input_value())>0
    volume.press('End')
    expect(volume).to_have_value('100')
    with page.expect_download() as downloaded:
        page.get_by_role('button',name='FILE',exact=True).click()
        page.locator('#studio-menu').get_by_role('button',name='Save',exact=True).click()
    data=json.loads(downloaded.value.path().read_bytes())
    clap=next(c for c in data['channels'] if c['id']=='clap')
    assert clap['volume']==100 and clap['pan']>0
    assert len(data['notes'])==7
    assert not errors, errors
    browser.close()
    print('Annotated 32-step Piano Roll and Rack: fixture opened, existing values retained, knobs used together and saved.')
