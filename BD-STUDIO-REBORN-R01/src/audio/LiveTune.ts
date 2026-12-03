// Experimental monophonic streaming pitch correction; dual overlapping delay taps.
export type TuneSettings={key:number;minor:boolean;amount:number;speed:number};
export function createLiveTune(ctx:BaseAudioContext){
 const node=ctx.createScriptProcessor(2048,2,2),size=16384,ring=[new Float32Array(size),new Float32Array(size)];let write=0,phase=0,ratio=1;let settings:TuneSettings={key:0,minor:false,amount:50,speed:70};
 node.onaudioprocess=e=>{const x=e.inputBuffer.getChannelData(0),rate=ctx.sampleRate;let best=.72,lagBest=0;for(let lag=Math.floor(rate/650);lag<Math.min(x.length/2,rate/75);lag+=2){let xy=0,xx=0,yy=0;for(let i=0;i<x.length-lag;i+=4){const a=x[i],b=x[i+lag];xy+=a*b;xx+=a*a;yy+=b*b}const score=xy/Math.sqrt(xx*yy+1e-12);if(xx>.01&&score>best+.025){best=score;lagBest=lag}}
 let target=1;if(lagBest){const midi=69+12*Math.log2(rate/lagBest/440),scale=settings.minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11];let note=Math.round(midi),dist=Infinity;for(let k=Math.floor(midi)-3;k<=Math.ceil(midi)+3;k++)if(scale.includes(((k-settings.key)%12+12)%12)&&Math.abs(k-midi)<dist){note=k;dist=Math.abs(k-midi)}target=2**((note-midi)*settings.amount/1200)}
 const span=Math.round(rate*.035),alpha=.0002+settings.speed*.00004;const read=(a:Float32Array,d:number)=>{const p=(write-d+size)%size,j=Math.floor(p);return a[j]+(a[(j+1)%size]-a[j])*(p-j)};
 for(let i=0;i<x.length;i++){ratio+=(target-ratio)*alpha;phase=(phase+(1-ratio)/span+1)%1;const p2=(phase+.5)%1,w=.5-.5*Math.cos(2*Math.PI*phase);for(let c=0;c<2;c++){const a=ring[c],v=e.inputBuffer.getChannelData(Math.min(c,e.inputBuffer.numberOfChannels-1))[i];a[write]=v;e.outputBuffer.getChannelData(c)[i]=settings.amount===0?v:read(a,2+phase*span)*w+read(a,2+p2*span)*(1-w)}write=(write+1)%size}
 };return {node,update:(s:TuneSettings)=>{settings=s}};
}
