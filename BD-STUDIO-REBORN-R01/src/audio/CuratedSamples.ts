export type CuratedSample = Readonly<{
 id:string;name:string;category:string;file:string;rootNote:string|null;seconds:number;bytes:number;sha256:string;source:string
}>;
export const curatedSoundBank = {
 name: 'Octal One-Shots',
 author: 'Octal Music',
 license: 'CC0-1.0',
 source: 'https://github.com/octalmusic/octal-samples/tree/22d222ce36e290ba3792c776811aa9c69dcc8776',
 provenance: 'https://github.com/octalmusic/octal-samples/blob/22d222ce36e290ba3792c776811aa9c69dcc8776/LICENSES.md',
} as const;
const bankPath='sound-library/octalmusic-house-core/';
export const curatedLicenseUrl=()=>`${import.meta.env.BASE_URL}${bankPath}LICENSE-CC0-1.0.txt`;
export const curatedCreditsUrl=()=>`${import.meta.env.BASE_URL}${bankPath}CREDITS.md`;
export const curatedSamples:readonly CuratedSample[] = [
  {
    "id": "octal-deep-kick",
    "name": "Deep Kick",
    "category": "Kick",
    "file": "octal-deep-kick.wav",
    "rootNote": "C2",
    "seconds": 0.5,
    "bytes": 44144,
    "sha256": "995f185e53cc8c78089b3e078e573b929df5b09a263c3fb5d18755f2e15e8970",
    "source": "https://github.com/octalmusic/octal-samples/blob/22d222ce36e290ba3792c776811aa9c69dcc8776/samples/kicks/deep-01.wav"
  },
  {
    "id": "octal-sub-kick",
    "name": "Sub Kick",
    "category": "Kick",
    "file": "octal-sub-kick.wav",
    "rootNote": "F1",
    "seconds": 0.62,
    "bytes": 54728,
    "sha256": "249a7415281d23180edfac57c6d9bd758cb8b1b5d1fd0328911b9c3fdfda2091",
    "source": "https://github.com/octalmusic/octal-samples/blob/22d222ce36e290ba3792c776811aa9c69dcc8776/samples/kicks/sub-01.wav"
  },
  {
    "id": "octal-snap-snare",
    "name": "Snap Snare",
    "category": "Snare",
    "file": "octal-snap-snare.wav",
    "rootNote": null,
    "seconds": 0.28,
    "bytes": 24740,
    "sha256": "c94d564db184b1bea0e3ea3a6d544fe8fa1d934495f08e2a7b7fd51c2bcba960",
    "source": "https://github.com/octalmusic/octal-samples/blob/22d222ce36e290ba3792c776811aa9c69dcc8776/samples/snares/snap-01.wav"
  },
  {
    "id": "octal-classic-clap",
    "name": "Classic Clap",
    "category": "Clap",
    "file": "octal-classic-clap.wav",
    "rootNote": null,
    "seconds": 0.26,
    "bytes": 22976,
    "sha256": "7d925a0ffb269f404d2c8da1fab1291616faea5cfab6c6751ac61b3311fcd541",
    "source": "https://github.com/octalmusic/octal-samples/blob/22d222ce36e290ba3792c776811aa9c69dcc8776/samples/claps/classic-01.wav"
  },
  {
    "id": "octal-closed-hat",
    "name": "Closed Hi-Hat",
    "category": "Hi-Hat",
    "file": "octal-closed-hat.wav",
    "rootNote": null,
    "seconds": 0.1,
    "bytes": 8864,
    "sha256": "eceb021f51c8461f1bb1e5e3ce65492601470e4b495fdc9e54cd1b3be426c404",
    "source": "https://github.com/octalmusic/octal-samples/blob/22d222ce36e290ba3792c776811aa9c69dcc8776/samples/hats/closed-01.wav"
  },
  {
    "id": "octal-open-hat",
    "name": "Open Hi-Hat",
    "category": "Hi-Hat",
    "file": "octal-open-hat.wav",
    "rootNote": null,
    "seconds": 0.38,
    "bytes": 33560,
    "sha256": "d8e3babf28bcb75f9c2785fcfc9ad3928c9dca55d6a026b66ae8f856cecd240f",
    "source": "https://github.com/octalmusic/octal-samples/blob/22d222ce36e290ba3792c776811aa9c69dcc8776/samples/hats/open-01.wav"
  },
  {
    "id": "octal-shaker",
    "name": "Shaker",
    "category": "Percussion",
    "file": "octal-shaker.wav",
    "rootNote": null,
    "seconds": 0.16,
    "bytes": 14156,
    "sha256": "787009ee8360066f6b04a191a78f5fa95de7a2c569d331eacc540c8bda810ce9",
    "source": "https://github.com/octalmusic/octal-samples/blob/22d222ce36e290ba3792c776811aa9c69dcc8776/samples/percs/shaker-01.wav"
  },
  {
    "id": "octal-tom",
    "name": "Tom",
    "category": "Percussion",
    "file": "octal-tom.wav",
    "rootNote": null,
    "seconds": 0.349977,
    "bytes": 30912,
    "sha256": "5c1d5c933008d648e22d634a2596065dd05ff6c83ce4590da36bd15c98d4b7b3",
    "source": "https://github.com/octalmusic/octal-samples/blob/22d222ce36e290ba3792c776811aa9c69dcc8776/samples/percs/tom-01.wav"
  },
  {
    "id": "octal-riser",
    "name": "Noise Riser",
    "category": "FX",
    "file": "octal-riser.wav",
    "rootNote": null,
    "seconds": 3.0,
    "bytes": 264644,
    "sha256": "f6b258c01e32be91837e28407e385129a0444dfd18272eaf632f5d7dcea35129",
    "source": "https://github.com/octalmusic/octal-samples/blob/22d222ce36e290ba3792c776811aa9c69dcc8776/samples/fx/riser-01.wav"
  }
];
const cache=new Map<string,Promise<File>>();
export function loadCuratedSample(id:string):Promise<File>{
 const existing=cache.get(id);if(existing)return existing;
 const sample=curatedSamples.find(candidate=>candidate.id===id);
 if(!sample)return Promise.reject(new Error('Unknown Octal one-shot.'));
 const download=(async()=>{
   const response=await fetch(`${import.meta.env.BASE_URL}${bankPath}${sample.file}`,{credentials:'same-origin'});
   if(!response.ok)throw new Error('Sample could not be loaded.');
   const bytes=await response.arrayBuffer(),header=new DataView(bytes);
   if(bytes.byteLength!==sample.bytes||header.getUint32(0)!==0x52494646||header.getUint32(8)!==0x57415645)throw new Error('Sample is not the expected WAV.');
   if(globalThis.crypto?.subtle){
     const digest=await crypto.subtle.digest('SHA-256',bytes);
     const hash=Array.from(new Uint8Array(digest),byte=>byte.toString(16).padStart(2,'0')).join('');
     if(hash!==sample.sha256)throw new Error('Sample checksum does not match.');
   }
   return new File([bytes],`${sample.name}.wav`,{type:'audio/wav'});
 })().catch(error=>{cache.delete(id);throw error});
 cache.set(id,download);
 return download;
}
