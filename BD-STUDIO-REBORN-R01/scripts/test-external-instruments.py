"""Browser/renderer E2E; actual native instrument audio is tested in tests/external-vst.cjs."""
from os import environ
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 def setup(desktop=False):
  p=b.new_page(viewport={'width':1440,'height':1000},accept_downloads=True)
  errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
  if desktop:
   p.add_init_script("""window.bdVst={ scanInstalled:async()=>[{id:'test-candidate',name:'Test instrument',scope:'System'}],
     choose:async (kind,candidate)=>{window.chosenCandidate=candidate;return {id:'local-choice',name:'Test instrument',kind}},
     renderInstrument:async (id, request)=>{
      window.lastNoteRender={id,request}
      const count=24000,pcm=new Float32Array(count*2)
      for(let i=0;i<pcm.length;i++)pcm[i]=0.1*Math.sin(i/48000*Math.PI*880)
      return {audio:new Uint8Array(pcm.buffer),sampleRate:48000}
     }}""")
  p.goto(url)
  p.locator('.bd-startup-intro').wait_for(state='hidden')
  p.get_by_role('button',name='Piano Roll',exact=True).click()
  p.locator('[data-piano-pitch="81"][data-piano-step="1"]').click()
  p.get_by_role('button',name='TOOLS',exact=True).click()
  p.get_by_role('button',name='External instruments…',exact=True).click()
  return p,p.get_by_role('dialog',name='External instruments'),errors
 p,dialog,errors=setup()
 expect(dialog.get_by_text('The browser cannot load VST3 instruments.',exact=False)).to_be_visible()
 assert not dialog.get_by_role('button',name='Choose VST3 instrument').count()
 assert [a.get_attribute('href') for a in dialog.get_by_role('link').all()]==[
  'https://store.decentsamples.com/downloads/decent-sampler/versions', 'https://surge-synthesizer.github.io/downloads/',
  'https://github.com/asb2m10/dexed/releases', 'https://surge-synth-team.org/ob-xf/',
  'https://vital.audio/', 'https://www.waves.com/bundles/free-plugin-pack', 'https://refx.com/nexus/']
 catalog_search=dialog.get_by_role('searchbox',name='Find an external instrument')
 catalog_search.fill('piano')
 expect(dialog.get_by_role('link',name='Decent Sampler')).to_be_visible()
 expect(dialog.get_by_role('link',name='Dexed')).to_be_visible()
 assert not dialog.get_by_role('link',name='Vital Basic').count()
 catalog_search.fill('made up')
 expect(dialog.get_by_role('status')).to_have_text('No instruments match this search.')
 catalog_search.fill('')
 with p.expect_download() as downloaded:
  dialog.get_by_role('button',name='Export Piano Roll MIDI').click()
 midi=Path(downloaded.value.path()).read_bytes()
 assert midi[:4]==b'MThd' and bytes([144,81]) in midi and bytes([128,81]) in midi
 if environ.get('BD_EXTERNAL_SCREEN'): p.screenshot(path=environ['BD_EXTERNAL_SCREEN'])
 dialog.get_by_role('button',name='Go to Playlist import').click()
 expect(p.get_by_role('button',name='Import audio / samples')).to_be_focused()
 assert not errors,errors
 p.close()
 p,dialog,errors=setup(True)
 dialog.get_by_role('button',name='Scan installed VST3').click()
 dialog.get_by_role('list',name='Installed VST3 plug-ins').get_by_role('button',name='Test instrument System').click()
 assert p.evaluate('window.chosenCandidate')=='test-candidate'
 dialog.get_by_role('button',name='Sample to Rack').click()
 expect(p.get_by_label('Piano Roll sound').locator('option:checked')).to_contain_text('Test instrument · Sample')
 assert p.evaluate('window.lastNoteRender.request.notes[0].pitch')==60
 assert not errors,errors
 p.close()
 p,dialog,errors=setup(True)
 dialog.get_by_role('button',name='Choose VST3 instrument').click()
 dialog.get_by_label('VST3 destination track').select_option('1')
 dialog.get_by_label('VST3 destination bar').select_option('2')
 dialog.get_by_role('button',name='Render to Playlist').click()
 expect(p.locator('.playlist-audio-clip')).to_contain_text('Test instrument')
 request=p.evaluate('window.lastNoteRender')
 assert request['id']=='local-choice' and request['request']['notes'][0]['pitch']==81
 p.get_by_role('button',name='Piano Roll',exact=True).click()
 assert p.locator('.piano-note-region').count()==1
 assert not errors,errors
 b.close()
 print('External instruments: official browser directory, MIDI download, Playlist import handoff and instrument renderer placement without removing notes.')
