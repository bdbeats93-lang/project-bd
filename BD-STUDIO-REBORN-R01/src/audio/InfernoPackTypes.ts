export type PackControl={key:string;label:string;min:number;max:number;step:number;initial:number;unit:string}
export type PackDefinition={
 name:string;group:'Tone'|'Dynamics'|'Motion'|'Stereo';description:string;
 controls:readonly PackControl[];
 presets:readonly {name:string;values:Record<string,number>}[];
}
export type PackGraph={input:AudioNode;out:AudioNode;nodes:AudioNode[];
 update:(values:Readonly<Record<string,number>>,bpm:number)=>void;dispose?:()=>void}
