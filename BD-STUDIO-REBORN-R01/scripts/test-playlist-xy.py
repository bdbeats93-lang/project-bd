"""Browser E2E for independent Playlist axes and aligned clip layers."""
from io import BytesIO
from os import environ
from struct import pack
from wave import open as wave_open
from playwright.sync_api import sync_playwright,expect
url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
pcm=BytesIO()
with wave_open(pcm,'wb') as f:
 f.setparams((1,2,16000,0,'NONE','raw'))
 f.writeframes(b''.join(pack('<h', int(5000*(i%64-32)/32)) for i in range(16000)))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':1500,'height':1000})
 errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
 p.goto(url)
 p.locator('.bd-startup-intro').wait_for(state='hidden')
 p.get_by_role('button',name='Playlist',exact=True).click()
 x=p.get_by_role('slider',name='Playlist zoom',exact=True)
 y=p.get_by_role('slider',name='Playlist vertical zoom',exact=True)
 p.locator('[data-track="0"][data-bar="0"]').click()
 p.get_by_label('Audio import track').select_option(value='0')
 data={'name':'Zoom Fixture.wav','mimeType':'audio/wav','buffer':pcm.getvalue()}
 p.get_by_label('Choose audio files for Playlist').set_input_files(data)
 audio=p.locator('.playlist-audio-clip')
 audio.wait_for()
 pattern=p.locator('.playlist-pattern-clip')
 grid=p.locator('[data-playlist-track="0"]')
 gain=p.locator('.playlist-gain-layer')
 def info():
  return p.evaluate("""() => Object.fromEntries(['[data-playlist-track="0"]','.playlist-pattern-clip','.playlist-audio-clip','.playlist-gain-layer','.playlist-audio-clip svg'].map(s=>{const el=document.querySelector(s),r=el.getBoundingClientRect();return [s,[r.width,r.height,r.y]]}))""")
 old=info()
 y.press('End')
 tall=info()
 assert tall['[data-playlist-track="0"]'][1]>old['[data-playlist-track="0"]'][1]*2
 assert tall['.playlist-pattern-clip'][1]>old['.playlist-pattern-clip'][1]*2
 assert tall['.playlist-audio-clip'][1]>old['.playlist-audio-clip'][1]*2
 assert tall['.playlist-audio-clip svg'][1]>old['.playlist-audio-clip svg'][1]*2
 assert tall['.playlist-gain-layer']==tall['.playlist-audio-clip']
 assert tall['.playlist-audio-clip'][2]>=tall['.playlist-pattern-clip'][2]+tall['.playlist-pattern-clip'][1]
 assert tall['[data-playlist-track="0"]'][0]==old['[data-playlist-track="0"]'][0]
 x.press('End')
 wide=info()
 assert wide['[data-playlist-track="0"]'][0]>tall['[data-playlist-track="0"]'][0]
 assert wide['[data-playlist-track="0"]'][1]==tall['[data-playlist-track="0"]'][1]
 assert audio.get_attribute('data-clip-start')=='0' and pattern.get_attribute('data-clip-start')=='0'
 if environ.get('BD_XY_SCREEN'):p.screenshot(path=environ['BD_XY_SCREEN'])
 p.get_by_role('group',name='Playlist zoom axes').get_by_role('button',name='Reset',exact=True).click()
 expect(x).to_have_value('40');expect(y).to_have_value('23')
 assert not errors,errors
 b.close()
 print('Playlist X/Y: scaled independently; waveform, pattern, gain layer, placement and reset verified.')
