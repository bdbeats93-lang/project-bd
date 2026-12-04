"""Browser regression for BPM estimation. Run Vite, install Playwright/Chromium,
then run this file. TEMPO_TEST_URL and CHROMIUM_BIN can override defaults.
Only generated examples and distributable repository fixtures are read.
"""
from playwright.sync_api import sync_playwright
import re, json, os
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'), args=['--no-sandbox','--no-zygote','--single-process','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
 page=b.new_page(viewport={'width':1658,'height':974});page.set_default_timeout(12000);errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 page.add_init_script("""(() => {
  window.wavForTest=(bpm,mode)=>{
   const rate=22050,size=rate*(mode==='short'?1.9:10)|0,buf=new ArrayBuffer(44+size*2),view=new DataView(buf)
   ;['RIFF',null,'WAVE','fmt ',null,null,null,null,null,'data'].forEach((tag,i)=>{if(tag)for(let k=0;k<4;k++)view.setUint8(i*4+k,tag.charCodeAt(k))})
   view.setUint32(4,36+size*2,true);view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);view.setUint32(40,size*2,true)
   const hit=(t,f,amp,decay=48)=>t>=0&&t<.22?Math.sin(2*Math.PI*f*t)*Math.exp(-t*decay)*amp:0
   function phase(t,k){return t-k*Math.floor(t/k)}
   for(let i=0;i<size;i++){
    const t=i/rate-.12,steps=t*bpm/60,beat=steps%1*60/bpm,env=(Math.floor(steps)%4===0?1:.75)
    const mixed=mode==='mixed',legato=mode==='legato',bar=Math.max(0,Math.floor(steps)),notes=[68,81,91,102,107,91,81,72]
    const tonal=legato?Math.sin(2*Math.PI*notes[bar%8]*t)*5500+Math.sin(2*Math.PI*notes[bar%8]*2*t)*900:0
    const hats=mixed?hit(phase(t,60/bpm/2),4532,4700,95)+hit(phase(t-60/bpm*.25,60/bpm*2),2891,5100,43):0
    const bass=mixed?hit(phase(t-60/bpm*.75,60/bpm*1.5),39,13500,11):0
    const value=mode==='tone'?Math.sin(i/rate*2*Math.PI*440)*6500:mode==='silence'?0:
      t>=0?Math.round((legato?0:hit(beat,74,21000*env))+(mode==='syncopated'?hit(beat-60/bpm*.5,1900,2800):0)+Math.sin(i/rate*2*Math.PI*132)*350+hats+bass+tonal):0
    view.setInt16(44+2*i,Math.min(32767,Math.max(-32768,value)),true)
   }
   return buf
  }
 })()""")
 page.goto(os.environ.get('TEMPO_TEST_URL','http://127.0.0.1:5173/'),wait_until='networkidle')
 target=page.locator('.tempo-drop');assert target.count()==1
 bpm=page.get_by_role('spinbutton',name='Tempo BPM')
 initial=bpm.input_value()
 def drop(t,kind,expect,name=None):
  page.evaluate("""({tempo,kind,name})=>{
   const transfer=new DataTransfer()
   transfer.items.add(new File([wavForTest(tempo,kind)],name||('Finder '+kind+' '+tempo+'.wav'),{type:'audio/wav'}))
   const el=document.querySelector('.tempo-drop')
   el.dispatchEvent(new DragEvent('dragover',{dataTransfer:transfer,cancelable:true,bubbles:true}))
   el.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,cancelable:true,bubbles:true}))
  }""",{'tempo':t,'kind':kind,'name':name})
  target.get_by_text(re.compile(expect)).first.wait_for()
  return target.inner_text()
 readings={}
 for t,kind in [(76,'plain'),(96,'plain'),(128,'plain'),(143,'syncopated'),(174,'plain'),(196,'plain'),(164,'mixed'),(138,'legato'),(164,'short')]:
  result=drop(t,kind,r'^[0-9.]+ BPM$')
  value=float(re.match(r'([0-9.]+) BPM',result).group(1));readings[t,kind]=value
  assert abs(t-value)<1.9 or abs(t-value*2)<2 or abs(t-value/2)<2,(t,value,result)
  assert bpm.input_value()==initial
 print('BPM test:',readings,flush=True)
 drop(0,'tone','No steady beat');drop(0,'silence','No steady beat')
 drop(0,'tone','No steady beat','Drum Loop_164Bpm.wav')
 assert '164 in filename only' in target.inner_text(),target.inner_text()
 option=target.get_by_role('combobox',name='Choose BPM reading');assert 'filename only' in option.locator('option[value="filename"]').inner_text()
 assert target.get_by_role('button',name='Apply BPM to project',exact=True).is_disabled()
 option.select_option('filename')
 target.get_by_role('button',name='Apply 164 BPM to project',exact=True).click()
 assert bpm.input_value()=='164'
 # A contrary filename is not a measurement; the true pulse is shown.
 result=drop(125,'plain',r'^[0-9.]+ BPM$','Beat tagged 164 BPM.wav')
 assert abs(float(re.match(r'([0-9.]+) BPM',result).group(1))-125)<.8 and target.locator('option[value=filename]').inner_text()=='164 BPM · filename only',result
 assert bpm.input_value()=='164'
 measured=page.evaluate("""async()=>{
  const analysis=await import('/src/audio/TempoDetect.ts'),ctx=new OfflineAudioContext(1,1,44100)
  const files=[['mercury-rain',142],['copper-hour',96],['ion-crush',158]]
  return Promise.all(files.map(async([stem,expected])=>{
   const buffer=await fetch('/sound-library/studio-vault/'+stem+'.mp3').then(r=>r.arrayBuffer()).then(raw=>ctx.decodeAudioData(raw))
   const {samples,rate}=analysis.tempoInput(buffer),result=analysis.detectTempo(samples,rate)
   return {stem,expected,result}
  }))
 }""")
 print('Real loops:',json.dumps(measured),flush=True)
 for item in measured:
  assert item['result'] and abs(item['result']['bpm']-item['expected'])<1.0,item
 with page.expect_file_chooser(timeout=5000) as picker:
  target.get_by_role('button',name='Choose audio for BPM analysis').click()
 picker.value.set_files(str(Path(__file__).resolve().parents[1]/'public/sound-library/studio-vault/ion-crush.mp3'))
 target.get_by_text(re.compile(r'^[0-9.]+ BPM$')).first.wait_for()
 assert bpm.input_value()=='164'
 assert not errors,errors
 print('PASS transport file picker and drop, mixed/tonal/short detection, no-fake silence, filename hint explicit and verified Studio Vault fixtures')
