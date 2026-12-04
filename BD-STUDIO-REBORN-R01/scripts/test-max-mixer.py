"""E2E: docked Mixer maximize in both hosts, state preservation and floating isolation."""
from os import environ
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1658,'height':974})
    page.set_default_timeout(10000)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'))
    page.locator('.bd-startup-intro').wait_for(state='hidden')
    def button(name,scope=page):
        return scope.get_by_role('button',name=name,exact=True)
    workspace_mixer=page.locator('.reborn-mixer .mixer-dock > .pro-mixer')
    console_width=workspace_mixer.bounding_box()['width']
    button('Clap',workspace_mixer).click()
    pan=workspace_mixer.get_by_role('slider',name='Clap pan',exact=True)
    pan.press('Home')
    expect(pan).to_have_value('-100')
    button('Maximize Mixer',workspace_mixer).click()
    expect(workspace_mixer).to_have_class('panel mixer pro-mixer mixer-maximized')
    assert workspace_mixer.bounding_box()['width']>1500 and workspace_mixer.bounding_box()['height']>680
    expect(page.locator('.reborn-grid .reborn-playlist')).to_be_hidden()
    expect(workspace_mixer.locator('.mix-selected .strip-name')).to_have_text('Clap')
    assert pan.bounding_box()['height']>12
    assert workspace_mixer.locator('.fader-area').first.bounding_box()['height']>220
    if environ.get('BD_MIXER_MAX_SCREEN'):
        page.screenshot(path=environ['BD_MIXER_MAX_SCREEN'])
    button('Show insert effects',workspace_mixer).click()
    channel=workspace_mixer.get_by_label('Mixer insert channel')
    expect(channel.locator('option:checked')).to_have_text('Insert 02')
    effect=workspace_mixer.get_by_label('Effect slot 1',exact=True)
    effect.select_option('compressor')
    button('Edit effect slot 1',workspace_mixer).click()
    plugin=page.get_by_role('dialog',name='TITAN · Compressor · Clap')
    expect(plugin).to_be_visible()
    button('Close window',plugin).focus()
    page.keyboard.press('Escape') # A child portal must not trigger the Mixer restore shortcut.
    expect(button('Restore Mixer',workspace_mixer)).to_be_visible()
    button('Close window',plugin).click()
    button('Restore Mixer',workspace_mixer).click()
    expect(page.locator('.reborn-grid .reborn-playlist')).to_be_visible()
    assert abs(workspace_mixer.bounding_box()['width']-console_width)<2
    expect(channel.locator('option:checked')).to_have_text('Insert 02')
    expect(effect).to_have_value('compressor')
    expect(button('Show insert effects',workspace_mixer)).to_have_attribute('aria-pressed','true')
    button('Show insert effects',workspace_mixer).click()
    expect(pan).to_have_value('-100')
    button('Playlist',page.locator('.module-tabs')).click()
    dock_mixer=page.locator('.dock>.mixer-dock > .pro-mixer')
    console_width=dock_mixer.bounding_box()['width']
    button('Maximize Mixer',dock_mixer).click()
    assert dock_mixer.bounding_box()['width']>1500 and dock_mixer.bounding_box()['height']>680
    expect(page.locator('.dock > .center-dock')).to_be_hidden()
    button('Restore Mixer',dock_mixer).focus()
    page.keyboard.press('Escape')
    expect(page.locator('.dock > .center-dock')).to_be_visible()
    expect(button('Maximize Mixer',dock_mixer)).to_be_focused()
    assert abs(dock_mixer.bounding_box()['width']-console_width)<2
    button('Float Mixer',page.locator('.module-tabs')).click()
    floating=page.get_by_role('dialog',name='BD MIXER · CONSOLE')
    expect(button('Maximize Mixer',floating)).to_have_count(0)
    button('Maximize window',floating).click()
    expect(button('Restore window size',floating)).to_be_visible()
    assert not errors,errors
    browser.close()
    print('PASS Mixer Workspace + Playlist maximize, retained selected channel/PAN/FX mode and slot, scoped Escape, and unchanged floating maximize.')
