"""E2E of web-only Decent Sampler / OB-Xf WAV workflows; no proprietary audio or native plug-in."""
from io import BytesIO
from math import sin, pi
from os import environ
from struct import pack, iter_unpack
from wave import open as wave_open
import json
from playwright.sync_api import sync_playwright,expect

def make_wav():
    f=BytesIO()
    with wave_open(f,'wb') as wav:
        wav.setparams((1,2,16000,0,'NONE','raw'))
        wav.writeframes(b''.join(pack('<h', int(5000*sin(2*pi*261.63*i/16000))) for i in range(16000)))
    return f.getvalue()

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':1420,'height':974},accept_downloads=True)
    page.set_default_timeout(10000)
    page.add_init_script("Object.defineProperty(window,'showSaveFilePicker',{value:undefined})")
    errors=[]
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'))
    page.locator('.bd-startup-intro').wait_for(state='hidden')
    def button(name,scope=page):
        return scope.get_by_role('button',name=name,exact=True)
    button('Plugins').click()
    button('VST Lite').click()
    card=page.get_by_role('region',name='Decent Sampler for web')
    expect(card).to_contain_text('Sample playback, not VST.')
    chooser=card.get_by_label('Choose Decent Sampler WAV')
    chooser.set_input_files({'name':'test.wav','mimeType':'audio/wav','buffer':b'INVALID WAV DATA'*64})
    expect(card.get_by_role('status')).to_have_text('Could not decode this WAV. Try exporting it as PCM WAV.')
    assert page.locator('.channel-row').count()==4
    sidebar_search=page.get_by_placeholder('Search sounds and files')
    button('Plugins').click()
    sidebar_search.fill('Decent Sampler')
    expect(card).to_have_count(1)
    if environ.get('BD_DECENT_SCREEN'):
        page.screenshot(path=environ['BD_DECENT_SCREEN'])
    with page.expect_file_chooser() as picker:
        button('Load Decent Sampler WAV',card).click()
    title='Decent Sampler - Test C4'
    picker.value.set_files({'name':title+'.wav','mimeType':'audio/wav','buffer':make_wav()})
    expect(page.locator('.channel-row').get_by_text(title,exact=True)).to_be_visible()
    expect(page.locator('.r13-piano:visible .panel-title')).to_contain_text(title)
    page.locator('[data-piano-pitch="72"][data-piano-step="0"]').click()
    button('TOOLS').click()
    button('Render WAV / stems').click()
    page.get_by_label('Bit depth').select_option('16')
    page.get_by_label('Effect tail (seconds)').fill('0')
    with page.expect_download() as downloaded:
        button('RENDER / DOWNLOAD').click()
    with wave_open(str(downloaded.value.path())) as wav:
        frames=list(iter_unpack('<hh',wav.readframes(wav.getnframes())))
        pcm=[left for left,_ in frames]
        assert max(pcm)>100
        span=pcm[int(.03*wav.getframerate()):int(.15*wav.getframerate())]
        crossings=sum(a<0<=b for a,b in zip(span,span[1:]))
        pitch=crossings*wav.getframerate()/len(span)
        assert abs(pitch-523.26)<12,pitch
    page.get_by_role('dialog',name='BD EXPORT PRO').get_by_role('button',name='Close window').click()
    with page.expect_download() as saved:
        button('FILE').click()
        page.locator('#studio-menu').get_by_role('button',name='Save',exact=True).click()
    data=json.loads(saved.value.path().read_bytes())
    channel=next(c for c in data['channels'] if c['name']==title)
    assert channel['sampleRootPitch']==60 and channel['sample'] and any(n['channelId']==channel['id'] for n in data['notes'])
    sidebar_search.fill('OB XF')
    ob=page.get_by_role('region',name='OB-Xf for web')
    expect(ob).to_be_visible()
    expect(card).to_have_count(0)
    with page.expect_file_chooser() as picker:
        button('Load OB-Xf WAV',ob).click()
    ob_title='OB-Xf · Test C4'
    picker.value.set_files({'name':'Test C4.wav','mimeType':'audio/wav','buffer':make_wav()})
    expect(page.locator('.channel-row').get_by_text(ob_title,exact=True)).to_be_visible()
    expect(page.locator('.r13-piano:visible .panel-title')).to_contain_text(ob_title)
    sidebar_search.fill('OB-Xf')
    expect(ob).to_be_visible()
    assert not errors,errors
    browser.close()
    print('PASS Decent Sampler and OB-Xf discovery without inventory; invalid WAV rejected; named WAV channels open Piano Roll; C5 renders octave above C4; portable project retains sample and note.')
