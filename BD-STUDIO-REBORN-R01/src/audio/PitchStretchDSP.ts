/**
 * Restitch overlapping PCM grains without resampling the grains themselves.
 * Candidate alignment is shared across channels to keep stereo phase intact.
 */
export function stretchKeepingPitch(input:Float32Array[],sampleRate:number,outputLength:number,rate:number){
 const length=input[0]?.length??0
 const output=input.map(()=>new Float32Array(outputLength))
 if(!length||!outputLength)return output
 const hop=Math.max(16,Math.min(Math.round(sampleRate*.018),Math.floor(length/2)))
 const window=hop*2, radius=Math.max(2,Math.round(sampleRate*.012))
 const lastStart=Math.max(0,length-window)
 // A single dominant reference channel also works when L/R cancel in mono.
 let anchor=0,energy=-1
 input.forEach((pcm,c)=>{let sum=0;for(let i=0;i<pcm.length;i+=Math.max(1,Math.floor(pcm.length/512)))sum+=pcm[i]**2;if(sum>energy){energy=sum;anchor=c}})
 const fade=Float32Array.from({length:hop},(_,i)=>(1-Math.cos(Math.PI*i/hop))*.5)
 const source=input[anchor],guide=output[anchor]
 for(let dst=0;dst<outputLength;dst+=hop){
  let start=0
  if(dst){
   const expected=Math.max(0,Math.min(lastStart,Math.round(dst*rate)))
   const overlap=Math.min(hop,outputLength-dst)
   let guideEnergy=0
   for(let i=0;i<overlap;i+=5)guideEnergy+=guide[dst+i]**2
   start=expected
   if(guideEnergy>1e-8){
    const from=Math.max(0,expected-radius),to=Math.min(lastStart,expected+radius)
    let best=-Infinity
    const test=(pos:number)=>{
     let xy=0,yy=0
     for(let i=0;i<overlap;i+=5){const x=source[pos+i]??0;xy+=guide[dst+i]*x;yy+=x*x}
     const quality=yy>1e-9?xy/Math.sqrt(guideEnergy*yy)-.018*Math.abs(pos-expected)/radius:-2
     if(quality>best){best=quality;start=pos}
    }
    test(expected)
    if(from<to){
     const stride=Math.max(1,Math.round(sampleRate/12000))
     for(let pos=from;pos<=to;pos+=stride)test(pos)
     const coarse=start
     for(let p=Math.max(from,coarse-stride);p<=Math.min(to,coarse+stride);p++)test(p)
    }
   }
  }
  for(let c=0;c<input.length;c++){
   const src=input[c],out=output[c]
   for(let i=0,max=Math.min(window,outputLength-dst);i<max;i++){
    const dry=src[start+i]??0
    out[dst+i]=dst>0&&i<hop?out[dst+i]*(1-fade[i])+dry*fade[i]:dry
   }
  }
 }
 return output
}
