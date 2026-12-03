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
       introTimeline.push({open:change.target.open,time:performance.now()});
     }
   });
   monitor.observe(document,{subtree:true,attributes:true,attributeFilter:['open']});
  ''')
  p.goto(url,wait_until='domcontentloaded')
  splash=p.get_by_role('dialog',name='BD Studio opening')
  splash.wait_for()
  sound=p.locator('.bd-startup-intro audio')
  playing="!document.querySelector('.bd-startup-intro audio').paused && document.querySelector('.bd-startup-intro audio').currentTime>.08"
  if allowed:
   p.wait_for_function(playing)
   splash.wait_for(state='hidden')
   timeline=p.evaluate('introTimeline')
   gap=timeline[-1]['time']-min(x['time'] for x in timeline if x['open'])
   assert 1975<=gap<2200,gap
   assert sound.evaluate('e=>e.paused')
  else:
   play=splash.get_by_role('button',name='Play with sound')
   play.wait_for()
   assert sound.evaluate('e=>e.paused')
   play.click()
   p.wait_for_function(playing)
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
     let peak=0,tail=0;for(let i=0;i<ab.numberOfChannels;i++){
       const track=ab.getChannelData(i);
       for(let j=0;j<track.length;j++){peak=Math.max(peak,Math.abs(track[j]));if(j>ab.length-1000)tail=Math.max(tail,Math.abs(track[j]))}
     }
     return {duration:ab.duration,channels:ab.numberOfChannels,peak,tail};
   }''')
  assert abs(actual['duration']-2)<.002 and actual['channels']==2 and .35<actual['peak']<.72 and actual['tail']<.005,actual
  assert not errs,errs
  print(('Autoplay allowed: synchronized 2-second intro, stops on timeout' if allowed else
    'Autoplay blocked: explicit Play and Help replay both sound; Skip and Escape stop playback'),actual)
  b.close()
