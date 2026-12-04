"""Real UI regression for channel/mix/plugin snapshots and private local VST inventory."""
import json
from os import environ
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'), args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1420,'height':974})
    page.set_default_timeout(10000)
    problems=[]
    page.on('pageerror',lambda error:problems.append(str(error)))
    url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
    page.goto(url)
    page.locator('.bd-startup-intro').wait_for(state='hidden')
    def button(name,scope=page):
        return scope.get_by_role('button',name=name,exact=True)
    def slider(name,scope=page):
        return scope.get_by_role('slider',name=name,exact=True)
    def plugin_menu(name):
        button('Plugins').click()
        button(name).click()
    def save(label,name):
        controls=page.get_by_role('group',name=label+' presets',exact=True).filter(visible=True)
        button('Save '+label+' preset',controls).click()
        controls.get_by_role('textbox',name=label+' preset name').fill(name)
        button('Create',controls).click()
        expect(controls.locator('option:checked')).to_have_text(name)
        expect(controls.get_by_role('status')).to_have_text('Preset saved in the Browser.')
        return controls
    def recall(controls,name):
        picker=controls.get_by_role('combobox')
        picker.select_option('')  # clear selection without writing settings
        picker.select_option(label=name)
    plugin_menu('BD Pro')
    expect(button('Insert BD TUNE PRO — INFERNO')).to_be_visible()
    expect(button('Insert TITAN · Compressor')).to_have_count(0)
    button('Mixer BD').click()
    expect(button('Insert TITAN · Compressor')).to_be_visible()
    expect(button('Insert BD TUNE PRO — INFERNO')).to_have_count(0)
    button('VST Lite').click()
    expect(page.get_by_text('Native VST3 is available only in the desktop app.',exact=False)).to_be_visible()
    page.get_by_label('Choose BD Studio plug-in inventory').set_input_files({
        'name':'mac.bdstudio-vst.json','mimeType':'application/json','buffer':json.dumps({
            'format':'bd-studio-vst-inventory','version':1,'plugins':[
                {'name':'OB-Xf','format':'VST3','ignored':'never retained'},
                {'name':'Decent Sampler','format':'AU'},
                {'name':'OB-Xf','format':'VST3'}
            ]
        }).encode()
    })
    expect(page.get_by_text('2 plug-in entries added to the local catalogue.')).to_be_visible()
    expect(page.get_by_role('region',name='Decent Sampler for web')).to_contain_text('Mac inventory: AU')
    expect(page.get_by_role('region',name='OB-Xf for web')).to_contain_text('Mac inventory: VST3')
    expect(page.get_by_role('list',name='VST3 local inventory')).to_have_count(0)
    assert page.evaluate("!localStorage.getItem('bd-studio-vst-inventory-v1').includes('ignored')")
    button('Plugins').click()
    mixer=page.locator('.pro-mixer:visible').first
    pan=slider('Clap pan',mixer)
    pan.press('Home')
    expect(pan).to_have_value('-100')
    button('Show insert effects',mixer).click()
    insert=mixer.get_by_label('Mixer insert channel')
    insert.select_option(label='Insert 02')
    effect=mixer.get_by_label('Effect slot 1',exact=True)
    effect.select_option('compressor')
    button('Edit effect slot 1',mixer).click()
    slider('THRESHOLD').focus()
    slider('THRESHOLD').press('Home')
    expect(slider('THRESHOLD')).to_have_value('-60')
    if environ.get("BD_PRESET_SCREEN"): page.screenshot(path=environ["BD_PRESET_SCREEN"])
    plugin=save('Plugin','Lead controlled')
    slider('THRESHOLD').press('End')
    expect(slider('THRESHOLD')).to_have_value('0')
    recall(plugin,'Lead controlled')
    expect(slider('THRESHOLD')).to_have_value('-60')
    if environ.get("BD_PRESET_SCREEN"): page.screenshot(path=environ["BD_PRESET_SCREEN"])
    page.locator('.floating-window').filter(has=plugin).get_by_role('button',name='Close window',exact=True).click()
    mixer.get_by_text('USER MIXER PRESETS',exact=True).click()
    channel=save('Channel','Clap punch')
    mix=save('Full mix','Demo balance')
    page.once('dialog',lambda dialog:dialog.dismiss())
    effect.select_option('')
    recall(channel,'Clap punch')
    expect(effect).to_have_value('')
    page.once('dialog',lambda dialog:dialog.accept())
    recall(channel,'Clap punch')
    expect(effect).to_have_value('compressor')
    insert.select_option(label='Insert 01')
    effect.select_option('gain')
    page.once('dialog',lambda dialog:dialog.accept())
    recall(mix,'Demo balance')
    expect(effect).to_have_value('')
    page.reload()
    page.locator('.bd-startup-intro').wait_for(state='hidden')
    plugin_menu('Presets')
    expect(button('Load preset Lead controlled')).to_be_visible()
    expect(button('Load preset Clap punch')).to_be_visible()
    expect(button('Load preset Demo balance')).to_be_visible()
    button('Load preset Lead controlled').click()
    expect(slider('THRESHOLD')).to_have_value('-60')
    if environ.get("BD_PRESET_SCREEN"): page.screenshot(path=environ["BD_PRESET_SCREEN"])
    page.get_by_role('dialog',name='TITAN · Compressor · MASTER').get_by_role('button',name='Close window').click()
    page.get_by_role('dialog',name='BD MIXER · CONSOLE').get_by_role('button',name='Close window').click()
    page.get_by_text('USER EQ PRESETS',exact=True).click()
    eq_panel=page.locator('.eq-pro:visible').first
    frequency=eq_panel.get_by_role('spinbutton',name='frequency')
    frequency.fill('720')
    eq=save('EQ','Vocal cut')
    frequency.fill('220')
    recall(eq,'Vocal cut')
    expect(frequency).to_have_value('720')
    page.get_by_role('button',name='Instruments',exact=True).click()
    page.get_by_text('USER INSTRUMENT PRESETS',exact=True).click()
    settings=page.locator('.r13-instrument:visible').first
    wave=settings.get_by_label('Oscillator waveform')
    wave.select_option('square')
    voice=save('Instrument','Square bed')
    wave.select_option('sine')
    recall(voice,'Square bed')
    expect(wave).to_have_value('square')
    assert not problems, problems
    browser.close()
    print('PASS: categorized folders; local VST/AU import; named plugin snapshots; rejected/applied Mixer channel; full Mixer recall; persistence and Browser insert; EQ and instrument recall.')
