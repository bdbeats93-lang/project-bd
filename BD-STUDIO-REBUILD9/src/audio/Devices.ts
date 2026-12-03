export type DeviceSettings={input:string;output:string;channels:number}
export const defaultDevices:DeviceSettings={input:'',output:'',channels:1}
export function captureAudio(s:DeviceSettings){return navigator.mediaDevices.getUserMedia({audio:{...(s.input?{deviceId:{exact:s.input}}:{}),channelCount:{ideal:s.channels},echoCancellation:false,noiseSuppression:false,autoGainControl:false}})}
export type SinkContext=AudioContext & {setSinkId?:(id:string)=>Promise<void>}
