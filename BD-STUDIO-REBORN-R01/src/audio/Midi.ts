import {isMidiPitch} from './PianoPitch'
import type {Note} from '../PianoRoll'
const stepTicks=120;
function vlq(n:number){const a=[n&127];while((n>>=7)>0)a.unshift((n&127)|128);return a}
export function encodeMidi(notes:Note[],bpm:number){
 const tempo=Math.round(60000000/bpm),onsets=new Map<string,{pitch:number;start:number;end:number;velocity:number}>();
 for(const note of notes){
  if(note.muted||note.glide==='slide'||!isMidiPitch(note.pitch)||!Number.isFinite(note.step)||note.step<0||
     !Number.isFinite(note.length)||note.length<=0||!Number.isFinite(note.velocity)||note.velocity<=0)continue;
  const start=Math.round(note.step*stepTicks),end=Math.max(start+1,Math.round((note.step+note.length)*stepTicks));
  const key=note.pitch+':'+start,prior=onsets.get(key),velocity=Math.min(127,Math.max(1,Math.round(note.velocity*127/100)));
  onsets.set(key,{pitch:note.pitch,start,end:Math.max(end,prior?.end??0),velocity:Math.max(velocity,prior?.velocity??0)});
 }
 const retrigger=new Map<number,number>();
 const events=[...onsets.values()].sort((a,b)=>b.start-a.start).flatMap(n=>{
  const end=Math.min(n.end,retrigger.get(n.pitch)??n.end);
  retrigger.set(n.pitch,n.start);
  return [{t:n.start,b:[144,n.pitch,n.velocity]},{t:end,b:[128,n.pitch,0]}];
 }).sort((a,b)=>a.t-b.t||a.b[0]-b.b[0]);
 const track=[0,255,81,3,(tempo>>16)&255,(tempo>>8)&255,tempo&255];let last=0;
 for(const e of events){track.push(...vlq(e.t-last),...e.b);last=e.t}
 track.push(0,255,47,0);const n=track.length;
 return new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255,...track]);
}
export function decodeMidi(bytes:Uint8Array){const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let p=0;const tag=()=>String.fromCharCode(...bytes.slice(p,p+=4));const u32=()=>{const n=v.getUint32(p);p+=4;return n};const u16=()=>{const n=v.getUint16(p);p+=2;return n};if(tag()!=='MThd')throw Error('Invalid MIDI');const h=u32(),format=u16(),tracks=u16(),division=u16();if(h<6||format>1||!division||division&32768)throw Error('Unsupported MIDI timing');p=8+h;const notes:Note[]=[];let bpm:number|undefined;let omitted=0;for(let k=0;k<tracks;k++){if(tag()!=='MTrk')throw Error('Invalid track');const size=u32(),end=p+size;if(end>bytes.length)throw Error('Truncated MIDI');let tick=0,status=0;const active=new Map<string,{t:number;vel:number}>();const read=()=>{if(p>=end)throw Error('Truncated event');return bytes[p++]};const varint=()=>{let n=0;for(let i=0;i<4;i++){const b=read();n=n*128+(b&127);if(!(b&128))return n}throw Error('Invalid delta')};while(p<end){tick+=varint();let s=read();if(s<128){p--;s=status}else if(s<240)status=s;if(s===255){const type=read(),len=varint();if(p+len>end)throw Error('Invalid meta');if(type===81&&len===3&&bpm===undefined){const t=bytes[p]*65536+bytes[p+1]*256+bytes[p+2];if(t)bpm=Math.round(60000000/t)}p+=len;continue}if(s===240||s===247){const len=varint();p+=len;if(p>end)throw Error('Invalid sysex');continue}if(s<128||s>=240)throw Error('Unsupported event');const a=read(),kind=s&240,b=kind===192||kind===208?0:read(),key=(s&15)+':'+a;if(kind===144&&b){active.set(key,{t:tick,vel:b})}else if(kind===128||kind===144){const start=active.get(key);active.delete(key);if(!start)continue;const step=Math.round(start.t*4/division);if(step>=16||!isMidiPitch(a)||(s&15)===9){omitted++;continue}notes.push({pitch:a,step,length:Math.min(16-step,Math.max(1,Math.round((tick-start.t)*4/division))),velocity:Math.max(1,Math.round(start.vel*100/127))})}}}return {notes,bpm,omitted}}
