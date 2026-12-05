"""E2E: add a named bus, edit its actual Mixer routes, save/reopen, and hear the send on export."""
from os import environ
from math import sqrt
from struct import iter_unpack
from wave import open as wave_open
import json
from playwright.sync_api import sync_playwright,expect

with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    p=b.new_page(viewport={'width':1658,'height':974},accept_downloads=True)
    p.set_default_timeout(12000)
    p.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
    errors=[]
    p.on('pageerror',lambda error:errors.append(str(error)))
    p.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'))
    p.locator('.bd-startup-intro').wait_for(state='hidden')
    def button(name,scope=p):
        return scope.get_by_role('button',name=name,exact=True)
    mixer=p.locator('.reborn-mixer .mixer-dock > .pro-mixer')
    button('Kik step 5').click()
    button('Maximize Mixer',mixer).click()
    button('Lead vocal',mixer).click()
    expect(button('Route Lead vocal to Vocals',mixer)).to_have_attribute('aria-pressed','true')
    button('Add Mixer channel',mixer).press('Enter')
    new_strip=mixer.locator('.mix-selected[data-mixer-strip^="bus-"]')
    expect(new_strip).to_be_visible()
    bus_id=new_strip.get_attribute('data-mixer-strip')
    expect(new_strip.locator('.strip-name')).to_contain_text('Insert')
    button('Rename Mixer channel',mixer).click()
    name=p.get_by_role('textbox',name='Mixer insert name')
    name.fill('Drum Glue Bus')
    name.press('Enter')
    expect(new_strip.locator('.strip-name')).to_have_text('Drum Glue Bus')
    button('Kik',mixer).click()
    master=button('Route Kik to MASTER',mixer)
    send=button('Route Kik to Drum Glue Bus',mixer)
    expect(master).to_have_attribute('aria-pressed','true')
    expect(send).to_have_attribute('aria-pressed','false')
    send.press('Enter')
    expect(send).to_have_attribute('aria-pressed','true')
    wires=mixer.locator('svg.mixer-route-wires')
    expect(wires.locator('path[data-route-from="kick"]')).to_have_count(2)
    cable=wires.locator(f'path[data-route-from="kick"][data-route-to="{bus_id}"]')
    expect(cable).to_have_count(1)
    expected_distance=cable.evaluate(r"""(path)=>{
      const layout=path.closest('.mixer-route-layout');
      const [x0,x1,x2,x3,x4,x5,x6,x7]=path.getAttribute('d').match(/-?\d+(?:\.\d+)?/g).map(Number);
      const base=layout.getBoundingClientRect();
      const anchors=['kick',path.dataset.routeTo].map(id=>layout.querySelector('[data-mixer-port="'+id+'"]').getBoundingClientRect());
      return Math.max(Math.abs(x0-anchors[0].left-anchors[0].width/2+base.left),Math.abs(x6-anchors[1].left-anchors[1].width/2+base.left));
    }""")
    assert expected_distance<1,expected_distance
    knob=mixer.get_by_role('slider',name='Kik send to Drum Glue Bus',exact=True)
    expect(knob).to_have_value('100')
    box=knob.bounding_box()
    x,y=box['x']+box['width']/2,box['y']+box['height']/2
    p.mouse.move(x,y);p.mouse.down();p.mouse.move(x,y+81,steps=8);p.mouse.up()
    gain=int(knob.input_value())
    assert 47<=gain<=57,gain
    if environ.get('BD_MIX_ROUTING_SCREEN'):
        p.screenshot(path=environ['BD_MIX_ROUTING_SCREEN'])
    button('Drum Glue Bus',mixer).click()
    blocked=button('Route Drum Glue Bus to Kik',mixer)
    expect(blocked).to_have_attribute('aria-disabled','true')
    blocked.focus()
    p.keyboard.press('Enter')
    expect(mixer.get_by_role('status').filter(has_text='Feedback loop blocked.')).to_be_visible()
    expect(blocked).to_have_attribute('aria-pressed','false')
    button('Kik',mixer).click()
    master.click()
    expect(master).to_have_attribute('aria-pressed','false')
    expect(wires.locator('path[data-route-from="kick"]')).to_have_count(1)
    with p.expect_download() as save:
        button('FILE').click()
        p.locator('#studio-menu').get_by_role('button',name='Save',exact=True).click()
    payload=json.loads(save.value.path().read_bytes())
    assert payload['mix'][bus_id]['busName']=='Drum Glue Bus'
    assert payload['mix']['kick']['routes']=={bus_id:gain}
    assert not payload['mix'][bus_id].get('routes')
    p.reload()
    p.locator('.bd-startup-intro').wait_for(state='hidden')
    p.locator('input[accept*=".bdstudio"]').set_input_files({
        'name':'routing.bdstudio.json','mimeType':'application/json','buffer':json.dumps(payload).encode()
    })
    button('Maximize Mixer',mixer).click()
    expect(button('Drum Glue Bus',mixer)).to_be_visible()
    button('Kik',mixer).click()
    expect(knob).to_have_value(str(gain))
    expect(master).to_have_attribute('aria-pressed','false')
    def render():
        button('TOOLS').click()
        button('Render WAV / stems').click()
        p.get_by_label('Bit depth').select_option('16')
        p.get_by_label('Effect tail (seconds)').fill('0')
        with p.expect_download() as result:
            button('RENDER / DOWNLOAD').click()
        with wave_open(str(result.value.path())) as wav:
            samples=list(iter_unpack('<hh',wav.readframes(wav.getnframes())))
        button('Close window',p.get_by_role('dialog',name='BD EXPORT PRO')).click()
        return sqrt(sum(l*l+r*r for l,r in samples)/len(samples))
    through_bus=render()
    knob.press('End')
    unity=render()
    assert unity>100 and abs(through_bus/unity-gain/100)<.015,(through_bus,unity,gain)
    send.click()
    assert render()<1,'Disconnected source should not reach the master.'
    expect(mixer.get_by_role('status').filter(has_text='No output')).to_be_visible()
    # At narrower Mac viewport widths, the strip bank scrolls horizontally
    # without breaking the destination toggle or the wire/port coordinate system.
    p.set_viewport_size({'width':1052,'height':974})
    assert mixer.locator('.strips').evaluate('(el)=>el.scrollWidth>el.clientWidth')
    send.press('Enter')
    expect(send).to_have_attribute('aria-pressed','true')
    expect(cable).to_have_count(1)
    if environ.get('BD_MIX_ROUTING_NARROW_SCREEN'):
        p.screenshot(path=environ['BD_MIX_ROUTING_NARROW_SCREEN'])
    assert not errors,errors
    b.close()
    print('PASS Mixer add/rename; source→targets and cables; post-fader gain; blocked feedback; project round-trip; routed and disconnected WAV.')
