/** Complete MIDI 1.0 pitch address space; BD Studio spells MIDI 60 as C4. */
export const MIDI_MIN_PITCH=0
export const MIDI_MAX_PITCH=127
export const MIDI_PITCH_COUNT=MIDI_MAX_PITCH-MIDI_MIN_PITCH+1
export const PIANO_DEFAULT_TOP=83
export const MIDI_PITCH_CLASSES=['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'] as const
export const MIDI_OCTAVE_STARTS=Array.from({length:11},(_,i)=>i*12)
export const midiNoteName=(pitch:number)=>MIDI_PITCH_CLASSES[pitch%12]+String(Math.floor(pitch/12)-1)
export const isMidiPitch=(value:unknown):value is number=>
 typeof value==='number'&&Number.isInteger(value)&&value>=MIDI_MIN_PITCH&&value<=MIDI_MAX_PITCH
