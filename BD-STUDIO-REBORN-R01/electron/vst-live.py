"""Blockwise MIDI-to-PCM worker. No device I/O; BD Studio owns audio output."""
import json, os, sys
from pathlib import Path
out=os.fdopen(os.dup(1),'wb',buffering=0)
os.dup2(2,1)  # Native plug-in messages must not enter the PCM stream.
import numpy as np
from pedalboard import load_plugin
plugin=load_plugin(sys.argv[1])
if not plugin.is_instrument:
    raise ValueError('Not a VST3 instrument')
if Path(sys.argv[2]).is_file():
    plugin.preset_data=Path(sys.argv[2]).read_bytes()
RATE=48000
BLOCK=1024
first=True
decent=Path(sys.argv[1]).stem.casefold()=='decentsampler'
decent_dirty=False
if decent:
    # DecentSampler 1.45 negotiates its processing format on the first reset.
    # Run that call outside the realtime path before announcing readiness.
    plugin.process([],BLOCK/RATE,RATE,num_channels=2,buffer_size=512,reset=True)
    first=False
out.write(b'BDVLIVE1')
while line:=sys.stdin.buffer.readline(32769):
    if len(line)>32768: raise ValueError('Oversized MIDI block')
    events, reset=json.loads(line)
    if not isinstance(events,list) or len(events)>512 or type(reset) is not bool: raise ValueError('Invalid event list')
    for s,p,v,k in events:
        if s not in (128,144) or type(p) is not int or type(v) is not int or not (0<=p<=127 and 0<=v<=127) or type(k) is not int or not (0<=k<BLOCK):
            raise ValueError('Invalid note')
    if decent and reset and decent_dirty:
        # The Mixer's live gate is stopped immediately by the renderer. At
        # restart release every voice and flush room tails before new MIDI.
        # Avoid DecentSampler's heavy full reset on the normal Play path.
        panic=[(bytes((128,p,0)),0.) for p in range(128)]
        panic.extend((bytes((176,cc,0)),0.) for cc in (120,123))
        quiet=0
        for _ in range(144):
            tail=plugin.process(panic,BLOCK/RATE,RATE,num_channels=2,buffer_size=512,reset=False)
            panic=[]
            quiet=quiet+1 if float(np.max(np.abs(tail)))<1e-5 else 0
            if quiet>=2:
                break
        if quiet<2:
            plugin.process([],BLOCK/RATE,RATE,num_channels=2,buffer_size=512,reset=True)
        decent_dirty=False
    y=np.asarray(plugin.process([(bytes((s,p,v)),k/RATE) for s,p,v,k in events],BLOCK/RATE,RATE,num_channels=2,buffer_size=512 if decent else BLOCK,reset=(first or reset) and not decent),dtype='<f4')
    if decent and any(s==144 and v for s,_,v,_ in events):
        decent_dirty=True
    first=False
    if y.shape!=(2,BLOCK) or not np.isfinite(y).all(): raise ValueError('Invalid live PCM')
    out.write(np.clip(y,-1,1).tobytes())

