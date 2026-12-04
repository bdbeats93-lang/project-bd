"""Chromium E2E for local BPM discovery, drag sources and manual Apply."""
from os import environ
from playwright.sync_api import sync_playwright
import re
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=environ.get('BD_CHROMIUM'), args=['--no-sandbox','--no-zygote','--single-process','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
 page=b.new_page(viewport={'width':1658,'height':974});page.set_default_timeout(12000);errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 page.add_init_script("""(() => {
  window.showDirectoryPicker=async()=> (await navigator.storage.getDirectory()).getDirectoryHandle('Linked Test')
  window.wavForTest=(bpm,mode)=>{
   const rate=22050,size=rate*10,buf=new ArrayBuffer(44+size*2),view=new DataView(buf)
   ;['RIFF',null,'WAVE','fmt ',null,null,null,null,null,'data'].forEach((tag,i)=>{if(tag)for(let k=0;k<4;k++)view.setUint8(i*4+k,tag.charCodeAt(k))})
   view.setUint32(4,36+size*2,true);view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);view.setUint32(40,size*2,true)
   const hit=(t,f,amp)=>t>=0&&t<.075?Math.sin(2*Math.PI*f*t)*Math.exp(-t*48)*amp:0
   for(let i=0;i<size;i++){
    const t=i/rate-.12,steps=t*bpm/60,beat=steps%1*60/bpm,env=(Math.floor(steps)%4===0?1:.75)
    const value=mode==='tone'?Math.sin(i/rate*2*Math.PI*440)*6500:mode==='silence'?0:
      t>=0?Math.round(hit(beat,74,21000*env)+(mode==='syncopated'?hit(beat-60/bpm*.5,1900,2800):0)+Math.sin(i/rate*2*Math.PI*132)*350):0
    view.setInt16(44+2*i,value,true)
   }
   return buf
  }
 })()""")
 page.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'),wait_until='networkidle')
 page.locator('.bd-startup-intro').wait_for(state='hidden')
 target=page.locator('.tempo-drop');assert target.count()==1
 dims=target.evaluate('(n)=>({x:n.getBoundingClientRect().x,w:n.getBoundingClientRect().width,y:n.getBoundingClientRect().y,h:n.getBoundingClientRect().height})')
 print('Transport at 1658×974:',dims)
 assert 740<dims['x']<1250 and dims['y']<150 and dims['h']<45,dims
 bpm=page.get_by_role('spinbutton',name='Tempo BPM')
 initial=bpm.input_value()
 def drop(t,kind,expect):
  page.evaluate("""({tempo,kind})=>{
   const transfer=new DataTransfer()
   transfer.items.add(new File([wavForTest(tempo,kind)],'Finder '+kind+' '+tempo+'.wav',{type:'audio/wav'}))
   const el=document.querySelector('.tempo-drop')
   el.dispatchEvent(new DragEvent('dragover',{dataTransfer:transfer,cancelable:true,bubbles:true}))
   el.dispatchEvent(new DragEvent('drop',{dataTransfer:transfer,cancelable:true,bubbles:true}))
  }""",{'tempo':t,'kind':kind})
  target.get_by_text(re.compile(expect)).first.wait_for()
  return target.inner_text()
 readings={}
 for t,kind in [(76,'plain'),(96,'plain'),(128,'plain'),(143,'syncopated'),(174,'plain'),(196,'plain')]:
  result=drop(t,kind,r'^[0-9.]+ BPM$')
  value=float(re.match(r'([0-9.]+) BPM',result).group(1));readings[t]=value
  assert abs(t-value)<1.2,(t,value,result)
  assert bpm.input_value()==initial
 print('BPM test:',readings)
 drop(0,'tone','No steady beat');drop(0,'silence','No steady beat')
 page.evaluate("""async()=>{
  const root=await (await navigator.storage.getDirectory()).getDirectoryHandle('Linked Test',{create:true})
  const folder=await root.getDirectoryHandle('Tempo', {create:true})
  const f=await folder.getFileHandle('Linked pulse.wav',{create:true}),w=await f.createWritable();await w.write(wavForTest(119,'plain'));await w.close()
 }""")
 page.get_by_role('button',name='Link local folder',exact=True).click()
 page.get_by_role('button',name='Tempo, 1 samples',exact=True).click()
 page.get_by_role('button',name='Preview Linked pulse · Tempo',exact=True).drag_to(target)
 value=target.get_by_text(re.compile(r'^119(\.[0-9]+)? BPM$')).first;value.wait_for()
 assert bpm.input_value()==initial
 picker=target.get_by_role('combobox',name='Choose BPM reading');values=picker.locator('option').all_text_contents()
 assert len(values)==3,values
 alternate=picker.locator('option').nth(1).get_attribute('value')
 picker.select_option(alternate)
 target.get_by_role('button',name=re.compile(r'^Apply.*BPM to project$')).click()
 assert abs(float(bpm.input_value())-float(alternate))<.001
 page.get_by_role('button',name=re.compile(r'^Preview .* · Built-in$')).first.drag_to(target)
 target.get_by_text('No steady beat',exact=True).wait_for()
 assert not errors,errors
 if environ.get('BD_TEMPO_SCREEN'):page.screenshot(path=environ['BD_TEMPO_SCREEN'])
 print('PASS Finder WAV drop, 6 common/legitimate tempo ranges, silence/sustained/one-shot rejection, linked folder and factory native drag, half/double choice, explicit Apply')
