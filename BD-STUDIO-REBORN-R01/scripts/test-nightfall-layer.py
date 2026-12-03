"""Cross-feature browser smoke test: add NIGHTFALL instruments, layer, and arrange."""
from os import environ
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'), args=['--no-sandbox', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 1440, 'height': 980})
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(environ.get('BD_TEST_URL', 'http://127.0.0.1:5173/'))
    page.locator('.bd-startup-intro').wait_for(state='hidden')

    def button(name):
        return page.get_by_role('button', name=name, exact=True)

    def options(name):
        button(f'Channel options: {name}').click()
        return page.get_by_role('dialog', name=f'Channel options: {name}')

    for name in ('Rain Room Felt', 'Tunnel Choir'):
        button('ADD').click()
        button('Instrument picker…').click()
        picker = page.get_by_role('dialog', name='Instrument picker')
        picker.get_by_role('textbox', name='Search instruments').fill(name)
        picker.get_by_role('button', name=f'Add to Rack · {name}', exact=True).click()

    menu = options('Rain Room Felt')
    menu.get_by_role('button', name='Transmit notes to…').click()
    menu.get_by_role('checkbox', name='6. Tunnel Choir').check()
    if environ.get('BD_NIGHTFALL_LAYER_SCREEN'):
        page.screenshot(path=environ['BD_NIGHTFALL_LAYER_SCREEN'])
    menu.get_by_role('button', name='Apply MIDI outputs').click()

    menu = options('Tunnel Choir')
    menu.get_by_role('button', name='Receive notes from…').click()
    expect(menu.get_by_role('combobox', name='Receive notes from').locator('option:checked')).to_have_text('5. Rain Room Felt')
    menu.get_by_role('button', name='Close channel options').click()
    options('Rain Room Felt').get_by_role('button', name='Open Piano Roll').click()
    page.locator('[data-piano-pitch="81"][data-piano-step="1"]').click()
    button('Send to Playlist').click()
    send = page.get_by_role('dialog')
    send.get_by_role('button', name='Add pattern to Playlist', exact=True).click()
    expect(page.locator('.playlist-pattern-clip')).to_contain_text('Rain Room Felt')
    assert not errors, errors
    browser.close()
    print('NIGHTFALL layering: piano to choir, reflected in both route editors, and arranged as a Piano Roll pattern.')
