# Afterimage Keys and Rain on Chrome
Original melodies, voicings and performances rendered for BD Studio.

The piano recordings are adapted from [Salamander Grand Piano V3](https://github.com/sfzinstruments/SalamanderGrandPiano/tree/3382bf9496bba2486f5ab0de55a264d1dfc38404), by **Alexander Holm**, under [Creative Commons Attribution 3.0 Unported](https://creativecommons.org/licenses/by/3.0/). The source is not affiliated with or endorsed by BD Studio. The two rendered audio files carry the same attribution license. Any artist reference is stylistic direction only; no recordings or melodies by those artists were used.

Changes: selected seven notes at velocity layer 8 (A2, C3, A3, C4, A4, C5, C6), trimmed to five-second stereo 44.1 kHz PCM for rendering, repitched adjacent semitones, created original arrangements with humanized timing and dynamics, applied gentle filtering and short stereo reflections, then faded and encoded as MP3. The source files are available in the linked repository. To reproduce, decode those FLACs with `ffmpeg -i <source>.flac -t 5 -ar 44100 -f f32le <source>.raw` and use the repo's `scripts/render-salamander-loops.py`.

| Clip | BPM | Key | Bars |
|---|---:|---|---:|
| Afterimage Keys | 132 | D♯ minor | 4 |
| Rain on Chrome | 146 | E minor | 4 |
