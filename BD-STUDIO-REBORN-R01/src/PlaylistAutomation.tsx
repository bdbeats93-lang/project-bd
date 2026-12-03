import type {Lane, Point} from './audio/Automation'
export function PlaylistAutomation({lanes,onChange,zoom,gridWidth,step}:{lanes:Lane[];onChange:(l:Lane[])=>void;zoom:number;gridWidth:string;step:number}){
 if(!lanes.length)return null
 const width=zoom*16
 return <section className="playlist-automation" aria-label="Playlist automation" style={{width:gridWidth}}>
  {lanes.map((lane,index)=>{
   const min=lane.min??(lane.parameter==='pan'?-100:0),max=lane.max??(lane.parameter==='level'?120:100),increment=lane.step??1
   const label=lane.label??`${lane.target} · ${lane.parameter}`, y=(n:number)=>Math.max(3,Math.min(43,43-(n-min)/(max-min||1)*40))
   const points=[...lane.points].sort((a,b)=>a.step-b.step)
   const update=(points:Point[])=>onChange(lanes.map((l,i)=>i===index?{...l,points}:l))
   return <div key={lane.target+':'+lane.parameter} className="pauto-row"><div className="pauto-label"><b title={label}>{label}</b><button title="Remove automation lane" aria-label={`Remove automation ${label}`} onClick={()=>onChange(lanes.filter((_,i)=>i!==index))}>×</button></div>
    <svg role="img" aria-label={`Automation curve ${label}`} viewBox={`0 0 ${width} 46`} preserveAspectRatio="none" style={{width:'calc(100% - 125px)'}} onPointerDown={e=>{if(e.button!==0)return;const r=e.currentTarget.getBoundingClientRect();const at=Math.max(0,Math.min(255,Math.round((e.clientX-r.left)/r.width*255)));const raw=min+((43-(e.clientY-r.top)/r.height*46)/40)*(max-min);const value=Math.max(min,Math.min(max,Number((min+Math.round((raw-min)/increment)*increment).toFixed(6))));update([...points.filter(p=>p.step!==at),{step:at,value}].sort((a,b)=>a.step-b.step))}}>
     {Array.from({length:16},(_,i)=><line key={i} x1={i*zoom} x2={i*zoom} y2={46}/>)}
     {step>=0&&<line className="pauto-playhead" x1={step/255*width} x2={step/255*width} y2={46}/>}
     <polyline points={points.map(p=>`${p.step/255*width},${y(p.value)}`).join(' ')}/>
     {points.map(p=><circle key={p.step} cx={p.step/255*width} cy={y(p.value)} r={4} onContextMenu={e=>{e.preventDefault();update(points.filter(x=>x.step!==p.step))}}/>)}
    </svg>
   </div>
  })}
 </section>
}
