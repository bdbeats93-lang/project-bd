"""Instrument factory rack/browser and all-patch OfflineAudioContext test (run on Vite dev)."""
from io import BytesIO
from math import sin,tau
from os import environ
from struct import pack
from wave import open as wave_open
from playwright.sync_api import sync_playwright

pcm=BytesIO()
with wave_open(pcm,'wb') as wav:
 wav.setparams((1,2,16000,0,'NONE','not compressed'))
 wav.writeframes(b''.join(pack('<h', int(1800*sin(tau*220*n/16000))) for n in range(16000)))

banks={'BD SYNTH':'Skyline Saw','BD KEYS':'Smoke Felt','BD 808 LAB':'Deep Foundation','BD SAMPLER':'Clean Hit'}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=browser.new_page(viewport={'width':1440,'height':1000})
 page.set_default_timeout(10000)
 errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'))
 page.locator('.bd-startup-intro').wait_for(state='hidden')
 page.get_by_role('button',name='Instruments',exact=True).click()
 panel=page.locator('.arrangement .instrument-panel')
 for name,preset in banks.items():
  panel.get_by_role('button',name=name,exact=True).click()
  chooser=panel.get_by_label('Factory preset: '+name)
  assert chooser.locator('optgroup option').count()==24
  chooser.select_option(label=preset)
  assert chooser.locator('option:checked').inner_text()==preset
  assert 'loaded' in panel.get_by_role('status').last.inner_text()
  assert panel.get_attribute('data-instrument')==name
 if panel.get_by_role('button',name='Audition factory instrument').is_enabled():
  raise AssertionError('Sampler must ask for source first')
 panel.locator('.sample-load input').set_input_files({'name':'test-tone.wav','mimeType':'audio/wav','buffer':pcm.getvalue()})
 page.wait_for_function("document.querySelector('.arrangement .bd-instrument-factory button').disabled===false")
 sampler=panel.get_by_label('Factory preset: BD SAMPLER')
 assert sampler.locator('option:checked').inner_text()=='Clean Hit'
 sampler.select_option(label='Vinyl Keys')
 assert panel.get_by_text('test-tone.wav',exact=True).count()>0
 panel.get_by_role('button',name='Audition factory instrument').click()
 page.wait_for_function("document.querySelector('.arrangement .instrument-panel [role=status]').textContent.includes('Audition: Vinyl Keys')")

 panel.get_by_role('button',name='BD SYNTH',exact=True).click()
 panel.get_by_label('Factory preset: BD SYNTH').select_option(label='Skyline Saw')
 panel.get_by_role('button',name='Add preset as Rack instrument').click()
 page.get_by_role('button',name='Instruments',exact=True).click()
 panel.get_by_label('Instrument edit target').select_option(label='Skyline Saw')
 panel.get_by_label('Factory preset: BD SYNTH').select_option(label='Parallax Lead')
 assert panel.get_by_label('Instrument edit target').locator('option:checked').inner_text()=='Parallax Lead'
 assert panel.get_by_label('Factory preset: BD SYNTH').locator('option:checked').inner_text()=='Parallax Lead'

 report=page.evaluate("""async ()=>{
  const {factoryInstrumentBank}=await import('/src/factory/InstrumentBanks.ts');
  const {voice}=await import('/src/audio/Instruments.ts');
  const {findTrapPatch}=await import('/src/audio/TrapBank.ts');
  const all=Object.values(factoryInstrumentBank).flat(), ids=new Set(), waves=new Set();
  for(const p of all){
   if(ids.has(p.id)||findTrapPatch(p.id)!==p)throw Error('Duplicate or missing preset '+p.id);
   ids.add(p.id);
   const rate=22050,n=rate*3,ctx=new OfflineAudioContext(2,n,rate), buffer=ctx.createBuffer(1,rate*2,rate);
   const raw=buffer.getChannelData(0);
   for(let i=0;i<raw.length;i++){
    const t=i/rate;raw[i]=.42*Math.sin(t*440*Math.PI)+.17*Math.sin(t*2880*Math.PI)+.09*Math.sin(t*10600*Math.PI);
   }
   const s={...p.settings,presetId:p.id};
   voice(ctx,ctx.destination,s,s.instrument==='BD 808 LAB'?48:60,1.1,80,.01,buffer);
   const data=(await ctx.startRendering()).getChannelData(0);
   let energy=0,peak=0,hash=0;
   for(let i=0;i<data.length;i++){const x=data[i];if(!Number.isFinite(x))throw Error('Nonfinite '+p.id);
    energy+=x*x;peak=Math.max(peak,Math.abs(x));hash=Math.imul(hash^Math.round(x*1000000),16777619);
   }
   if((energy/n)**.5<.008||peak>=1)throw Error('Silence or clip '+p.id+': '+peak);
   if(waves.has(hash))throw Error('Duplicate sound '+p.id);
   waves.add(hash);
  }
  return {patches:all.length,distinctAudio:waves.size};
 }""")
 assert report=={'patches':96,'distinctAudio':96},report
 assert not errors,errors
 print('Factory banks, real distinct renders, sampler source protection and channel application passed',report)
 browser.close()
