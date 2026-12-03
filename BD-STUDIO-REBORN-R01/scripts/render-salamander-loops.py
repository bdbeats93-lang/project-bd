"""Reproduce the two original piano loops using the documented CC BY 3.0 source notes.

Input: stereo float32 PCM at 44.1 kHz, first five seconds of the seven FLACs,
decoded as described in public/sound-library/grand-piano/CREDITS.md.
Output: stereo WAV files; compress for delivery with ffmpeg/libmp3lame.
"""
import argparse
from pathlib import Path
import numpy as np
from scipy.io.wavfile import write
from scipy.signal import butter, sosfilt

RATE = 44100
SOURCES = {45:"A2v8",48:"C3v8",57:"A3v8",60:"C4v8",69:"A4v8",72:"C5v8",84:"C6v8"}
RAR = np.random.default_rng(86427)
PIECES = [
 ("afterimage-keys",132,[[51,58,61,65,66],[47,54,58,61,63],[49,56,61,63,66],[49,56,59,61,68]],
 [[(0.58,73,.45),(1.54,78,.31),(2.18,77,.61),(3.00,73,.22)],[(0.65,70,.41),(1.51,73,.33),(2.18,66,.66),(3.30,70,.25)],[(.52,68,.6),(1.58,75,.39),(2.5,73,.61),(3.16,66,.27)],[(.66,68,.43),(1.39,71,.34),(2.25,73,.53),(3.17,70,.30)]]),
 ("rain-on-chrome",146,[[52,59,62,66,67],[48,55,59,62,66],[45,52,55,59,60],[47,54,57,59,64]],
 [[(.49,71,.36),(1.27,74,.38),(1.94,78,.44),(2.9,74,.34),(3.48,71,.25)],[(.51,67,.37),(1.4,71,.5),(2.24,74,.42),(3.3,66,.31)],[(.5,64,.55),(1.51,67,.42),(2.02,71,.29),(2.78,72,.41),(3.4,67,.29)],[(.62,69,.49),(1.56,66,.37),(2.54,71,.32),(3.07,69,.31)]])
]

def render(raws, spec, target):
 name, bpm, chords, motifs = spec
 beat = 60/bpm
 length = round(RATE*16*beat)
 dry = np.zeros((length, 2), dtype=np.float64)
 def note(midi, when, hold, gain, pan=0):
  anchor = min(raws,key=lambda k:abs(k-midi))
  src = raws[anchor]
  count = round((hold+.52)*RATE)
  times = np.arange(count)/RATE
  positions = np.arange(count)*2**((midi-anchor)/12)
  values = np.column_stack([np.interp(positions,np.arange(len(src)),src[:,i],right=0) for i in range(2)])
  env = np.minimum(1,times/.006)*np.exp(-np.maximum(0,times-hold)/.15)
  values *= env[:,None]*gain*np.array([1-pan,1+pan])
  start = max(0,round(RATE*when))
  np.add.at(dry,(np.arange(start,start+count)%length,slice(None)),values)
 for bar, chord in enumerate(chords):
  base = bar*4
  note(chord[0]-12,(base+.015)*beat,beat*2.88,.75,-.10)
  for i,key in enumerate(chord):
   offset = .07+.095*i+float(RAR.uniform(-.013,.018))
   note(key,(base+offset)*beat,(3.12-offset)*beat,.67-i*.035,(-1)**i*.05)
   if i>=2: note(key,(base+2.18+.09*i)*beat,.38*beat,.225,-.10)
  for i,(time, pitch, hold) in enumerate(motifs[bar]):
   note(pitch,(base+time+float(RAR.uniform(-.016,.016)))*beat,hold*beat,float(RAR.uniform(.5,.8)),(-1)**i*.11)
 sos=butter(2,[34,5400],btype='bandpass',fs=RATE,output='sos')
 wet=sosfilt(sos,np.tile(dry,(2,1)),axis=0)[length:]
 mix=wet.copy()
 for time, gain in [(0.064,.09),(.114,.064),(.188,.052),(.270,.034),(.375,.028)]:
  mix+=np.roll(wet[:,::-1],round(time*RATE),axis=0)*gain
 mix*=.67/max(1e-8,np.max(np.abs(mix)))
 fade=round(.018*RATE)
 ramp=np.sin(np.linspace(0,np.pi/2,fade))[:,None]**2
 mix[:fade]*=ramp;mix[-fade:]*=ramp[::-1]
 write(target/f'{name}.wav',RATE,(mix*32767).astype('<i2'))

if __name__ == '__main__':
 p=argparse.ArgumentParser()
 p.add_argument('source_pcm',type=Path);p.add_argument('output',type=Path)
 a=p.parse_args()
 raws={n:np.fromfile(a.source_pcm/(f+'.raw'),dtype='<f4').reshape(-1,2) for n,f in SOURCES.items()}
 a.output.mkdir(parents=True,exist_ok=True)
 for piece in PIECES: render(raws,piece,a.output)
