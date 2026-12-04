"""Render nine Inferno processors in Chromium, measure the output rather than the UI labels.
Run a Vite server and set INFERNO_TEST_URL to its URL (defaults to http://127.0.0.1:5173).
"""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN", "/usr/bin/chromium"), args=["--no-sandbox"])
    page = browser.new_page()
    page.goto(os.environ.get("INFERNO_TEST_URL", "http://127.0.0.1:5173/"))
    report = page.evaluate("""async () => {
      const { tonePackDefinitions: defs, createTonePack } = await import('/src/audio/InfernoTonePack.ts');
      const rate = 48000, len = rate;
      const sine = (f, t) => Math.sin(2*Math.PI*f*t);
      const failures=[], metrics={};
      const check=(name,value,test)=>{metrics[name]=value; if(!test(value)) failures.push(name);};
      async function render(name, generator, values={}, anti=false) {
        const c=new OfflineAudioContext(2,len,rate);
        const s=c.createBufferSource(), b=c.createBuffer(2,len,rate);
        for(let i=0;i<len;i++){ const v=generator(i/rate); b.getChannelData(0)[i]=v; b.getChannelData(1)[i]=v*(anti?-1:1); }
        s.buffer=b;
        if(name) {
          const g=createTonePack(c,'infernoTone'+name);
          g.update(values,130); s.connect(g.input); g.out.connect(c.destination);
        } else s.connect(c.destination);
        s.start();
        const x=(await c.startRendering()).getChannelData(0);
        if(!x.every(Number.isFinite)) failures.push(name+' nonfinite');
        return x;
      }
      function rms(x,a=.5,b=.9) {let s=0; for(let i=a*rate|0;i<(b*rate|0);i++) s+=x[i]**2; return Math.sqrt(s/((b-a)*rate));}
      function at(x,f,a=.5,b=.9) {let re=0,im=0; const j=a*rate|0,k=b*rate|0; for(let i=j;i<k;i++){re+=x[i]*sine(f,i/rate);im+=x[i]*sine(f,i/rate+.25/f);} return 2*Math.hypot(re,im)/(k-j);}
      for(const [name,d] of Object.entries(defs)) {
        if(d.presets.length<2 || !d.presets.every(p=>d.controls.every(c=>Number.isFinite(p.values[c.key])&&p.values[c.key]>=c.min&&p.values[c.key]<=c.max))) failures.push(name+' presets');
      }
      check('definitions',Object.keys(defs).length,v=>v===9);
      let sig=t=>.22*sine(30,t)+.22*sine(240,t);
      let x=await render('Rumble',sig);
      check('rumble attenuated',at(x,30),v=>v<.012); check('voice body kept',at(x,240),v=>v>.19);
      sig=t=>.15*(sine(50,t)+sine(100,t)+sine(150,t)+sine(350,t));
      x=await render('Hum',sig);
      check('mains+harmonics',Math.max(...[50,100,150].map(f=>at(x,f))),v=>v<.015); check('non-hum kept',at(x,350),v=>v>.14);
      sig=t=>.22*sine(430,t)+.3*sine(8260,t);
      x=await render('DeEss',sig,{freq:5500,threshold:-34,ratio:8});
      check('sibilance reduced',at(x,8260),v=>v<.13); check('vocal body kept',at(x,430),v=>v>.19);
      sig=t=>t>.40&&t<.53?.55*sine(340,t):0;
      const punch=await render('Transient',sig,{attack:90,sensitivity:4}), tame=await render('Transient',sig,{attack:-90,sensitivity:4});
      check('transient punch over tame',rms(punch,.405,.42)/rms(tame,.405,.42),v=>v>1.3);
      sig=t=>.36*sine(500,t);
      const paraDry=await render('Parallel',sig,{mix:0}), paraWet=await render('Parallel',sig,{mix:100,threshold:-40,ratio:12,makeup:0});
      check('parallel variable compression',rms(paraWet)/rms(paraDry),v=>v<.4);
      x=await render('Expander',t=>(t<.45?.002:.26)*sine(460,t),{threshold:-35,depth:25,release:70},true);
      check('quiet region expansion',rms(x,.25,.4),v=>v<.00015); check('anti-phase louder region remains',at(x,460),v=>v>.23);
      x=await render('Clip',t=>.8*sine(550,t),{drive:8,ceiling:-4});
      check('clip plateau',Math.max(...x.slice(rate/2,rate*.9)),v=>v>.59&&v<.72);
      sig=t=>.28*(sine(70,t)+sine(900,t)+sine(6100,t));
      x=await render('Multiband',sig,{low:-40,mid:0,high:0,ratio:8});
      check('multiband low attenuation',at(x,70),v=>v<.12); check('other bands remain',Math.min(at(x,900),at(x,6100)),v=>v>.20);
      x=await render('Exciter',t=>.21*sine(5000,t),{freq:4000,drive:8,mix:55});
      check('exciter harmonics',at(x,10000),v=>v>.018); check('exciter retains input fundamental',at(x,5000),v=>v>.19);
      return {metrics,failures};
    }""")
    browser.close()
    print(report["metrics"])
    assert not report["failures"], report["failures"]
