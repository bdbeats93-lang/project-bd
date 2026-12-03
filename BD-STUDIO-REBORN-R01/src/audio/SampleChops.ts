/** Equal divisions of a decoded sample, with very short click-prevention fades. */
export function equalSampleChops(source:AudioBuffer,count:4|8|16){
 if(source.duration>90||source.length*source.numberOfChannels*4>32*1024*1024)throw Error('Choose a sample under 90 seconds and 32 MiB decoded.')
 if(source.length/count<source.sampleRate*.012)throw Error('This sample is too short for that many chops.')
 return Array.from({length:count},(_,i)=>{
  const start=Math.floor(i*source.length/count),end=Math.floor((i+1)*source.length/count)
  const buffer=new AudioBuffer({length:end-start,numberOfChannels:source.numberOfChannels,sampleRate:source.sampleRate})
  const fade=Math.min(Math.round(source.sampleRate*.002),Math.floor(buffer.length/4))
  for(let ch=0;ch<source.numberOfChannels;ch++){
   buffer.copyToChannel(source.getChannelData(ch).subarray(start,end),ch)
   const output=buffer.getChannelData(ch)
   for(let j=0;j<fade;j++){
    const gain=j/fade
    output[j]*=gain;output[output.length-1-j]*=gain
   }
  }
  return buffer
 })
}
