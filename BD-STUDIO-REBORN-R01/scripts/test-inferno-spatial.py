"""E2E Vite dev: verifies the insert via Browser/Mixer and true live-equivalent DSP via native OfflineAudioContext."""
from os import environ
from playwright.sync_api import sync_playwright
url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=['--no-sandbox','--disable-dev-shm-usage'])
 page=browser.new_page(viewport={'width':1052,'height':800})
 errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto(url)
 page.locator('.bd-startup-intro').wait_for(state='hidden')
 page.get_by_placeholder('Search sounds and files').fill('Throw + Space')
 page.get_by_role('button',name='Insert INFERNO · Throw + Space',exact=True).click()
 fx=page.get_by_role('region',name='INFERNO Throw and Space')
 fx.wait_for()
 assert fx.get_by_role('region',name='Space Reverb').get_by_role('slider').count()==8
 assert fx.get_by_role('region',name='Throw Delay').get_by_role('slider').count()==4
 assert fx.get_by_role('slider',name='Time',exact=True).is_disabled()
 fx.get_by_label('Throw tempo division').select_option(label='Free')
 assert fx.get_by_role('slider',name='Time',exact=True).is_enabled()
 fx.get_by_role('slider',name='Pre-delay',exact=True).focus(); page.keyboard.press('End')
 assert fx.get_by_role('slider',name='Pre-delay',exact=True).input_value()=='250'
 fx.get_by_role('button',name='Mute wet output').click()
 assert fx.get_by_role('button',name='Mute wet output').get_attribute('aria-pressed')=='true'
 slot=page.get_by_role('dialog',name='INFERNO · Throw + Space · Master',exact=False)
 slot.get_by_role('button',name='Save Plugin preset').click()
 slot.get_by_label('Plugin preset name').fill('High Plate Test')
 slot.get_by_role('button',name='Create',exact=True).click()
 preset=page.evaluate("JSON.parse(localStorage.getItem('bd-studio-user-presets-v1')).find(p=>p.name==='High Plate Test')")
 assert preset['slot']['infernoSpatial']['preDelay']==250 and preset['slot']['infernoSpatial']['killWet']
 fx.get_by_role('button',name='Mute wet output').click()
 if environ.get('BD_FX_SCREENSHOT'):page.screenshot(path=environ['BD_FX_SCREENSHOT'])

 result=page.evaluate("""async () => {
  const {MixerBus,defaultStrip}=await import('/src/audio/Mixer.ts');
  const {AudioEngine}=await import('/src/audio/AudioEngine.ts');
  const {infernoSpatialTail}=await import('/src/audio/InfernoSpatial.ts');
  const {infernoSpatialBank}=await import('/src/factory/InfernoSpatialBank.ts');
  const rate=24000;
  async function render(settings,tempo=120,enabled=true){
    const c=new OfflineAudioContext(2,rate*3,rate), b=new MixerBus(c,c.destination);
    b.apply({...defaultStrip(),slots:[{kind:'infernoSpatial',enabled,amount:50,infernoSpatial:settings}]},false,tempo);
    const ab=c.createBuffer(2,64,rate), v=c.createBufferSource();
    ab.getChannelData(0)[0]=.5;v.buffer=ab;v.connect(b.input);v.start(0);
    return await c.startRendering();
  }
  function rms(w,a,b,ch=0){
    const f=w.getChannelData(ch),s=Math.round(a*rate),end=Math.round(b*rate);
    let sum=0;for(let i=s;i<end;i++){if(!Number.isFinite(f[i]))throw Error('nonfinite');sum+=f[i]**2;}
    return Math.sqrt(sum/(end-s));
  }
  const opts={spaceOn:false,throwOn:true,throwMix:100,throwDivision:0,throwMs:150,feedback:48,pingPong:true,throwDamp:9000};
  const delay=await render(opts);
  const sync=await render({...opts,throwDivision:.5,feedback:0},120);
  const faster=await render({...opts,throwDivision:.5,feedback:0},180);
  const muted=await render({...opts,killWet:true}),inMuted=await render({...opts,killInput:true});
  const dry=await render(opts,120,false);
  const room=await render({throwOn:false,spaceOn:true,spaceMix:100,preDelay:120,decay:1.75,lowRatio:1.12,highRatio:.7,modDepth:0});
  const long=await render({throwOn:false,spaceOn:true,spaceMix:100,preDelay:120,decay:4.7,lowRatio:1.7,highRatio:.7,modDepth:1.4});
  const nofxDur=await (new AudioEngine()).renderWav(24000,3);
  const e=new AudioEngine();e.setMix({master:{...defaultStrip(),slots:[{kind:'infernoSpatial',enabled:true,amount:50,infernoSpatial:{throwOn:false,decay:6,lowRatio:1.2}}]}});
  const wav=await e.renderWav(24000,3);
  const projectTail=infernoSpatialTail({throwOn:false,decay:6,lowRatio:1.2},120);
  if(infernoSpatialBank.length!==24)throw Error('Missing factory programs');
  const isAudible=(v)=> v>0.00015;
  if(rms(delay,0,.135)>1e-5||!isAudible(rms(delay,.148,.165))||!isAudible(rms(delay,.31,.36,1)))throw Error('No separated ping-pong repeats');
  if(!isAudible(rms(sync,.247,.275))||!isAudible(rms(faster,.164,.192)))throw Error('Sync tempo not reflected in render');
  if(![muted,inMuted,dry].every(w=>isAudible(rms(w,0,.03))&&rms(w,.14,.4)<1e-6))throw Error('Gate/true bypass');
  if(rms(room,0,.119)>1e-5||!isAudible(rms(room,.121,.22))||rms(long,1.8,2.4)<=2*rms(room,1.8,2.4))throw Error('Pre-delay/continuous tail');
  if(wav.duration<=nofxDur.duration+4 || projectTail<=7)throw Error('Render WAV cuts long spatial tail');
  return {echo:rms(delay,.148,.165),cross:rms(delay,.31,.36,1),room:rms(room,.121,.22),late:rms(long,1.8,2.4),wavExtension:wav.duration-nofxDur.duration};
 }""")
 assert not errors,errors
 print('INFERNO Spatial Browser/Mixer, eight reverb controls, persisted preset, tempo and true WAV tails',result)
 browser.close()
