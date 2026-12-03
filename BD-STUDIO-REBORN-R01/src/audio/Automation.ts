export type Point={step:number;value:number}
export type Lane={target:string;parameter:'level'|'pan'|'reverb'|'delay';points:Point[]}
export function valueAt(points:Point[],step:number){const p=[...points].sort((a,b)=>a.step-b.step);if(!p.length)return undefined;if(step<=p[0].step)return p[0].value;for(let i=1;i<p.length;i++)if(step<=p[i].step){const a=p[i-1],b=p[i];return a.value+(b.value-a.value)*(step-a.step)/(b.step-a.step)}return p[p.length-1].value}
