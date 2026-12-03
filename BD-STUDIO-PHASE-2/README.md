# BD STUDIO — Phase 2: Channel Rack & Drum Sequencer

An independent browser + desktop DAW foundation for BD BEATS, with a graphite / neon-green visual identity.

## Requirements
- Node.js 20+
- npm

## Run the web app
```bash
npm install
npm run dev
```
Open the local URL printed by Vite (normally http://localhost:5173).

## Build for web hosting
```bash
npm run build
npm run preview
```

## Run the desktop wrapper (Electron)
```bash
npm run desktop:dev
```
After building, run `npm run desktop`.

## Phase 2 functionality
- 16-step drum sequencer with synchronized playback and BPM control
- Starter channels: Kick, Snare, Clap, Hi-Hat and 808
- Synthesized drum sounds for channels without a sample
- Import WAV/MP3 samples and assign them to the selected channel
- Per-channel volume and mute controls
- Preview individual channels
- Add channels, clear and duplicate patterns in the current session
- Export project pattern data as `.bdstudio.json`
- Master volume control and keyboard shortcuts (Space, Escape, Ctrl/Cmd+S)
- Shared React application for web and Electron desktop wrapper

## Current limitations
This is an incremental DAW build, not a finished FL Studio replacement. Phase 2 does not yet include Piano Roll/MIDI composition, Playlist arrangement, Mixer routing/effects, recording, automation, MIDI hardware support, or final audio rendering. Imported sample audio data is not embedded in the exported JSON; the file records pattern/channel settings and sample names only. Pattern duplication currently duplicates the in-session pattern state rather than creating a pattern library.

## Next milestones
- Phase 3: Piano Roll, MIDI note model and instrument voice engine
- Phase 4: Playlist and arrangement scheduler
- Phase 5: Mixer graph and effects
- Phase 6: recording, sampler, instruments and audio editing
- Phase 7: persistent projects and offline export/rendering
