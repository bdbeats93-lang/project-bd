import {sampleName,type LibrarySample} from './LocalSampleLibrary'

export type SampleLeaf={sample:LibrarySample;label:string;category:string}
export type SampleFolder={path:string;label:string;folders:SampleFolder[];files:SampleLeaf[];count:number}

const byName=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'})
const smallCaps:Readonly<Record<string,string>>={ᴀ:'A',ʙ:'B',ᴄ:'C',ᴅ:'D',ᴇ:'E',ꜰ:'F',ɢ:'G',ʜ:'H',ɪ:'I',ᴊ:'J',ᴋ:'K',ʟ:'L',ᴍ:'M',ɴ:'N',ᴏ:'O',ᴘ:'P',ꞯ:'Q',ʀ:'R',ꜱ:'S',ᴛ:'T',ᴜ:'U',ᴠ:'V',ᴡ:'W',ʏ:'Y',ᴢ:'Z'}
export function tidySampleLabel(name:string,folder=false){
 const base=Array.from(name.normalize('NFKC'),letter=>smallCaps[letter]??letter).join('').replace(/[|/]+/g,' ').replace(/[_]+/g,' ').replace(/[─━•★☆✦✧◆◇▶►▸]/g,' ').replace(/\s+/g,' ').trim()
 const clean=(folder?base.replace(/^\s*(?:\d{1,3}[.)]\s*|\d{1,3}\s*[-–—]\s*|\d{1,3}\s+)(?=\S)/,''):base).replace(/^[-–—.\s]+|[-–—.\s]+$/g,'').trim()
 if(!clean)return base||name
 // Preserve proper identifiers, grade labels, tempos, chords and non-Latin names.
 return clean.replace(/\b[A-Z]{4,}\b/g,part=>['MIDI','WAVS'].includes(part)?part:part[0]+part.slice(1).toLowerCase())
}
const fold=(s:string)=>s.normalize('NFKD').replace(/\p{Mark}+/gu,'').toLowerCase()
export function sampleFolderTree(samples:readonly LibrarySample[],query=''):SampleFolder[]{
 type Working=Omit<SampleFolder,'folders'>&{children:Map<string,Working>}
 const root={children:new Map<string,Working>()}
 const terms=fold(query.trim()).split(/\s+/).filter(Boolean)
 for(const sample of samples){
  const sections=sample.path.split('/').filter(Boolean)
  const parents=sections.length>1?sections.slice(0,-1):['']
  const names=parents.map(p=>tidySampleLabel(p,true)||'Ungrouped samples')
  const parentLabel=names.at(-1)??'Samples'
  const category=names.slice(names.length>1?1:0).join(' / ')||parentLabel
  const original=sampleName(sample)
  const body=tidySampleLabel(original.replace(/\.[^.]+$/,''))||original
  const label=/^\d+$/.test(body)?`${parentLabel} ${body}`:body
  const searchable=fold([sample.path,label,...names].join(' '))
  if(!terms.every(q=>searchable.includes(q)))continue
  let working=root,folder:Working|undefined
  for(let i=0;i<parents.length;i++){
   const name=parents[i],path=parents.slice(0,i+1).join('/')
   folder=working.children.get(name)
   if(!folder){folder={path,label:names[i],children:new Map(),files:[],count:0};working.children.set(name,folder)}
   folder.count++;working=folder
  }
  folder?.files.push({sample,category,label})
 }
 const sortFolders=(a:Working,b:Working)=>byName.compare(a.path.split('/').at(-1)??a.label,b.path.split('/').at(-1)??b.label)||a.path.localeCompare(b.path)
 const materialize=(w:Working):SampleFolder=>({
  path:w.path,label:w.label,count:w.count,
  folders:[...w.children.values()].sort(sortFolders).map(materialize),
  files:w.files.sort((a,b)=>byName.compare(a.label,b.label)||a.sample.path.localeCompare(b.sample.path))
 })
 return [...root.children.values()].sort(sortFolders).map(materialize)
}
