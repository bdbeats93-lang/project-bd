# BD STUDIO R14 · First preview

- The opening wordmark runs for two seconds with an original cinematic ident. **Skip intro** and Escape stop playback and open the workspace immediately. Reduced-motion mode shows a static wordmark. If the browser blocks audio on startup, choose **Play with sound** while the splash is on screen or **HELP → Replay intro with sound** afterward.
- On startup and after **FILE → New project**, the Channel Rack contains **Kik, Clap, Snare, Hit** in that order. All 16 steps in each channel are blank. Pattern and audio clips, Piano Roll, automation, and project-specific imported files are reset. The Browser collection and local sample folders are separate and unchanged. Saved projects open with their own channels and content.
- **FILE → Project Vault…** keeps up to five explicitly saved snapshots, including clips, samples and settings. Save another snapshot as your project changes; it doesn't replace an older one or the existing autosave. Choose **Restore** to open a snapshot or **Download** for a portable project backup. The Vault lives in the same browser profile and preview address; clearing site data can remove it.
- Validate with the scripts in `scripts/` (intro, new project, Project Vault and existing drag/import/zoom) using Playwright with the app running locally. No production deployment is needed.

## 0.27.2 · Trap Atlas and Playlist lanes

- Open **Instruments → BD Trap Atlas** for eight original synth patches: Ember Felt and Midnight Tines (piano/keys), Cyan Haze and Velvet Air (pads), Neon Solo and Smoke Pluck (melodic synths), Pressure 808 and Glass Sub. **Audition** plays a phrase; **+ Rack** adds a separate synth channel and opens its Piano Roll. Add several for independent notes, Mixer channels, and WAV stems.
- A new project's Playlist starts with neutral **Track 1–8** names. Click the pencil to name or clear a lane. Drop a sample from the Browser or Finder to name an unnamed lane; a named lane is never overwritten. Existing project names are retained. Rename/drop can be undone and saved with the project.
- **TOOLS → External instruments…** provides links to the official Waves, Surge, Vital, and reFX pages. In the web preview, export the active Piano Roll as MIDI and import a rendered WAV. The desktop source edition additionally renders an installed instrument's default VST3 patch offline. Verified with Surge XT on Linux, not Waves or NEXUS on macOS. See [desktop VST3 setup](electron/EXTERNAL-VST3.md).

## 0.27.3 · Edit a Trap Atlas channel

After **+ Rack**, click **Edit instrument** in that Piano Roll, or pick the channel from **Instruments → Edit target**. Each channel has its own patch, envelope, filter cutoff and drive. Changes are shared across patterns using the same channel, not other channels. **Reset to preset** resets only the chosen channel. **Audition** uses its Mixer strip. Right-click a knob to send its own automation to the Playlist; the values are read at note onset in Song mode and in WAV renders. Legacy saved channels without custom settings still use their factory patches.

From a Trap Atlas Piano Roll, **Send to Playlist** copies only that instrument's notes into a new pattern on the chosen track and bar. Other channels do not play in that pattern, and the original notes are unchanged. Double-click the clip in Move mode to edit it again. If notes were originally written using the global Atlas instrument, **Move notes to new Rack channel** transfers them to a dedicated instrument channel before sending.

## 0.27.4 · SUBFORGE, Rack menus and instrument picker

- **Instruments → Open SUBFORGE Bass** opens the original BD bass instrument: Copper Punch, Midnight Floor, Tape Rubble and Pulse Runner, plus the existing Atlas basses. Waveform/spectrum and peak monitoring are live. Pitch, resonance, envelope, filter, vibrato, gate, drive, room and echo shape actual audio; right-click the controls for note-on automation in Song mode. These are native BD patches, not Image-Line binaries or packs.
- Right-click a channel or use its **…** button. Open the Piano Roll or step velocity graph; rename, recolor, assign an icon, fill or rotate steps, cut/copy/paste steps and notes, clone, or delete. A factory drum keeps its sound after renaming.
- **ADD → Instrument picker…** and the channel **Insert/Replace instrument** commands share the categorized searchable picker. Replace retains the existing channel ID, notes, steps and Mixer route in the current pattern. Select **Sampler** to load an audio file or use **BD Slicer** to divide it into 4, 8 or 16 equal playable chops. All Rack channels with Piano Roll notes can send isolated patterns to the Playlist.
- Playlist and Workspace now show independent **Zoom X** (timeline width) and **Zoom Y** (track, waveform and automation height). Trackpad pinch still controls X; **Reset** resets both axes.

## 0.27.5 · MIDI layering and BD NIGHTFALL

- In the Channel Rack, right-click a source channel and choose **Transmit notes to…** to layer one or more channels. From the receiving side, choose **Receive notes from…** to change the source or select **None**. The channels keep their own instrument, volume, Mixer strip and editable sequence; their notes aren't duplicated in the Piano Roll. Routes are part of the pattern and are saved with the project. Feedback loops are blocked.
- Routed notes and Rack steps sound in Pattern and Song and are printed to the receiving channel's WAV stem. Pick the source in **Piano Roll** to audition from the editor, QWERTY or a Web MIDI device connected through **MIDI Hardware**. Standard MIDI exported for an external DAW is still based on the active Piano Roll, not on BD's internal routing.
- **ADD → Instrument picker… → search NIGHTFALL** finds 36 new original synth presets: five pianos, five electric keys, five guitars/plucks, five pads, five bells/mallets, five leads and six 808/sub/bass sounds. Audition one, load it into the Rack, compose with its Piano Roll, or layer it with another channel. Start with **Rain Room Felt → Tunnel Choir** for dark melodic trap, or try **Street Steel** and **Blackout 808**. These belong to BD Studio, not third-party VST binaries.
- **TOOLS → External instruments…** now filters official developer links by name and sound, with Decent Sampler, Dexed and OB-Xf among the choices. External VSTs do not load in the web preview. Export the Piano Roll as MIDI and import a WAV rendered in a compatible desktop DAW, or print an installed VST3's default patch in the desktop edition.

## 0.27.7 · Rack dials and aligned piano velocity

- The Channel Rack LEVEL column uses individual **VOL** and **PAN** dials for each channel in the Workspace and dedicated editor layouts. The Mixer still has its own controls.
- The Piano Roll velocity lane shares the note grid's timeline and follows horizontal zoom and scroll. Each group's onset aligns with its note onset, including freely positioned notes. Notes in chords keep individual velocity controls.

## 0.27.8 · MIDI Routing map

**TOOLS → MIDI Routing…** shows all connections in the current pattern. Select any transmitter to highlight its outgoing cables. On the right, choose a source for each receiver, or select **None** to remove a connection. Connections use the same project data as the Channel Rack context menus, so playback, undo/redo and saved projects behave the same. The graph shows internal MIDI note and step routing, not audio effects or external hardware.
