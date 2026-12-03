# BD STUDIO R13 · Signature Series (0.26.0)

This iteration continues the R12 source in `BD-STUDIO-REBORN-R01/`. The private Vercel Preview is for review only. Production is not part of this change.

## Design reference

The approved BD STUDIO reference (`dummy(3).png` in the design conversation) drives the workspace coordinates: browser at left; Channel Rack and Playlist above; Piano Roll, instruments and Mixer across the center; insert EQ and Master below. The Ableton dark-theme reference is secondary, for grid and keyboard legibility. The UI is built from working controls, not a flattened screenshot.

- Reorganized graphite workspace, keyboard-accessible transport and editor controls, brighter sequencer accents, live master waveform, and clip thumbnails based on pattern data.
- Browser folders preview the built-in synthesized drum sounds; users can import their own samples. No third-party sound pack is bundled.
- All top menus expose real actions from the existing project workflow. This is not a full undo history or every planned menu command.
- Saved projects preserve notes after step 16 for 32/48/64-step patterns and continue using the existing project file format.
- TITAN: native compressor parameters, makeup gain, transfer curve and measured gain reduction.
- ETERNITY: impulse-based reverb with mix, damping, decay and pre-delay.
- CHRONOS: feedback delay with free time or tempo divisions and damping.
- SPECTRUM: interactive per-insert five-band EQ and live analyser.
- INFERNO: experimental monophonic pitch correction, key/scale, correction/retune and detected/target note display. Bypassed in offline WAV. Not a commercial plug-in or a substitute for testing the user's microphone.

## Reproduce the original R13 checks

For the follow-up build with offline pitch processing and the expanded suite, see [R13.1 validation](R13.1-VALIDATION.md).

```sh
npm ci
npm run build
npm run dev
```

Open `/tests/signature-audio.html` on the dev server to run seven automated Web Audio checks. Test the tool through the workspace: play and stop using Space, toggle Rack/Mixer, draw a step and Piano Roll note, place a Playlist clip, add and bypass the five mixer inserts, import a test PCM WAV, save/reopen, then render the master mix. Check the plug-in visuals separately at desktop size. No hardware MIDI, Electron packaging, or physical microphone session is included in this verification gate.
