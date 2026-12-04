#!/usr/bin/env python3
"""Render the 2-second original INFERNO ident before the existing BD Studio cue."""
import math
from pathlib import Path
import random
import runpy
import struct
import subprocess
import tempfile

root=Path(__file__).resolve().parents[1]
legacy=runpy.run_path(str(root/'scripts/render-intro-audio.py'))
sr=legacy['SR']
ramp=legacy['ramp']
tau=math.tau

def inferno():
    rng=random.Random(974270)
    src,fire=[],[]
    low=mid=high=fluctuation=0.
    rise_phase=0.
    ignition=.35
    for i in range(2*sr):
        t=i/sr
        noise=rng.uniform(-1,1)
        high+=.54*(noise-high)
        mid+=.134*(noise-mid)
        low+=.022*(noise-low)
        fluctuation+=.001*(noise-fluctuation)
        rise_phase+=tau*(76+185*min(1,t/ignition)**2)/sr
        lift=ramp(.015,.32,t)*(1-ramp(.30,.39,t))
        air=(.126*(mid-low)+.14*(high-mid)+.035*math.sin(rise_phase))*lift
        u=t-ignition
        body=0.
        if u>0:
            front=ramp(0,.01,u)
            boom=tau*(49*u+2.35*(1-math.exp(-u/.043)))
            body=front*(math.sin(boom)*.39*math.exp(-u*4.6)+math.sin(boom*2.7+.13)*.10*math.exp(-u*7.9))
            body+=front*(.35*(mid-low)+.27*(high-mid))*math.exp(-u*22)
            strike=ramp(.026,.09,u)*math.exp(-u*2.9)
            # Original open-minor brass voicing; wave-shaped, no samples.
            chord=[(73.416,.111),(110,.061),(146.832,.085),(174.614,.049),(220,.045),(293.665,.036)]
            for hz,gain in chord:
                phase=tau*hz*u
                body+=strike*gain*(math.sin(phase)+.35*math.sin(phase*2+.16)+.16*math.sin(phase*3.003))
            ring=ramp(.011,.054,u)*math.exp(-u*7.5)
            body+=ring*(.037*math.sin(tau*843.7*u)+.024*math.sin(tau*1312.3*u))
            ash=ramp(.05,.13,u)*math.exp(-u*3.6)
            air+=ash*(.126*(high-mid)+.067*(mid-low))*(.8+3*abs(fluctuation))
        src.append(body)
        fire.append(air)
    def back(buf, i, dt):
        start=i-round(dt*sr)
        return buf[start] if start>=0 else 0
    samples=[]
    for i,(center,flame) in enumerate(zip(src,fire)):
        t=i/sr
        end=1-ramp(1.38,1.94,t)
        l=center+flame+.15*back(src,i,.061)+.086*back(src,i,.13)+.112*back(fire,i,.021)
        r=center+flame+.147*back(src,i,.078)+.079*back(src,i,.151)+.104*back(fire,i,.037)
        samples.append((l*end,r*end))
    peak=max(abs(s) for pair in samples for s in pair)
    scale=10**(-4.3/20)*32767/peak
    return b''.join(struct.pack('<hh',*(round(s*scale) for s in pair)) for pair in samples)

if __name__=='__main__':
    out=root/'public/intro/bd-inferno-signature.mp3'
    with tempfile.TemporaryDirectory() as work:
        wav=Path(work)/'opening-supercut.wav'
        legacy['write_wav'](wav,inferno()+legacy['generate']())
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(wav),
                    '-c:a','libmp3lame','-b:a','160k','-map_metadata','-1',str(out)],check=True)
