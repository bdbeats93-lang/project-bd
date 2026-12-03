import {useEffect,useRef,useState} from 'react'
import {Network,X} from 'lucide-react'
import type {DrumChannel} from './audio/AudioEngine'
import {canRouteMidi} from './audio/MidiRoutes'
import './project-vault.css'
import './midi-route-map.css'

type Props={
 channels:readonly DrumChannel[]
 patternName:string
 onRoute:(destination:string,source?:string)=>void
 onClose:()=>void
}
const rowHeight=44

export default function MidiRouteMap({channels,patternName,onRoute,onClose}:Props){
 const dialog=useRef<HTMLDialogElement>(null)
 const [focus,setFocus]=useState<string>()
 const channelById=new Map(channels.map((c,i)=>[c.id,{channel:c,index:i}]))
 const routes=channels.flatMap((receiver,target)=>{
  const source=receiver.midiReceiveFrom?channelById.get(receiver.midiReceiveFrom):undefined
  return source?[{source:source.channel,from:source.index,receiver,target}]:[]
 })
 const rowsHeight=Math.max(1,channels.length)*rowHeight
 const sourceCount=new Map<string,number>()
 for(const route of routes)sourceCount.set(route.source.id,(sourceCount.get(route.source.id)||0)+1)
 useEffect(()=>{
  const el=dialog.current;if(!el)return
  const origin=document.activeElement instanceof HTMLElement?document.activeElement:null
  el.showModal()
  return ()=>{
   if(el.open)el.close()
   const target=origin?.isConnected?origin:[...document.querySelectorAll<HTMLButtonElement>('.menu button')].find(btn=>btn.textContent==='TOOLS')
   target?.focus({preventScroll:true})
  }
 },[])
 return <dialog ref={dialog} className="project-vault-dialog midi-route-map" aria-labelledby="midi-route-heading"
  onCancel={e=>{e.preventDefault();onClose()}}>
  <header className="project-vault-header">
   <div><p>BD STUDIO · CHANNEL RACK</p><h2 id="midi-route-heading"><Network size={20}/> MIDI Routing</h2></div>
   <button type="button" className="project-vault-close" aria-label="Close MIDI Routing" onClick={onClose}><X size={18}/></button>
  </header>
  <div className="project-vault-body midi-route-body">
   <div className="midi-route-summary">
    <strong>{patternName}</strong><span role="status">{routes.length} {routes.length===1?'connection':'connections'}</span>
   </div>
   <p className="project-vault-intro">Choose a MIDI source for a receiver. Both sounds play from the same notes, while keeping their own Mixer controls. Changes apply to this pattern.</p>
   <div className="midi-route-scroll">
    <div className="midi-route-grid">
     <header className="midi-route-columns"><span>TRANSMIT</span><span aria-hidden="true">MIDI</span><span>RECEIVE</span></header>
     <div className="midi-route-matrix" style={{'--route-row':rowHeight+'px',height:rowsHeight} as React.CSSProperties}>
      <div className="midi-route-sources" aria-label="MIDI sources">
       {channels.map((channel,i)=><div className="midi-route-row" key={channel.id}>
        <button type="button" aria-pressed={focus===channel.id} onClick={()=>setFocus(focus===channel.id?undefined:channel.id)}
         title={channel.name+(channel.muted?' · muted':'')}>
         <span className="midi-route-index">{String(i+1).padStart(2,'0')}</span>
         <strong>{channel.name}</strong><small>{channel.muted?'MUTED':(sourceCount.get(channel.id)||0)+' OUT'}</small>
        </button>
       </div>)}
      </div>
      <svg className="midi-route-wire" viewBox={`0 0 100 ${rowsHeight}`} preserveAspectRatio="none" aria-hidden="true">
       {routes.map(({source,from,receiver,target})=>{
        const y1=from*rowHeight+rowHeight/2,y2=target*rowHeight+rowHeight/2
        return <g key={receiver.id} className={(focus&&focus!==source.id?'is-dim ':'')+(source.muted||receiver.muted?'is-muted':'')}>
         <path className="midi-route-cable" data-source={source.id} data-receiver={receiver.id} d={`M 2 ${y1} C 52 ${y1}, 48 ${y2}, 98 ${y2}`}/>
         <circle cx="3" cy={y1} r="2.5"/><path className="midi-route-arrow" d={`M 91 ${y2-4} L 98 ${y2} L 91 ${y2+4}`}/>
        </g>
       })}
      </svg>
      <div className="midi-route-destinations" aria-label="MIDI receivers">
       {channels.map((receiver,i)=><div className="midi-route-row" key={receiver.id}>
        <label title={receiver.name+(receiver.muted?' · muted':'')} data-linked={!!channelById.get(receiver.midiReceiveFrom??'')}>
         <span className="midi-route-index">{String(i+1).padStart(2,'0')}</span><strong>{receiver.name}</strong>
         <select aria-label={'MIDI source for '+receiver.name} value={channelById.has(receiver.midiReceiveFrom??'')?receiver.midiReceiveFrom:''}
          onChange={e=>onRoute(receiver.id,e.currentTarget.value||undefined)}>
          <option value="">None</option>
          {channels.map((source,j)=>source.id===receiver.id?null:<option key={source.id} value={source.id}
           disabled={source.id!==receiver.midiReceiveFrom&&!canRouteMidi(channels,source.id,receiver.id)}>
           {j+1}. {source.name}
          </option>)}
         </select>
        </label>
       </div>)}
      </div>
     </div>
    </div>
   </div>
   <p className="midi-route-hint">Select a source on the left to highlight its cables. Select None on the right to remove a connection. Feedback loops are blocked.</p>
  </div>
 </dialog>
}
