export type Point={step:number;value:number}
export type AutomationAddress={target:string;parameter:string;label?:string;min?:number;max?:number;step?:number}
export type Lane=AutomationAddress&{points:Point[]}
export const slotParameter=(slot:number,kind:string,key:string)=>`slot:${slot}:${kind}:${key}`
export const slotAddress=(target:string,slot:number,kind:string,key:string,label:string,min:number,max:number,step=1):AutomationAddress=>({target,parameter:slotParameter(slot,kind,key),label,min,max,step})
export const ctl=(target:string,parameter:string,label:string,min=0,max=100,step=1):AutomationAddress=>({target,parameter,label,min,max,step})
export function valueAt(points:Point[],step:number){
 const p=points.filter(v=>Number.isFinite(v.step)&&Number.isFinite(v.value)).sort((a,b)=>a.step-b.step)
 if(!p.length)return undefined
 if(step<=p[0].step)return p[0].value
 for(let i=1;i<p.length;i++)if(step<=p[i].step){const a=p[i-1],b=p[i];return a.value+(b.value-a.value)*(step-a.step)/(b.step-a.step)}
 return p[p.length-1].value
}
