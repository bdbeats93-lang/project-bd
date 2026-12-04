import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {Check,Palette,X} from 'lucide-react'
import infernoSkull from './assets/inferno-skull.jpg'
import './studio-themes.css'

const STORAGE_KEY='bd-studio-theme'
const themes=[
 {id:'emerald',name:'Signature Emerald',description:'Original graphite and emerald.'},
 {id:'inferno',name:'INFERNO',description:'Black steel, ember LEDs and a flaming skull.'},
 {id:'midnight',name:'Midnight Blue',description:'Deep navy with icy cyan consoles.'},
 {id:'nebula',name:'Nebula Violet',description:'Smoky plum with ultraviolet highlights.'},
 {id:'aperture',name:'Aperture Gold',description:'Warm charcoal with gold hardware accents.'},
] as const
type Theme=typeof themes[number]['id']
function storedTheme():Theme{
 try{
  const saved=localStorage.getItem(STORAGE_KEY)
  return themes.find(item=>item.id===saved)?.id??'emerald'
 }catch{return 'emerald'}
}
export function useStudioTheme(){
 const [theme,setTheme]=useState<Theme>(storedTheme)
 useEffect(()=>{try{localStorage.setItem(STORAGE_KEY,theme)}catch{/* Theme still works for this session. */}},[theme])
 return [theme,setTheme] as const
}

export function StudioThemes({theme,onChange,onDismiss}:{theme:Theme;onChange:(theme:Theme)=>void;onDismiss:()=>void}){
 const ref=useRef<HTMLDialogElement>(null)
 useLayoutEffect(()=>{
  const dialog=ref.current
  if(!dialog)return
  dialog.showModal()
 },[])
 return <dialog ref={ref} className="studio-theme-dialog" aria-labelledby="studio-theme-title" onKeyDown={e=>e.stopPropagation()} onClose={onDismiss}>
  <header><Palette aria-hidden="true" size={17}/><div><h2 id="studio-theme-title">Workspace theme</h2><p>Change the look without changing your project.</p></div>
   <button type="button" className="studio-theme-close" aria-label="Close workspace theme" onClick={()=>ref.current?.close()}><X size={17}/></button>
  </header>
  <div className="studio-theme-cards">
   {themes.map(({id,name,description})=><button key={id} type="button" data-theme-card={id} aria-pressed={theme===id} className="studio-theme-card" onClick={()=>onChange(id)}>
    <div className="studio-theme-mini" aria-hidden="true">
     {id==='inferno'&&<img src={infernoSkull} alt=""/>}
     <span className="studio-theme-mini-top"/><span className="studio-theme-mini-rail"/><span className="studio-theme-mini-wave"/>
     <span className="studio-theme-mini-faders"><i/><i/><i/><i/></span>
    </div>
    <div className="studio-theme-card-caption"><b>{name}</b><small>{description}</small>{theme===id&&<Check size={16} aria-hidden="true"/>}</div>
   </button>)}
  </div>
  <footer>Saved on this device.</footer>
 </dialog>
}
