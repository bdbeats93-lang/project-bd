# BD Studio Vault · original arrangements and layered drums

## Melodies

| Loop | BPM | Key | Bars | Audio basis |
|---|---:|---|---:|---|
| Mercury Rain | 142 | E minor | 8 | Recorded piano, new score and performance |
| Copper Hour | 96 | C♯ minor | 4 | Recorded piano, new score and performance |
| Ion Crush | 158 | F minor | 8 | Original detuned virtual analog synthesis |

Mercury Rain and Copper Hour are original BD Studio melodies and performances using upstream [Salamander Grand Piano V3](https://github.com/sfzinstruments/SalamanderGrandPiano/tree/3382bf9496bba2486f5ab0de55a264d1dfc38404), a Yamaha C5 recorded by **Alexander Holm**, under [Creative Commons Attribution 3.0 Unported](https://creativecommons.org/licenses/by/3.0/). The rendered piano loops carry the same attribution license. The artist references were stylistic only. No recordings, MIDI, or melodies by those artists were used; no source is affiliated with or endorses BD Studio.

Changes: selected 20 sampled pitches (A1, C2, D♯2, F♯2, A2, C3, D♯3, F♯3, A3, C4, D♯4, F♯4, A4, C5, D♯5, F♯5, A5, C6, D♯6, F♯6), each at velocity layers 6 and 11. Decoded first six seconds of stereo audio at 44.1 kHz, interpolated between adjacent MIDI pitches and layers, rendered independent overlapping voicings with individual timing/dynamics, rebalanced the two microphone channels for mono compatibility, added stereo room reflections and filtered low and high ends, then encoded as MP3. The 40 source note files are not included. To reproduce, decode with `ffmpeg -i <source>.flac -t 6 -ar 44100 -ac 2 -f f32le <destination>.raw`; name the raw sharp notes with `Ds` and `Fs`, and run `scripts/render-studio-vault.py`.

## Drums

Impact Kick, Slate Clap and Titanium Hat were layered using synthesized elements and samples from the [Octal Music House Core pack (pinned)](https://github.com/octalmusic/octal-samples/tree/22d222ce36e290ba3792c776811aa9c69dcc8776). Octal Music's upstream [per-file source audit](https://github.com/octalmusic/octal-samples/blob/22d222ce36e290ba3792c776811aa9c69dcc8776/LICENSES.md) and [CC0 1.0 license](https://github.com/octalmusic/octal-samples/blob/22d222ce36e290ba3792c776811aa9c69dcc8776/LICENSE) permit redistribution. The altered hits are released under CC0 1.0, with courtesy attribution to Octal Music. Impact Kick layers its deep kick; Slate Clap layers its classic clap and snap snare; Titanium Hat layers its closed hat. Changes include new synthesis, transient emphasis, filtering, layering, saturation, trimming and peak adjustment. See [the retained upstream license and checksums](../octalmusic-house-core/CREDITS.md).
