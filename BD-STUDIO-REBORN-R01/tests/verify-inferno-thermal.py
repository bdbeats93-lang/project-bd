"""Run against Vite: pip install playwright; playwright install chromium; python tests/verify-inferno-thermal.py."""
import os
import pathlib
from playwright.sync_api import sync_playwright

base=os.getenv('BD_TEST_URL','http://127.0.0.1:5173')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN'),args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
    p=browser.new_page(viewport={'width':1257,'height':665})
    p.set_default_timeout(12000)
    p.goto(base)
    p.locator('dialog.bd-startup-intro').wait_for(state='hidden')
    failures=[]
    p.on('pageerror',lambda error:failures.append(str(error)))
    screenshots=os.getenv('BD_TEST_SCREENSHOTS')
    box=p.locator('.mixer:visible').first
    picker=box.get_by_role('combobox',name='Effect slot 1',exact=True)
    records=p.evaluate("""async()=>Object.entries((await import('/src/audio/InfernoPack.ts')).infernoPackDefinitions)
      .map(([id,e])=>({id,group:e.group,name:e.name,control:e.controls[0].label,initial:e.controls[0].initial}))""")
    def open_editor(id):
        picker.select_option(id)
        box.get_by_role('button',name='Edit effect slot 1',exact=True).click()
        view=p.locator('.floating-window:visible').filter(has=p.locator('.inferno-thermal')).first
        view.wait_for()
        return view
    def close(view):view.get_by_role('button',name='Close window',exact=True).click()
    def capture(name):
        if screenshots:p.screenshot(path=str(pathlib.Path(screenshots)/f'inferno-{name}.png'))
    seen_groups=set()
    for entry in records:
        editor=open_editor(entry['id'])
        surface=editor.locator('.inferno-thermal')
        assert surface.get_attribute('data-pack-group')==entry['group']
        assert surface.locator('.machine-route').count()==1
        assert surface.locator('.machine-module-controls .pack-dial').count()>=2
        assert editor.get_by_role('img',name='Live channel waveform',exact=True).count()==1
        dial=editor.get_by_role('slider',name=entry['control'],exact=True)
        dial.press('End')
        dial.dblclick()
        assert abs(float(dial.input_value())-entry['initial'])<.0001,entry
        if entry['id']=='infernoToneExpander':
            curve=editor.locator('.expander-curve')
            old=curve.get_attribute('d')
            editor.get_by_role('slider',name='Threshold',exact=True).press('ArrowRight')
            assert curve.get_attribute('d')!=old
            capture('downward-expander')
        if entry['group'] not in seen_groups:
            editor.get_by_role('button',name='Test signal',exact=True).click()
            editor.locator('.inferno-scope-state[data-signal="true"]').wait_for()
            capture(entry['group'].lower())
            seen_groups.add(entry['group'])
        close(editor)
        # Audition is shared across inserts; stop an active signal before moving to the next module.
        stop=p.get_by_role('button',name='Stop preview',exact=True)
        if stop.count() and stop.first.is_visible():stop.first.click()
    p.set_viewport_size({'width':1052,'height':974})
    for id in ['infernoEq','infernoGraphic','infernoSpatial','tune']:
        editor=open_editor(id)
        if id=='infernoEq':
            curve=editor.locator('[data-eq-response="infernoEq"]')
            old=curve.get_attribute('d')
            node=editor.locator('.inferno-eq-node').nth(1)
            node.press('ArrowUp')
            assert curve.get_attribute('d')!=old
            node.press('ArrowUp')
            assert editor.locator('.inferno-eq-focus-response').count()==1
            gain=editor.get_by_role('slider',name='Band 2 Gain',exact=True)
            gain.dblclick()
            assert abs(float(gain.input_value()))<.0001
            for index,key in [(1,'ArrowUp'),(3,'ArrowDown'),(5,'ArrowUp')]:
                for _ in range(3):editor.locator('.inferno-eq-node').nth(index).press('Shift+'+key)
            editor.get_by_role('button',name='Test signal',exact=True).click()
            editor.locator('.inferno-eq-spectrum').wait_for(state='attached')
            capture('ember')
        elif id=='infernoGraphic':
            curve=editor.locator('[data-eq-response="infernoGraphic"]')
            old=curve.get_attribute('d')
            editor.get_by_role('slider',name='Graphic 1000 Hz gain',exact=True).press('ArrowUp')
            assert curve.get_attribute('d')!=old
            capture('cinder')
        elif id=='infernoSpatial':
            graph=editor.get_by_role('img',name='Modeled echo repeats',exact=True)
            old=graph.locator('line').nth(2).get_attribute('y2')
            editor.get_by_role('slider',name='Feedback',exact=True).press('End')
            assert graph.locator('line').nth(2).get_attribute('y2')!=old
            capture('throw-space')
        else:
            amount=editor.get_by_role('slider',name='AMOUNT',exact=True)
            amount.press('End');amount.dblclick()
            assert amount.input_value()=='50'
            assert editor.get_by_role('img',name='Live pitch graph: input, target and estimated correction',exact=True).count()==1
            assert editor.get_by_role('img',name='Pitch deviation marker and tracking confidence ring',exact=True).count()==1
            editor.get_by_role('button',name='▶ TEST SIGNAL',exact=True).click()
            p.wait_for_function("document.querySelector('[data-pitch-target]')?.textContent!=='—'")
            capture('tuner')
        close(editor)
    assert len(records)==18 and seen_groups=={'Tone','Dynamics','Motion','Stereo'}
    assert not failures,failures
    print('PASS 18 modular effects across 4 groups, EMBER/CINDER real graph reactions, Throw/Space model, tuner, live channel waveform, rotary reset.')
