import './playlist-workspace.css'
export const MAX_PLAYLIST_TRACKS=32
export const playlistSwap=(value:number,a:number,b:number)=>value===a?b:value===b?a:value
export const playlistSwapAddress=(address:string,a:number,b:number)=>address===`playlist-${a}`?`playlist-${b}`:address===`playlist-${b}`?`playlist-${a}`:address
export function clipSelectionBox(x:number,y:number,right:number,bottom:number){
 return {left:Math.min(x,right),right:Math.max(x,right),top:Math.min(y,bottom),bottom:Math.max(y,bottom)}
}
export function overlapClipBox(a:Pick<DOMRect,'left'|'right'|'top'|'bottom'>,b:Pick<DOMRect,'left'|'right'|'top'|'bottom'>){
 return a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
}
