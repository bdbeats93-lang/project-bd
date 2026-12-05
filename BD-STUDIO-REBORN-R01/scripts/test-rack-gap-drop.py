"""E2E: Rack drop seams insert Browser samples, native drag file payloads, and synth presets."""
from io import BytesIO
from math import sin,pi
from os import environ
from struct import pack
from wave import open as wave_open
import json
from playwright.sync_api import sync_playwright,expect

def audio(hz):
    buf=BytesIO()
    with wave_open(buf,'wb') as f:
        f.setparams((1,2,16000,0,'NONE','raw'))
        f.writeframes(b''.join(pack('<h', int(3500*sin(2*pi*hz*n/16000))) for n in range(4800)))
    return buf.getvalue()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1658,'height':974},accept_downloads=True)
    page.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
    page.set_default_timeout(12000)
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
    page.goto(url);page.locator('.bd-startup-intro').wait_for(state='hidden')
    def button(name):return page.get_by_role('button',name=name,exact=True)
    def menu(group,name):
        button(group).click();page.locator('#studio-menu').get_by_role('button',name=name,exact=True).click()
    def save():
        with page.expect_download() as downloaded:menu('FILE','Save')
        return json.loads(downloaded.value.path().read_bytes())
    def row(id):return page.locator('[data-rack-channel-id="'+id+'"]')
    def names():return page.locator('[data-rack-channel-id] .channel-name b').all_text_contents()
    def transfer(source):
        dt=page.evaluate_handle('new DataTransfer()')
        source.dispatch_event('dragstart',{'dataTransfer':dt})
        return dt
    def drop_at(dt,target,part,highlight=None):
        target.scroll_into_view_if_needed()
        box=target.bounding_box()
        xy={'dataTransfer':dt,'clientX':box['x']+box['width']/2,
            'clientY':box['y']+({'top':2,'center':box['height']/2,'bottom':box['height']-2}[part])}
        target.dispatch_event('dragover',xy)
        if highlight:
            expect(highlight).to_have_attribute('data-rack-insert-before','true')
            if environ.get('BD_RACK_DROP_SCREEN'): page.screenshot(path=environ['BD_RACK_DROP_SCREEN'])
        else:
            expect(target).to_have_attribute('data-sample-over','true')
        target.dispatch_event('drop',xy)
    page.locator('aside.browser input[accept="audio/*"]').set_input_files([
        {'name':n,'mimeType':'audio/wav','buffer':audio(h)}
        for n,h in [('Keep Clap.wav',330),('Gap sample.wav',440),('Replacement.wav',550)]])
    drop_at(transfer(button('Preview Keep Clap.wav')),row('clap'),'center')
    expect(row('clap').locator('.channel-name b')).to_have_text('Keep Clap')
    button('Keep Clap step 2').click()
    menu('VIEW','Piano Roll')
    page.get_by_label('Piano Roll sound').select_option('clap')
    page.locator('.r13-piano:visible [data-piano-pitch="72"][data-piano-step="0"]').click()
    baseline=save()
    keep=next(c for c in baseline['channels'] if c['id']=='clap')
    assert keep['sample'] and keep['steps'][1]
    clap_note=[n for n in baseline['notes'] if n.get('channelId')=='clap']
    assert len(clap_note)==1
    menu('VIEW','Workspace')
    drop_at(transfer(button('Preview Gap sample.wav')),row('clap'),'top',row('clap'))
    expect(page.locator('[data-rack-channel-id] .channel-name b')).to_have_text(['Kik','Gap sample','Keep Clap','Snare','Hit'])
    menu('EDIT','Undo')
    expect(page.locator('[data-rack-channel-id] .channel-name b')).to_have_text(['Kik','Keep Clap','Snare','Hit'])
    menu('EDIT','Redo')
    expect(page.locator('[data-rack-channel-id] .channel-name b')).to_have_text(['Kik','Gap sample','Keep Clap','Snare','Hit'])
    # Browser test generates the exact DataTransfer Files payload supplied by a Finder drag.
    native=page.evaluate_handle("""bytes=>{
      const dt=new DataTransfer();
      dt.items.add(new File([new Uint8Array(bytes)],'Finder bass.wav',{type:'audio/wav'}));
      return dt;
    }""",list(audio(220)))
    drop_at(native,row('snare'),'bottom',row('hat'))
    expect(page.locator('[data-rack-channel-id] .channel-name b')).to_have_text(['Kik','Gap sample','Keep Clap','Snare','Finder bass','Hit'])
    button('Instruments').click()
    page.get_by_label('Trap instrument preset').select_option(label='Ember Felt')
    drag=button('Drag instrument to Channel Rack')
    expect(drag).to_have_attribute('draggable','true')
    # Native Chromium drag from the instrument handle through the actual Rack seam.
    drag.drag_to(row('snare'),target_position={'x':90,'y':2})
    expect(page.locator('[data-rack-channel-id] .channel-name b')).to_have_text(['Kik','Gap sample','Keep Clap','Ember Felt','Snare','Finder bass','Hit'])
    drop_at(transfer(button('Preview Replacement.wav')),row('snare'),'center')
    expect(row('snare').locator('.channel-name b')).to_have_text('Replacement')
    data=save()
    assert [c['name'] for c in data['channels']]==['Kik','Gap sample','Keep Clap','Ember Felt','Replacement','Finder bass','Hit']
    assert next(c for c in data['channels'] if c['id']=='clap')==keep
    assert [n for n in data['notes'] if n.get('channelId')=='clap']==clap_note
    ember=next(c for c in data['channels'] if c['name']=='Ember Felt')
    assert ember['instrumentPresetId']=='ember-felt' and not any(ember['steps'])
    assert next(c for c in data['channels'] if c['name']=='Finder bass')['sample']
    assert data.get('mix')==baseline.get('mix')
    page.reload();page.locator('.bd-startup-intro').wait_for(state='hidden')
    page.locator('input[accept*=".bdstudio"]').set_input_files({
        'name':'drops.bdstudio.json','mimeType':'application/json','buffer':json.dumps(data).encode()
    })
    expect(page.locator('[data-rack-channel-id] .channel-name b')).to_have_text([c['name'] for c in data['channels']])
    expect(row('clap')).to_contain_text('Keep Clap')
    assert not errors,errors
    browser.close()
    print('PASS Browser samples, native file payload, and native synth drag insert at marked seams; row centre replaces; original PCM, notes/steps and Mixer preserved; undo/redo and project reload.')
