"""Use Playwright with BD_TEST_CHROME and a running production preview (BD_TEST_URL)."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('BD_TEST_CHROME'),headless=True,args=['--no-sandbox','--autoplay-policy=no-user-gesture-required'])
 p=b.new_page(viewport={"width":1500,"height":920})
 p.on('pageerror',lambda e: print('JS error:',e))
 p.add_init_script('''(() => {
 let calls=window.vstTest={choose:[],start:[],midi:[],renders:0,opened:[]};
 const list=[{id:'ob-find',name:'OB-Xf',scope:'System'},{id:'ds-find',name:'DecentSampler',scope:'System'}]
 window.bdVst={scanInstalled:async()=>list,
 choose:async(_,id)=>{calls.choose.push(id);let pick=list.find(x=>x.id===id)||list[1];return {id:pick.id,name:pick.name}},
 projectState:async id=>({version:1,pluginFile:list.find(x=>x.id===id).name+'.vst3',presetName:'',presetBase64:''}),
 startLive:async id=>{calls.start.push(id);return {ok:true}},
 stopLive:async()=>{},
 liveBlock:async(id,events)=>{calls.midi.push(...events.map(e=>({id,n:e[1],type:e[0]})));return {audio:new Uint8Array(8192)}},
 openEditor:async id=>{calls.opened.push(id);return {ok:true}},
 editorState:async()=>({open:false,visible:false,retained:false,presetName:''}),
 renderInstrument:async()=>{calls.renders++;return {error:'unexpected conversion'}},render:async()=>({error:'not expected'})
 };
 })()''')
 p.goto(os.environ.get('BD_TEST_URL','http://127.0.0.1:48771'))
 p.get_by_role('button',name='Plugins',exact=True).click(timeout=15000)
 p.get_by_role('button',name='VST Lite',exact=True).click()
 p.get_by_role('button',name='Scan installed VST3',exact=True).click()
 p.get_by_role('button',name='Open OB-Xf VST3',exact=True).click()
 modal=p.get_by_role('dialog',name='External instruments')
 modal.get_by_text('OB-Xf',exact=True).first.wait_for()
 p.wait_for_function("window.vstTest.start.includes('ob-find')")
 assert modal.get_by_role('button',name='Sample to Rack').count()==0
 assert modal.get_by_role('button',name='Render to Playlist').count()==0
 modal.get_by_role('button',name='Close External instruments').click()
 p.get_by_role('combobox',name='Piano Roll sound').wait_for()
 assert p.get_by_role('combobox',name='Piano Roll sound').locator('option:checked').inner_text()=='OB-Xf'
 p.get_by_role('button',name='Preview C5',exact=True).click()
 p.wait_for_function("window.vstTest.midi.some(m=>m.id==='ob-find'&&m.n===72&&m.type===144)")
 p.wait_for_function("window.vstTest.midi.some(m=>m.id==='ob-find'&&m.n===72&&m.type===128)")
 p.get_by_role('button',name='Manage VST3 instrument').click()
 modal.get_by_role('button',name='Change VST3 instrument').click()
 p.wait_for_function("window.vstTest.start.includes('ds-find')")
 modal.get_by_role('button',name='Close External instruments').click()
 assert p.get_by_role('combobox',name='Piano Roll sound').locator('option:checked').inner_text()=='DecentSampler'
 assert p.get_by_role('combobox',name='Piano Roll sound').locator('option',has_text='OB-Xf').count()==0
 assert p.evaluate('window.vstTest.renders')==0
 print("PASS: Browser trust -> native rack -> piano C5 on/off -> replace VST3 in the same channel; no WAV path called.")
 b.close()
