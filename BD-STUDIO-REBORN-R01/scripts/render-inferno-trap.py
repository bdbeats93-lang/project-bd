"""Generate an original 2-bar 120-BPM hard-trap ident and append the unchanged Signature cue."""
from pathlib import Path
import math
import subprocess
import tempfile
import wave

import numpy as np

RATE = 48_000
BEAT = .5
rng = np.random.default_rng(1404)
out = np.zeros((4 * RATE, 2))

def clock(seconds):
    return np.arange(round(seconds * RATE)) / RATE

def place(at, signal, pan=0.):
    start = round(at * RATE)
    stop = min(len(out), start + len(signal))
    out[start:stop] += signal[:stop - start, None] * np.array(
        [math.sqrt(1 - pan), math.sqrt(1 + pan)]
    )

def noise(t):
    x = rng.standard_normal(len(t))
    return np.diff(x, prepend=0) / 2

def kick():
    t = clock(.32)
    phase = 2*np.pi*(44*t+4.0*(1-np.exp(-37*t)))
    return .86*np.tanh(1.45*np.sin(phase))*np.exp(-13*t)*np.minimum(1,t/.0015) + .09*noise(t)*np.exp(-125*t)

def sub(note, length):
    t = clock(length)
    hz = 440*2**((note-69)/12)
    phase = 2*np.pi*(hz*t+1.6*(1-np.exp(-29*t)))
    return .39*np.tanh(1.8*np.sin(phase)+.36*np.sin(2*phase))*np.minimum(1,t/.013)*np.minimum(1,(length-t)/.043)*np.exp(-1.3*t)

for b, note, length in [(0,29,.68),(1.5,29,.45),(2.75,24,.44),(4,29,.6),(5.5,32,.43),(6.75,27,.39),(7.5,24,.24)]:
    place(b*BEAT,kick())
    place(b*BEAT+.023,sub(note,length))

for b in (2,6,7.77):
    t=clock(.23)
    snap = noise(t)*(.52*np.exp(-30*t)+.18*np.exp(-120*np.abs(t-.012))+.14*np.exp(-135*np.abs(t-.028)))
    body = .28*np.sin(2*np.pi*(186*t+.7*(1-np.exp(-35*t))))*np.exp(-27*t)
    place(b*BEAT,(snap+body)*np.minimum(1,t/.001),-.13 if b==7.77 else 0)

for i in range(16):
    b = i*.5
    t=clock(.065 if i%4 else .18)
    place(b*BEAT,.23*noise(t)*np.exp(-t*(76 if i%4 else 29))*np.minimum(1,t/.001),(-1)**i*.29)

for b in (1.66,1.83,3.55,3.68,3.81,5.75,5.87,7.48,7.62,7.83,7.92):
    t=clock(.05)
    place(b*BEAT, .16*noise(t)*np.exp(-95*t)*np.minimum(1,t/.001),float(rng.uniform(-.6,.6)))

for b,n in ((0,65),(1.75,68),(3.25,60),(4,65),(5.75,72),(7.25,63)):
    t=clock(.54)
    f=440*2**((n-69)/12)
    phase=2*np.pi*f*t
    bell=.105*np.sin(phase+.8*np.exp(-12*t)*np.sin(2.02*phase))*np.exp(-7*t)*np.minimum(1,t/.008)
    place(b*BEAT,bell,-.3)
    place(b*BEAT+.128,bell*.29,.52)

out=np.tanh(out*1.13)*.86
out[-5760:] *= np.linspace(1.,0.,5760)[:,None]**1.5
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as d:
    dry=Path(d)/'beat.wav'
    with wave.open(str(dry),'wb') as f:
        f.setparams((2,2,RATE,0,'NONE','not compressed'))
        f.writeframes((out*32767).astype('<i2').tobytes())
    subprocess.run(['ffmpeg','-v','error','-y','-i',str(dry),'-i',str(root/'public/intro/bd-signature.mp3'),
        '-filter_complex','[0:a]atrim=duration=4[a];[1:a]atrim=duration=2[b];[a][b]concat=n=2:v=0:a=1[audio]',
        '-map','[audio]','-c:a','libmp3lame','-q:a','3',str(root/'public/intro/bd-trap-signature.mp3')],check=True)
