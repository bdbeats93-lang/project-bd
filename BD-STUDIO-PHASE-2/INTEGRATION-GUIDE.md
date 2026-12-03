# BD STUDIO — Integration Notes for Claude

This is an independently developed Phase 1 application. Integrate it into the existing BD BEATS website only after inspecting the host repository.

## Integration rules
1. Do not replace or restructure unrelated website pages.
2. Preserve the BD STUDIO feature boundary and its dark/neon-green visual identity.
3. Identify the host framework, router, authentication and build tool first.
4. If the host is React/Next.js, migrate the `src` modules into an isolated route such as `/studio` or `/bd-studio`, adapting routing and asset paths.
5. Keep `AudioEngine` client-side only. Browser AudioContext must be initialized after a user gesture.
6. Do not instantiate multiple global audio engines accidentally. Introduce a lifecycle-managed engine provider when integrating.
7. Avoid global CSS leakage: scope styles under a `.bd-studio` root or convert them to CSS modules.
8. Preserve keyboard shortcuts only while the DAW route is active and avoid intercepting shortcuts while typing in inputs.
9. Confirm whether the host deployment supports the required browser audio APIs.
10. Run typecheck, production build and functional tests after integration.

## Next development milestones
- Phase 2: Channel Rack, step sequencer, sample channels and synchronized playback.
- Phase 3: Piano Roll, MIDI note model and instrument voice engine.
- Phase 4: Playlist and arrangement scheduler.
- Phase 5: Mixer graph and effects.
- Phase 6: recording, sampler, instruments and audio editing.
- Phase 7: persistent projects and offline export/rendering.

## Important
Do not represent planned modules as completed. Maintain a feature checklist and test each milestone with real audio.
