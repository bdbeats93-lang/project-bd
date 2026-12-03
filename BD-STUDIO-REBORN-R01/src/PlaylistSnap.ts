/** Positions are measured in quarter-note beats, with zero at the head of the song. */
export const snapGroups=[
 {name:'Grid controls',modes:[['main','Main (zoom grid)'],['line','Line (nearest)'],['cell','Cell (previous line)'],['off','None']]},
 {name:'Step divisions',modes:[['step-6','1/6 step'],['step-4','1/4 step'],['step-3','1/3 step'],['step-2','1/2 step'],['step','Step']]},
 {name:'Beat divisions',modes:[['beat-6','1/6 beat'],['beat-4','1/4 beat'],['beat-3','1/3 beat'],['beat-2','1/2 beat'],['beat','Beat'],['bar','Bar']]},
 {name:'Arrangement',modes:[['events','Events (clip edges)'],['markers','Markers (range edges)']]},
] as const;
export type PlaylistSnap=typeof snapGroups[number]['modes'][number][0];
const spacing:Partial<Record<PlaylistSnap,number>>={'step-6':1/24,'step-4':1/16,'step-3':1/12,'step-2':1/8,step:1/4,'beat-6':1/6,'beat-4':1/4,'beat-3':1/3,'beat-2':1/2,beat:1,bar:4};
export const visualGrid=(zoom:number)=>zoom>=96 ? .25 : zoom>=48 ? .5 : zoom>=28 ? 1 : 4;
export const snapSpacing=(mode:PlaylistSnap,zoom:number)=>spacing[mode]??(['main','line','cell'].includes(mode)?visualGrid(zoom):undefined);
export function playlistTickCount(mode:PlaylistSnap,zoom:number){
 const divisions=Math.max(1,Math.round(4/(snapSpacing(mode,zoom)??visualGrid(zoom))));
 let display=Math.max(1,Math.min(divisions,16,Math.floor(zoom/3)));
 while(divisions%display!==0)display--;
 return display;
}
type SnapTargets={events?:readonly number[];markers?:readonly number[];min?:number;max?:number};
export function snapPlaylistBeat(beat:number,mode:PlaylistSnap,zoom:number,{events=[],markers=[],min=0,max=64}:SnapTargets={}){
 const safe=(n:number)=>Math.max(min,Math.min(max,n));
 if(!Number.isFinite(beat))return safe(0);
 if(mode==='events'||mode==='markers'){
  const points=(mode==='events'?events:markers).filter(n=>Number.isFinite(n)&&n>=min&&n<=max)
  const closest=points.reduce((best,n)=>Math.abs(n-beat)<Math.abs(best-beat)?n:best,Infinity);
  return safe(Number.isFinite(closest)?closest:beat);
 }
 const unit=snapSpacing(mode,zoom);
 if(unit===undefined)return safe(beat);
 const first=Math.ceil(min/unit-1e-8),last=Math.floor(max/unit+1e-8);
 if(first>last)return safe(beat);
 const index=mode==='cell'?Math.floor(beat/unit+1e-8):Math.round(beat/unit);
 return Math.max(first,Math.min(last,index))*unit;
}
