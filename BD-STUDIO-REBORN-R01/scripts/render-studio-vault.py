"""Render original Studio Vault compositions and layered one-shots.

Usage: python scripts/render-studio-vault.py /path/to/salamander-raw public/sound-library/studio-vault
Requires numpy, scipy and ffmpeg. See CREDITS.md for exact sources and license.
"""
import argparse
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from scipy.io.wavfile import read, write
from scipy.signal import butter, sosfilt, resample_poly

R = 44100
TAU = np.pi * 2
CHROMATIC = {'A':9,'C':0,'Ds':3,'Fs':6}
rng = np.random.default_rng(128425)
PIECES = [
    dict(name='mercury-rain', bpm=142, piano=True, dark=True,
         chords=[[40,55,59,62,66],[36,55,59,62,64],[43,54,59,62,66],[38,54,57,62,64],
                 [40,55,59,66,67],[36,55,59,64,69],[45,55,60,64,71],[47,54,57,63,66]],
         phrases=[[(.62,76,.56,.52),(1.60,78,.44,.67),(2.47,74,.68,.78),(3.36,71,.34,.43)],
                  [(.72,72,.72,.56),(1.66,76,.38,.54),(2.21,74,.75,.68),(3.43,71,.31,.49)],
                  [(.31,74,.58,.74),(1.65,78,.37,.63),(2.34,81,.57,.84),(3.29,78,.53,.55)],
                  [(.5,76,.67,.67),(1.77,69,.49,.48),(2.58,74,.64,.78),(3.72,71,.22,.46)],
                  [(.49,79,.81,.82),(1.74,78,.34,.6),(2.24,76,.38,.56),(3.04,71,.46,.59)],
                  [(.67,76,.64,.64),(1.57,81,.68,.75),(2.63,79,.49,.65),(3.54,76,.34,.51)],
                  [(.72,84,.58,.73),(1.77,83,.51,.7),(2.65,79,.76,.56),(3.71,76,.22,.43)],
                  [(.41,75,.73,.68),(1.81,78,.49,.72),(2.7,71,.66,.55),(3.51,78,.28,.53)]]),
    dict(name='copper-hour', bpm=96, piano=True, dark=False,
         chords=[[37,56,59,63,64],[33,56,59,61,64],[40,56,59,63,66],[32,54,60,63,68]],
         phrases=[[(.8,73,.38,.59),(1.67,71,.58,.62),(2.78,68,.59,.63),(3.51,76,.37,.55)],
                  [(0,76,.57,.74),(1.14,73,.41,.62),(2.07,71,.54,.67),(3.15,68,.57,.5)],
                  [(.53,78,.57,.54),(1.57,75,.62,.62),(2.74,71,.46,.58),(3.49,68,.36,.48)],
                  [(.40,75,.57,.67),(1.52,72,.73,.7),(2.68,71,.40,.62),(3.40,68,.42,.5)]]),
    dict(name='ion-crush', bpm=158, piano=False, dark=False,
         chords=[[41,56,60,63,67],[37,53,56,60,65],[44,56,60,63,67],[39,55,58,62,65],
                 [41,56,60,65,68],[37,56,60,65,72],[44,55,60,63,67],[36,55,58,64,67]],
         phrases=[[(0,77,.53,.82),(.78,72,.31,.56),(1.36,75,.57,.7),(2.34,80,.51,.9),(3.31,79,.54,.68)],
                  [(.25,77,.48,.78),(1.05,73,.49,.7),(1.78,72,.39,.61),(2.43,77,.56,.8),(3.53,80,.3,.76)],
                  [(0,84,.58,.87),(.77,79,.41,.63),(1.53,75,.52,.76),(2.47,72,.48,.66),(3.53,75,.28,.6)],
                  [(0,82,.61,.8),(1.02,79,.53,.7),(1.87,77,.38,.61),(2.5,74,.46,.72),(3.36,77,.42,.66)],
                  [(.03,84,.56,.86),(.8,80,.33,.74),(1.51,77,.48,.66),(2.32,82,.67,.88),(3.33,80,.3,.69)],
                  [(.25,84,.62,.83),(1.02,77,.42,.61),(1.7,73,.47,.77),(2.53,80,.48,.82),(3.2,77,.44,.7)],
                  [(0,79,.61,.78),(.82,75,.51,.7),(1.67,72,.43,.65),(2.42,79,.58,.83),(3.58,87,.3,.75)],
                  [(0,84,.56,.91),(.82,79,.35,.76),(1.52,76,.46,.68),(2.35,72,.44,.74),(3.06,79,.49,.74)]])
]

def filt(data, hp=None, lp=None):
    hz=[hp,lp] if hp and lp else hp or lp
    kind='bandpass' if hp and lp else 'highpass' if hp else 'lowpass'
    return sosfilt(butter(2,hz,btype=kind,fs=R,output='sos'),data,axis=0)

def normalized(data,out_peak):
    return data*(out_peak/max(1e-8,np.max(np.abs(data))))

def sample_bank(path):
    sounds={}
    for file in sorted(path.glob('*.raw')):
        pitch,vel=file.stem.split('v')
        midi=(int(pitch[-1])+1)*12+CHROMATIC[pitch[:-1]]
        audio=np.fromfile(file,dtype='<f4').reshape(-1,2).astype(np.float64)
        # Match only broad note-to-note sample gain; preserve layer-specific overtone dynamics.
        level=np.max(np.abs(audio[:R//2]))
        sounds[midi,int(vel)]=audio*(.48/max(.17,level))**.45
    if len(sounds)<40: raise RuntimeError(f'Expected 40 source notes, got {len(sounds)}')
    return sounds

def piano(bank, pitch, held, velocity, pan, colour):
    n=round(R*(held+.43))
    time=np.arange(n)/R
    anchor=min((k for k,layer in bank if layer==6),key=lambda p:abs(p-pitch))
    semi=(pitch-anchor)/12
    indices=np.arange(n)*np.exp2(semi)
    quiet=bank[anchor,6];loud=bank[anchor,11]
    blend=np.clip((velocity-.44)*2.1,0,.92)
    data=np.column_stack([(1-blend)*np.interp(indices,np.arange(len(quiet)),quiet[:,c],right=0)
                          +blend*np.interp(indices,np.arange(len(loud)),loud[:,c],right=0) for c in range(2)])
    # The source records spaced microphones. Build the center chiefly from one
    # microphone, and tuck the room difference underneath so piano keeps weight in mono.
    near=.84*data[:,0]+.16*data[:,1]
    room=.14*(data[:,0]-data[:,1])
    data=np.column_stack([near+room,near-room])
    # Release is independent of performance dynamics; the source's attacks remain intact.
    env=np.minimum(1,time/.003)*np.exp(-np.maximum(0,time-held)/(.105+.04*colour))
    data*=env[:,None]*velocity*np.array([1-pan,1+pan])
    return data

def analog(pitch, held, velocity, role):
    n=round(R*(held+.23));time=np.arange(n)/R
    base=440*np.exp2((pitch-69)/12)
    lead=role=='lead'
    out=np.zeros((n,2))
    offsets=[-15,-8,0,8,15] if lead else [-11,0,11]
    for v,offset in enumerate(offsets):
        f=base*np.exp2(offset/1200)
        vibrato=(.006 if lead else .002)*np.sin(TAU*(4.4+.12*v)*time+.4*v)
        phase=TAU*f*time+vibrato+v*.21
        sweep=np.exp(-time*(4.5 if lead else 2.8))
        for nh in range(1,min(11,int(14000/f))+1):
            partial=np.sin(phase*nh+.042*nh*nh)*(((-1)**(nh+1))/nh)
            partial*=.55+.45*sweep if nh>2 else 1
            out[:,0]+=partial*(1+.21*offset/15)
            out[:,1]+=partial*(1-.21*offset/15)
    out/=len(offsets)
    if lead:
        hz=base*2
        out+=.12*np.sin(TAU*hz*time+.27*np.sin(TAU*hz*1.995*time))[:,None]*np.exp(-time*5)[:,None]
    env=np.minimum(1,time/(.011 if lead else .039))**1.25*np.clip(1-np.maximum(0,time-held)/.21,0,1)**2
    body=filt(out,hp=100 if lead else 90,lp=5700 if lead else 3100)
    return np.tanh(body*1.64)*env[:,None]*velocity

def render_loop(bank,spec):
    beat=60/spec['bpm']; length=round(R*4*len(spec['chords'])*beat)
    dry=np.zeros((length,2),dtype=np.float64)
    def place(when,clip,amp=1):
        at=round(when*R)
        np.add.at(dry,((np.arange(at,at+len(clip))%length),slice(None)),clip*amp)
    for bar,(chord,phrase) in enumerate(zip(spec['chords'],spec['phrases'])):
        base=bar*4
        if spec['piano']:
            dark=spec['dark']
            play=lambda p,h,v,x:piano(bank,p,h*beat,v,x,int(dark))
            place((base+.019)*beat,play(chord[0],2.55,.61,-.1),.68)
            order=[0,2,1,3]
            for i,j in enumerate(order):
                delay=(.052+.09*i if dark else .045+.036*i)+rng.uniform(-.011,.016)
                place((base+delay)*beat,play(chord[j+1],2.73-delay,.55-i*.038,(-1)**i*.12),.72)
                if i>0 and (bar+i)%3!=0:
                    place((base+2.74+i*.07)*beat,play(chord[j+1],.52,.40,-.10),.41)
            for i,(at,n,hold,v) in enumerate(phrase):
                place((base+at+rng.uniform(-.022,.022))*beat,play(n,hold,v,(-1)**i*.15))
                if dark and i==len(phrase)-2 and bar%2:
                    place((base+at+.25)*beat,play(n+12,.44,v*.7,.4),.25)
        else:
            for i,n in enumerate(chord[1:]):
                place((base+.025+i*.042)*beat,analog(n,beat*(2.45-i*.12),.16-i*.012,'body'))
            for i,(at,n,hold,v) in enumerate(phrase):
                at+=rng.uniform(-.008,.011)+(0.02 if i%2 else 0)
                place((base+at)*beat,analog(n,hold*beat,v*.32,'lead'))
                if i==0 or i==3:
                    place((base+at+.015)*beat,analog(n-12,hold*beat,v*.091,'body'))
    wet=filt(np.tile(dry,(2,1)),hp=44 if spec['piano'] else 90,lp=6200 if spec['piano'] else 8300)[length:]
    room=filt(np.tile(wet,(2,1)),hp=360,lp=3700)[length:]
    mix=wet.copy()
    pattern=[(.032,.15),(.057,.118),(.094,.082),(.153,.074),(.207,.062),(.281,.055),(.366,.040),(.48,.025),(.622,.020)]
    for i,(delay,level) in enumerate(pattern):
        bias=.73 if spec['dark'] else .5
        mix+=np.roll(room if i%3==0 else room[:,::-1],round(delay*R),axis=0)*level*bias
    mix=normalized(np.tanh(mix*1.17),.79)
    return fade_edges(mix,.009)

def fade_edges(audio,seconds):
    n=min(round(seconds*R),len(audio)//4)
    ramp=np.sin(np.linspace(0,np.pi/2,n))[:,None]**2
    audio[:n]*=ramp;audio[-n:]*=ramp[::-1]
    return audio

def octal(dir,name):
    rate,data=read(dir/f'octal-{name}.wav')
    if np.issubdtype(data.dtype,np.integer):data=data.astype(np.float64)/-(np.iinfo(data.dtype).min)
    if data.ndim!=1:data=data.mean(axis=1)
    if rate!=R:
        import math
        g=math.gcd(R,rate)
        data=resample_poly(data,R//g,rate//g)
    return data[:,None]

def synth_oneshots(dir):
    kick=octal(dir,'deep-kick')
    clap=octal(dir,'classic-clap')
    snap=octal(dir,'snap-snare')
    hat=octal(dir,'closed-hat')
    def length(x,n):
        return np.pad(x[:n],((0,max(0,n-len(x))),(0,0)))
    def normalize(x):
        return normalized(x,.7)
    t=np.arange(round(R*.31))[:,None]/R
    boom=np.sin(TAU*(42*t+95*(1-np.exp(-t*48))/48))*np.exp(-t*11)
    clip=.53*boom+.31*length(normalize(kick),len(t))+.21*length(filt(normalize(kick),hp=890,lp=4600),len(t))
    yield 'impact-kick',fade_edges(normalized(np.tanh(clip*1.72),.91),.0025)
    n=round(R*.245)
    delay=round(R*.011)
    flanged=np.pad(length(normalize(snap),n-delay),((delay,0),(0,0)))
    impact=length(normalize(clap),n)*.78+flanged*.3
    yield 'slate-clap',fade_edges(normalized(np.tanh(filt(impact,hp=210,lp=9400)*1.6),.86),.0014)
    n=round(R*.14);t=np.arange(n)[:,None]/R
    layer=length(normalize(hat),n)*.59
    metallic=np.sin(TAU*5893*t+.47*np.sin(TAU*433*t))*np.exp(-t*64)*.13
    high=filt(layer+metallic,hp=4900,lp=13600)
    yield 'titanium-hat',fade_edges(normalized(np.tanh(high*1.3),.79),.001)

def encode_loops(output,bank):
    with tempfile.TemporaryDirectory() as temp:
        for spec in PIECES:
            x=render_loop(bank,spec)
            source=Path(temp)/'render.wav'
            write(source,R,(x*32767).astype('<i2'))
            subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(source),'-c:a','libmp3lame','-q:a','2',str(output/f"{spec['name']}.mp3")],check=True)
            print(spec['name'],len(x),round(float(np.max(np.abs(x))),3),round(float(np.sqrt(np.mean(x*x))),3))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('piano_raw',type=Path);parser.add_argument('output',type=Path)
    args=parser.parse_args();args.output.mkdir(parents=True,exist_ok=True)
    encode_loops(args.output,sample_bank(args.piano_raw))
    upstream=args.output.parent/'octalmusic-house-core'
    for name,x in synth_oneshots(upstream):
        print(name,len(x),round(float(np.max(np.abs(x))),3))
        write(args.output/f'{name}.wav',R,(x*32767).astype('<i2'))
