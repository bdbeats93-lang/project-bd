"""Chromium E2E: one audition voice across linked, imported and factory sources."""
from playwright.sync_api import sync_playwright
import re, struct, wave
from io import BytesIO
from os import environ
wave_bytes=BytesIO()
with wave.open(wave_bytes,'wb') as f:
 f.setnchannels(1); f.setsampwidth(2); f.setframerate(48000);f.writeframes(struct.pack('<h',4000)*(48000*7))
wav={'name':'bd-audition-imported.wav','mimeType':'audio/wav','buffer':wave_bytes.getvalue()}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=environ.get('BD_CHROMIUM'), args=['--no-sandbox','--no-zygote','--single-process','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required'])
 page=b.new_page(viewport={'width':1500,'height':920},accept_downloads=True)
 page.set_default_timeout(12000);errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
 page.add_init_script("""(() => {
  const handles=FileSystemFileHandle.prototype,read=handles.getFile
  window.auditionLog=[];window.slowReadStarted=false
  handles.getFile=function(...args){
   const f=read.apply(this,args);if(this.name!=='Slow.wav')return f
   window.slowReadStarted=true
   return new Promise((resolve,reject)=>{window.releaseSlow=(fail=false)=>{if(fail)reject(Error('mock obsolete failure'));else f.then(resolve,reject)}})
  }
  window.showDirectoryPicker=async()=> (await navigator.storage.getDirectory()).getDirectoryHandle('Linked Test')
  const sources=AudioBufferSourceNode.prototype,start=sources.start,stop=sources.stop
  sources.start=function(...args){window.auditionLog.push(['start',this.buffer?.duration]);return start.apply(this,args)}
  sources.stop=function(...args){window.auditionLog.push(['stop',this.buffer?.duration]);return stop.apply(this,args)}
 })()""")
 page.goto(environ.get('BD_TEST_URL','http://127.0.0.1:5173/'),wait_until='networkidle')
 page.locator('.bd-startup-intro').wait_for(state='hidden')
 page.evaluate("""async()=>{
  const root=await (await navigator.storage.getDirectory()).getDirectoryHandle('Linked Test',{create:true})
  const first=await root.getDirectoryHandle('Samples',{create:true})
  function data(size){
   const buf=new ArrayBuffer(44+size*2),view=new DataView(buf)
   ;['RIFF',null,'WAVE','fmt ',null,null,null,null,null,'data'].forEach((tag,i)=>{if(tag)for(let k=0;k<4;k++)view.setUint8(i*4+k,tag.charCodeAt(k))})
   view.setUint32(4,36+size*2,true);view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,48000,true);view.setUint32(28,96000,true);view.setUint16(32,2,true);view.setUint16(34,16,true);view.setUint32(40,size*2,true)
   for(let i=0;i<size;i++)view.setInt16(44+2*i,Math.round(14000*Math.sin(i/48000*Math.PI*880)),true)
   return buf
  }
  for(const [name,size] of [['Fast.wav',48000*4],['Slow.wav',48000*5]]){
   const f=await first.getFileHandle(name,{create:true}),w=await f.createWritable();await w.write(data(size));await w.close()
  }
 }""")
 page.get_by_role('button',name='Link local folder',exact=True).click()
 page.get_by_role('button',name='Samples, 2 samples',exact=True).click()
 page.get_by_role('button',name='Preview Fast · Samples').click()
 page.wait_for_function("auditionLog.some(([e,d])=>e==='start'&&Math.abs(d-4)<.001)")
 page.get_by_role('button',name='Preview Slow · Samples').click()
 page.wait_for_function("slowReadStarted && auditionLog.some(([e,d])=>e==='stop'&&Math.abs(d-4)<.001)")
 assert not page.evaluate("auditionLog.some(([e,d])=>e==='start'&&Math.abs(d-5)<.001)")
 page.locator('input[accept="audio/*"][multiple]:not([webkitdirectory])').first.set_input_files(wav)
 page.get_by_role('button',name='Preview bd-audition-imported.wav',exact=True).click()
 page.wait_for_function("auditionLog.some(([e,d])=>e==='start'&&Math.abs(d-7)<.001)")
 page.evaluate('releaseSlow()');page.wait_for_timeout(350)
 assert not page.evaluate("auditionLog.some(([e,d])=>e==='start'&&Math.abs(d-5)<.001)"),page.evaluate('auditionLog')
 assert page.get_by_role('button',name='Stop bd-audition-imported.wav',exact=True).count()==1
 # Switching back to a slow private sample stops the imported one instantly, while the
 # factory button stops the pending private read from ever starting.
 page.get_by_role('button',name='Preview Slow · Samples').click()
 page.wait_for_function("auditionLog.some(([e,d])=>e==='stop'&&Math.abs(d-7)<.001)")
 factory=page.get_by_role('button',name=re.compile(r'^Preview .* · Built-in$')).first
 factory.click()
 page.evaluate('releaseSlow(true)');page.wait_for_timeout(300)
 assert not page.get_by_text('Sample unavailable. Reconnect its folder if access changed.',exact=True).is_visible()
 assert not page.evaluate("auditionLog.some(([e,d])=>e==='start'&&Math.abs(d-5)<.001)")
 # Studio Vault uses the same engine path (previously a separate HTML media element).
 page.get_by_role('button',name='Preview Mercury Rain',exact=True).click()
 page.wait_for_function("auditionLog.some(([e,d])=>e==='start'&&d>13&&d<14)")
 page.get_by_role('button',name='Stop Mercury Rain',exact=True).click()
 page.wait_for_function("auditionLog.some(([e,d])=>e==='stop'&&d>13&&d<14)")
 # Transport remains engaged across sample preview and stopping that audition.
 transport=page.locator('button.transport-btn:not(.stop-btn)').first
 transport.click();page.wait_for_function("document.querySelector('.transport-btn:not(.stop-btn)')?.getAttribute('aria-pressed')==='true'")
 page.get_by_role('button',name='Preview Fast · Samples').click();page.wait_for_function("auditionLog.filter(([e,d])=>e==='start'&&Math.abs(d-4)<.001).length===2")
 page.get_by_role('button',name='Stop Fast · Samples').click()
 assert transport.get_attribute('aria-pressed')=='true'
 # The main Stop also cancels auditions while the transport is idle and not
 # merely when a sample is already audible.
 stop=page.locator('.transport').get_by_role('button',name='Stop',exact=True)
 stop.click()
 assert transport.get_attribute('aria-pressed')=='false'
 page.get_by_role('button',name='Preview Fast · Samples').click()
 page.wait_for_function("auditionLog.filter(([e,d])=>e==='start'&&Math.abs(d-4)<.001).length===3")
 stop.click()
 page.wait_for_function("auditionLog.filter(([e,d])=>e==='stop'&&Math.abs(d-4)<.001).length===3")
 assert page.get_by_role('button',name='Preview Fast · Samples').is_visible()
 page.evaluate('slowReadStarted=false')
 page.get_by_role('button',name='Preview Slow · Samples').click()
 page.wait_for_function('slowReadStarted')
 stop.press('Enter')
 page.evaluate('releaseSlow()')
 page.wait_for_timeout(250)
 assert not page.evaluate("auditionLog.some(([e,d])=>e==='start'&&Math.abs(d-5)<.001)")
 assert page.get_by_role('button',name='Preview Slow · Samples').is_visible()
 # Stop leaves the session ready to audition another sample.
 page.get_by_role('button',name='Preview Fast · Samples').click()
 page.wait_for_function("auditionLog.filter(([e,d])=>e==='start'&&Math.abs(d-4)<.001).length===4")
 stop.click()
 assert not errors,errors
 print('PASS actual Chromium AudioBufferSourceNode start/stop: linked, imported and factory share one voice; slow read stops old immediately; out-of-order success/failure ignored; Vault and same-sample toggle; PAT unaffected by audition; transport Stop cancels active and pending previews.')
