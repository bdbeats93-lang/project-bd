"""E2E: INFERNO EMBER graph nodes and CINDER faders drive real Mixer slot state."""
from os import environ
import json
from playwright.sync_api import sync_playwright,expect
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    p=b.new_page(viewport={'width':1052,'height':974},accept_downloads=True)
    p.set_default_timeout(12000)
    p.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'))
    p.locator('.bd-startup-intro').wait_for(state='hidden')
    def button(name,scope=p):return scope.get_by_role('button',name=name,exact=True)
    button('Kik step 1').click()
    button('Kik step 5').click()
    button('Kik step 9').click()
    button('Kik step 13').click()
    button('Float Mixer',p.locator('.module-tabs')).click()
    mixer=p.get_by_role('dialog',name='BD MIXER · CONSOLE')
    button('Show insert effects',mixer).click()
    effect=mixer.get_by_label('Effect slot 1',exact=True)
    effect.select_option('infernoEq')
    button('Edit effect slot 1',mixer).click()
    ember=p.get_by_role('region',name='INFERNO EMBER EQ plugin')
    editor=p.locator('.floating-window').filter(has=ember)
    button('Maximize window',editor).click()
    graph=ember.get_by_role('group',name='Interactive parametric EQ response graph')
    assert graph.get_by_role('button').count()==8
    factory=editor.get_by_role('group',name='INFERNO · EMBER EQ factory presets',exact=True)
    assert factory.locator('option').count()==25
    factory.locator('select').select_option(label='Lead De-Mud')
    button('Apply INFERNO · EMBER EQ factory preset',factory).click()
    trace=graph.locator('path[data-eq-response]')
    old=trace.get_attribute('d')
    node=graph.get_by_role('button',name=r'EQ node 2, 240 Hz, -3.5 dB',exact=True)
    shape=node.locator('.inferno-eq-node-dot')
    box=shape.bounding_box()
    x,y=box['x']+box['width']/2,box['y']+box['height']/2
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+22,y-45,steps=8);p.mouse.up()
    assert trace.get_attribute('d')!=old
    gain=ember.get_by_role('slider',name='Band 2 Gain',exact=True)
    gain_old=float(gain.input_value())
    gain.press('Home')
    assert float(gain.input_value())==-18 and gain_old>-18
    gain.press('End')
    assert float(gain.input_value())==18
    band_type=ember.get_by_label('Band 2 type',exact=True)
    band_type.select_option('notch')
    expect(gain).to_be_disabled()
    band_type.select_option('peaking')
    expect(gain).to_be_enabled()
    user=editor.get_by_role('group',name='Plugin presets',exact=True)
    button('Save Plugin preset',user).click()
    user.get_by_role('textbox',name='Plugin preset name',exact=True).fill('Ember Custom Test')
    button('Create',user).click()
    gain.press('Home')
    button('Apply',user).click()
    expect(gain).to_have_value('18')
    p.evaluate('document.activeElement?.blur()')
    p.keyboard.press('Space')
    p.wait_for_function("""document.querySelector('.inferno-ember meter[aria-label="EQ output left"]').value>5""")
    p.wait_for_function("""document.querySelector('.inferno-ember meter[aria-label="EQ output right"]').value>5""")
    expect(ember.locator('.inferno-eq-spectrum')).to_have_count(1)
    if environ.get('BD_EQ_EMBER_SCREEN'):p.screenshot(path=environ['BD_EQ_EMBER_SCREEN'])
    p.keyboard.press('Space')
    button('Close window',editor).click()
    second=mixer.get_by_label('Effect slot 2',exact=True)
    second.select_option('infernoGraphic')
    button('Edit effect slot 2',mixer).click()
    cinder=p.get_by_role('region',name='INFERNO CINDER GRAPHIC plugin')
    editor2=p.locator('.floating-window').filter(has=cinder)
    button('Maximize window',editor2).click()
    assert cinder.get_by_role('slider').count()==15
    factory2=editor2.get_by_role('group',name='INFERNO · CINDER GRAPHIC factory presets',exact=True)
    assert factory2.locator('option').count()==25
    factory2.locator('select').select_option(label='Heavy 808')
    button('Apply INFERNO · CINDER GRAPHIC factory preset',factory2).click()
    fader=cinder.get_by_role('slider',name='Graphic 63 Hz gain',exact=True)
    expect(fader).to_have_value('3.5')
    curve=cinder.locator('path[data-eq-response]')
    prior=curve.get_attribute('d')
    fader.press('End')
    expect(fader).to_have_value('12')
    assert curve.get_attribute('d')!=prior
    fader.click(button='right')
    button('Create Playlist automation').click()
    if environ.get('BD_EQ_CINDER_SCREEN'):p.screenshot(path=environ['BD_EQ_CINDER_SCREEN'])
    button('Close window',editor2).click()
    button('Close window',mixer).click()
    with p.expect_download() as save:
        button('FILE').click()
        p.locator('#studio-menu').get_by_role('button',name='Save',exact=True).click()
    data=json.loads(save.value.path().read_bytes())
    slots=data['mix']['master']['slots']
    assert slots[0]['kind']=='infernoEq' and len(slots[0]['infernoBands'])==8
    assert slots[1]['kind']=='infernoGraphic' and slots[1]['infernoBands'][2]['gain']==12
    assert any(l['parameter']=='slot:1:infernoGraphic:band-2-gain' for l in data['lanes'])
    assert not errors,errors
    b.close()
    print('PASS 8 nodes, 15 faders, factory preset recall, node drag, keyboard edit, filter types, real Playlist lane, saved project, user preset recall, live stereo meter/spectrum.')
