"""Start Vite dev and verify the Vintage Room insert and native DSP in Chromium."""
from os import environ
from playwright.sync_api import sync_playwright
url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=browser.new_page(viewport={'width':1052,'height':750})
 errs=[];page.on('pageerror',lambda e: errs.append(str(e)))
 page.goto(url)
 page.locator('.bd-startup-intro').wait_for(state='hidden')
 page.get_by_placeholder('Search sounds and files').fill('Vintage Room')
 page.get_by_role('button',name='Insert BD Vintage Room',exact=True).click()
 room=page.get_by_role('region',name='BD Vintage Room',exact=True)
 room.wait_for()
 assert room.get_by_role('slider').count()==15
 assert room.get_by_role('combobox',name='Vintage Room program').locator('option').count()==25
 room.get_by_role('combobox',name='Vintage Room mode').select_option(label='Plate')
 room.get_by_role('combobox',name='Vintage Room color').select_option(label='Warm / ’70')
 room.get_by_role('slider',name='Decay',exact=True).focus(); page.keyboard.press('End')
 assert room.get_by_role('slider',name='Decay',exact=True).input_value()=='8'
 plugin=page.get_by_role('dialog',name='BD Vintage Room · Master',exact=False)
 plugin.get_by_role('button',name='Save Plugin preset').click()
 plugin.get_by_label('Plugin preset name').fill('Tail proof')
 plugin.get_by_role('button',name='Create',exact=True).click()
 entry=page.evaluate("JSON.parse(localStorage.getItem('bd-studio-user-presets-v1')).find(p=>p.name==='Tail proof')")
 assert entry['slot']['bdVintageRoom']['decay']==8 and entry['slot']['bdVintageRoom']['mode']=='plate'
 room.get_by_role('combobox',name='Vintage Room program').select_option(label='Copper Hall')
 assert room.get_by_role('slider',name='Decay',exact=True).input_value()=='3.34'
 if environ.get('BD_VINTAGE_ROOM_SCREENSHOT'):page.screenshot(path=environ['BD_VINTAGE_ROOM_SCREENSHOT'])

 result=page.evaluate("""async () => {
  const {createBDVintageRoom}=await import('/src/audio/BDVintageRoom.ts');
  const {AudioEngine}=await import('/src/audio/AudioEngine.ts');
  const {defaultStrip}=await import('/src/audio/Mixer.ts');
  const rate=22050,n=rate*3;
  const base={mode:'hall',color:'classic',decay:1.75,preDelay:120,depth:38,highShelf:-15};
  async function render(settings,mix=100){
    const c=new OfflineAudioContext(2,n,rate),fx=createBDVintageRoom(c),buf=c.createBuffer(1,63,rate),src=c.createBufferSource();
    buf.getChannelData(0)[0]=.6;src.buffer=buf;src.connect(fx.input);fx.out.connect(c.destination);fx.update(mix,settings);src.start();
    const out=await c.startRendering();return [out.getChannelData(0),out.getChannelData(1)];
  }
  function rms(a,start,end){
    let energy=0;for(let i=Math.round(start*rate);i<Math.round(end*rate);i++){if(!Number.isFinite(a[i]))throw Error('nonfinite');energy+=a[i]**2;}
    return Math.sqrt(energy/Math.max(1,Math.round((end-start)*rate)));
  }
  function diff(a,b){
   let energy=0;for(let i=0;i<a.length;i++){if(!Number.isFinite(b[i]))throw Error('nonfinite');energy+=(a[i]-b[i])**2;}
   return Math.sqrt(energy/a.length)
  }
  const [a,right]=await render(base);
  if(rms(a,0,.118)>1e-5||rms(a,.12,.32)<.00015||diff(a,right)<.0002)throw Error('Predelay or stereo output missing');
  const [dry]=await render(base,0);
  if(Math.abs(dry[0]-.6)>.0001||rms(dry,.13,2.5)>1e-7)throw Error('Dry-only mix is not transparent');
  const changes={mode:'room',color:'warm',decay:.35,preDelay:0,depth:0,rate:.47,highShelf:0,bassFreq:130,bassMult:.48,
    size:32,attack:0,early:0,late:0,highFreq:2200,lowCut:460,highCut:2100};
  const verified={};
  for(const [key,value] of Object.entries(changes)){
   const [b]=await render({...base,[key]:value});verified[key]=diff(a,b);
   if(verified[key]<.000016)throw Error('No audio change for '+key+' '+verified[key])
  }
  const engine=new AudioEngine();engine.setMix({master:{...defaultStrip(),slots:[{kind:'bdVintageRoom',enabled:true,amount:50,bdVintageRoom:{decay:6,bassMult:1.2}}]}});
  const baseline=await new AudioEngine().renderWav(22050,3),wav=await engine.renderWav(22050,3);
  if(wav.duration-baseline.duration<4)throw Error('Offline duration clips long tail')
  return {controls:Object.keys(verified).length,activeReverb:rms(a,.12,.32),stereo:diff(a,right),wavExtension:wav.duration-baseline.duration}
 }""")
 assert not errs,errs
 print('BD Vintage Room Browser/Mixer, program, persistence and individual native audio controls',result)
 browser.close()
