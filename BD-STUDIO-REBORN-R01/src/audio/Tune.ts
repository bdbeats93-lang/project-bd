// Offline monophonic pitch correction using autocorrelation and overlapping grains.
export function tuneVoice(input:AudioBuffer,key:number,minor:boolean,strength:number):AudioBuffer {
 const rate=input.sampleRate,n=input.length,win=Math.round(rate*.045),hop=Math.round(rate*.012),grain=Math.round(rate*.025),mono=input.getChannelData(0),out=new AudioBuffer({length:n,sampleRate:rate,numberOfChannels:input.numberOfChannels});
 const weights=new Float32Array(n),scale=minor?[0,2,3,5,7,8,10]:[0,2,4,5,7,9,11];let ratio=1;
 for(let center=0;center<n;center+=hop){let best=0,lagBest=0;const start=Math.max(0,center-Math.floor(win/2)),end=Math.min(n,start+win);let energy=0;for(let i=start;i<end;i+=4)energy+=mono[i]**2;
 if(energy>.015){for(let lag=Math.floor(rate/650);lag<=rate/75;lag+=2){let xy=0,xx=0,yy=0;for(let i=start;i<end-lag;i+=4){const a=mono[i],b=mono[i+lag];xy+=a*b;xx+=a*a;yy+=b*b}const score=xy/Math.sqrt(xx*yy+1e-12);if(score>best+.035){best=score;lagBest=lag}}}
 let target=1;if(best>.72&&lagBest){const midi=69+12*Math.log2(rate/lagBest/440);let note=Math.round(midi),dist=Infinity;for(let k=Math.floor(midi)-3;k<=Math.ceil(midi)+3;k++)if(scale.includes(((k-key)%12+12)%12)&&Math.abs(k-midi)<dist){note=k;dist=Math.abs(k-midi)}target=2**((note-midi)*strength/12)}ratio=.35*ratio+.65*target;
 for(let j=-grain;j<=grain;j++){const dest=center+j;if(dest<0||dest>=n)continue;const w=.5+.5*Math.cos(Math.PI*j/grain),p=Math.max(0,Math.min(n-1,center+j*ratio)),a=Math.floor(p),b=Math.min(n-1,a+1);weights[dest]+=w;for(let c=0;c<input.numberOfChannels;c++){const x=input.getChannelData(c);out.getChannelData(c)[dest]+=w*(x[a]+(x[b]-x[a])*(p-a))}}}
 for(let c=0;c<out.numberOfChannels;c++){const x=out.getChannelData(c);for(let i=0;i<n;i++)x[i]/=Math.max(weights[i],1e-6)}return out;
}
