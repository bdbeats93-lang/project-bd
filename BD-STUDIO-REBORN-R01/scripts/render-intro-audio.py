#!/usr/bin/env python3
"""Synthesize the original, exactly two-second BD Studio intro (no sampled material)."""
import argparse
import math
from pathlib import Path
import random
import struct
import subprocess
import tempfile
import wave

SR = 48_000
COUNT = SR * 2
TAU = math.tau
HIT = 0.72

def ramp(lo, hi, x):
    x = min(1.0, max(0.0, (x-lo)/(hi-lo)))
    return x*x*(3-2*x)

def generate():
    rng = random.Random(971303)
    air, tones = [], []
    slow = fast = fizz = 0.0
    rise_phase = 0.0
    for i in range(COUNT):
        t = i / SR
        noise = rng.uniform(-1, 1)
        fast += .26*(noise-fast)
        slow += .051*(noise-slow)
        fizz += .008*(noise-fizz)
        rise_phase += TAU * (210 + 625 * (min(t, .7) / .7) ** 2) / SR
        lift = ramp(.035, .66, t) * (1-ramp(.635, .727, t))
        airy = lift * (.102*(fast-slow) + .032*(slow-fizz) + .040*math.sin(rise_phase))
        u = t-HIT
        body = 0.0
        if u >= 0:
            pulse = ramp(0, .011, u)
            bass_phase = TAU*(57*u + 3.04*(1-math.exp(-u/.043)))
            body += pulse * math.exp(-u*6.6) * (.44*math.sin(bass_phase) + .105*math.sin(2*bass_phase+.17))
            body += pulse * math.exp(-u*8) * (.055*math.sin(TAU*114.5*u) + .072*(fast-slow)*math.exp(-u*43))
            glint = ramp(.021,.071,u) * math.exp(-u*3.25)
            body += glint * (.055*math.sin(TAU*293.665*u) + .038*math.sin(TAU*440*u+.16)
                             + .024*math.sin(TAU*587.33*u+.13) + .016*math.sin(TAU*880*u))
            body += ramp(.038,.106,u) * math.exp(-u*6) * .019*math.sin(TAU*1174.66*u)
        air.append(airy)
        tones.append(body)
    def delayed(signal, sec, i):
        j = i - round(sec*SR)
        return signal[j] if j >= 0 else 0
    out=[]
    for i in range(COUNT):
        t=i/SR
        end=1-ramp(1.62,1.94,t)
        main = tones[i] + air[i]
        l = main + .15*delayed(tones,.057,i) + .069*delayed(tones,.117,i)
        l += .038*delayed(tones,.223,i) + .22*delayed(air,.033,i)
        r = main + .145*delayed(tones,.069,i) + .079*delayed(tones,.133,i)
        r += .034*delayed(tones,.237,i) + .19*delayed(air,.047,i)
        out.append((l*end, r*end))
    peak=max(abs(x) for pair in out for x in pair)
    scale=10**(-4.3/20)/peak
    return b''.join(struct.pack('<hh',*(round(s*scale*32767) for s in pair)) for pair in out)

def write_wav(path,pcm):
    with wave.open(str(path),'wb') as f:
        f.setnchannels(2); f.setsampwidth(2); f.setframerate(SR); f.writeframes(pcm)

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, default=Path(__file__).resolve().parents[1]/'public/intro/bd-signature.mp3')
    parser.add_argument('--wav',type=Path,help='Optional decoded-length reference master')
    args=parser.parse_args()
    args.output.parent.mkdir(exist_ok=True,parents=True)
    pcm=generate()
    if args.wav: write_wav(args.wav,pcm)
    with tempfile.TemporaryDirectory() as work:
        source=Path(work)/'source.wav'
        write_wav(source,pcm)
        subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(source),
                        '-c:a','libmp3lame','-b:a','160k','-map_metadata','-1',str(args.output)],check=True)
if __name__=='__main__': main()
