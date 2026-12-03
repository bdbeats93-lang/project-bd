# BD STUDIO — Rebuild foundation
React / TypeScript / Vite source. Compact graphite dock with simultaneous browser, arrangement grid, rack and mixer. File menu creates empty projects, opens and downloads JSON, Save As renames. Samples are not embedded. Rack playback and volume controls reuse phase 2 engine. Arrangement and effect slots are visual foundations only; piano roll, movable windows, recording, MIDI, Tone.js, AudioWorklet, IndexedDB and exports are not implemented here. Vertical rack splitter and mixer visibility are available. npm dependencies could not be downloaded in the build environment; compilation and browser runtime are unverified.

For Vercel: upload contents to repository root, select Vite, build `npm run build`, output `dist`. Do not mix with older standalone HTML. For local development: npm install; npm run dev.

## Rebuild — Piano Roll increment
36 MIDI pitches, 16-step grid, note lengths, velocity, C major/minor scale filtering, triad entry and synchronized triangle synth playback. Notes persist in project JSON. New Project clears notes. Arrangement, independent patterns, full mixer FX, recording and final export remain pending. Syntax checked with TypeScript transpileModule; full build and browser audio not verified.

## Phase 4 — Arrangement
Create or duplicate patterns, select one in the Playlist toolbar, click a cell to place/remove a one-bar clip, right-click a clip to select its pattern. SONG loops through the last occupied bar; PAT loops the selected pattern. Eight lanes, 16 bars. Project JSON v4 stores pattern bank and clips. Imported audio buffers are not persisted. Tracks are placement lanes, not independent mixer buses. Audio clips, automation and drag/resize are not implemented.

## Phase 5 — Mixer
Independent Web Audio buses for drum channels and keys, master insert, live peak meters, gain/pan/mute/solo, three-band EQ, fixed compressor and peak compressor/limiter, convolution reverb and tempo-synced feedback delay. Mixer settings persist in project JSON. Rack volume is pre-mixer gain. This is not a true brickwall limiter or full mastering suite. Arrangement tracks still route by instrument ID, not independent track buses. Browser and full build not validated; samples are not embedded in saves.

## Phase 6 — Instruments
Instrument tab: four basic Web Audio voice modes, ADSR, filter, drive, keyboard, pitched sample playback, and microphone capture (browser permission required). Recording is added to browser and downloaded in the browser's native recording format. Voice settings are global and saved in JSON; sample audio and recordings are not embedded. No multitrack audio clip editing or independent per-pattern instruments yet. Browser runtime/build not validated.

### Audio settings (phase 6.1)
Open OPTIONS to select capture device and requested mono/stereo channels, test input meters, and select playback output on browsers implementing AudioContext.setSinkId. Apply settings before recording in Instruments. HTTPS or localhost and microphone permission required. Device list refreshes on supported devicechange events. Actual channel count and sample rate depend on hardware/browser. No live audible monitoring, native buffer control, direct Playlist recording or hardware verification yet. Settings are session-only. On Safari or unsupported browsers use macOS Sound for output.

## v0.7 beta — project persistence and WAV
File > Save / Save as downloads a portable JSON including imported files and decoded channel/instrument samples. Enable autosave explicitly in File; Recover autosave restores the latest local IndexedDB snapshot. Browser storage can be cleared; always download backups. Export WAV renders the current PAT or SONG mode at 44.1 kHz stereo, PCM 16-bit, with a three-second effects tail. Long samples may be truncated. MP3, MIDI, native audio drivers and direct audio clips remain pending. Build and browser/hardware tests remain unverified. For Vercel upload the contents of this folder, select Vite and deploy.

## v0.8 — MIDI interchange
File > Import MIDI replaces active pattern notes after confirmation. Supports SMF format 0/1 with PPQ timing; imports first bar only, quantized to 1/16, pitches 48–83, excluding percussion channel. Tempo is imported when available. Export pattern MIDI writes active melodic notes and tempo (not drums or song arrangement). MP3, audio clips, native hardware and browser/build validation remain pending.

## v0.9 Vocal Studio
Separate synchronized audio timeline with four lanes, decoded waveforms, clip gain, beat positioning, non-destructive trim, duplication and deletion. Microphone takes start at song origin; input follows Audio Settings. Audio clips are routed to the Vocals mixer strip, included in SONG WAV renders and saved in project JSON/autosave. Browser recording has no latency compensation; recording format depends on MediaRecorder support. Timeline displays 16 bars; longer clips may extend beyond the visible grid. No drag editing or native multichannel recording yet. Syntax checked only; full build and hardware/browser tests pending.
