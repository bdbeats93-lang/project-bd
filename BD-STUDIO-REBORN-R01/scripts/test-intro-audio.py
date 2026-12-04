"""E2E: Vite dev or preview; Playwright Chromium with sound allowed and blocked."""
from os import environ
from playwright.sync_api import sync_playwright

url=environ.get('BD_TEST_URL','http://127.0.0.1:5173/')
def session(pw,policy):
 return pw.chromium.launch(executable_path=environ.get('BD_CHROMIUM'),args=[
     '--no-sandbox','--disable-dev-shm-usage','--autoplay-policy='+policy,
     '--disable-features=PreloadMediaEngagementData,MediaEngagementBypassAutoplayPolicies'])
with sync_playwright() as pw:
 for allowed in [True,False]:
  b=session(pw,'no-user-gesture-required' if allowed else 'document-user-activation-required')
  p=b.new_page(viewport={'width':1440,'height':1000})
  p.set_default_timeout(6000)
  errs=[];p.on('pageerror',lambda e:errs.append(str(e)))
  p.add_init_script('''
   window.introTimeline=[];
   const monitor=new MutationObserver(records=>{
     for(const change of records){
       if(!change.target.matches('.bd-startup-intro'))continue;
       introTimeline.push({open:change.target.open,stage:change.target.dataset.stage,kind:change.attributeName,time:performance.now()});
     }
   });
   monitor.observe(document,{subtree:true,attributes:true,attributeFilter:['open','data-stage']});
  ''')
  p.goto(url,wait_until='domcontentloaded')
  splash=p.get_by_role('dialog',name='BD Studio opening')
  splash.wait_for()
  sound=p.locator('.bd-startup-intro audio')
  playing="!document.querySelector('.bd-startup-intro audio').paused && document.querySelector('.bd-startup-intro audio').currentTime>.08"
  if allowed:
   p.wait_for_function(playing)
   splash.get_by_text('PROFESSIONAL EDITION').wait_for()
   assert not sound.evaluate('e=>e.paused')
   splash.wait_for(state='hidden')
   timeline=p.evaluate('introTimeline')
   gap=timeline[-1]['time']-min(x['time'] for x in timeline if x['open'])
   started=min(x['time'] for x in timeline if x['open'])
   signature=min(x['time'] for x in timeline if x['open'] and x['stage']=='signature')
   assert 1975<=signature-started<2300,timeline
   assert 3975<=gap<4350,gap
   assert sound.evaluate('e=>e.paused')
  else:
   play=splash.get_by_role('button',name='Play with sound')
   play.wait_for()
   assert sound.evaluate('e=>e.paused')
   play.click()
   p.wait_for_function(playing)
   assert splash.get_by_role('region',name='BD INFERNO pre-intro').is_visible()
   splash.get_by_role('button',name='Skip intro').click()
   assert sound.evaluate('e=>e.paused')
   # Sound remains accessible even if a first-time visitor missed the prompt.
   p.get_by_role('button',name='HELP',exact=True).click()
   p.get_by_role('button',name='Replay intro with sound',exact=True).click()
   splash.wait_for()
   p.wait_for_function(playing)
   p.keyboard.press('Escape')
   assert sound.evaluate('e=>e.paused')
  actual=p.evaluate('''async ()=>{
     const el=document.querySelector('.bd-startup-intro audio');
     const ctx=new OfflineAudioContext(2,1,48000);
     const ab=await ctx.decodeAudioData(await (await fetch(el.src)).arrayBuffer());
     let peak=0,tail=0,seam=0,p1=0,p2=0,e1=0,e2=0;for(let i=0;i<ab.numberOfChannels;i++){
       const track=ab.getChannelData(i);
       for(let j=0;j<track.length;j++){
         const a=Math.abs(track[j]);peak=Math.max(peak,a);if(j>ab.length-1000)tail=Math.max(tail,a);
         if(Math.abs(j-ab.sampleRate*2)<960)seam=Math.max(seam,a);
         if(j<ab.sampleRate*2){p1=Math.max(p1,a);e1+=a*a}else{p2=Math.max(p2,a);e2+=a*a}
       }
     }
     return {duration:ab.duration,channels:ab.numberOfChannels,peak,tail,seam,p1,p2,preRms:Math.sqrt(e1/ab.length),signatureRms:Math.sqrt(e2/ab.length)};
   }''')
  assert abs(actual['duration']-4)<.002 and actual['channels']==2 and .35<actual['p1']<.72 and .35<actual['p2']<.72 and actual['tail']<.005 and actual['seam']<.005 and actual['preRms']>.025 and actual['signatureRms']>.015,actual
  assert not errs,errs
  print(('Autoplay allowed: synchronized 2-second INFERNO and 2-second Signature, stops on timeout' if allowed else
    'Autoplay blocked: explicit Play and Help replay both sound; Skip and Escape stop playback'),actual)
  b.close()
