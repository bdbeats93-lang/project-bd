"""Isolated subprocess for rendering a user-approved native VST3 instrument or audio effect."""
import json
from pathlib import Path
import sys

try:
    import numpy as np
    from pedalboard import load_plugin
except ImportError:
    print("BD_VST_DEPENDENCY", file=sys.stderr)
    sys.exit(2)


def main():
    plugin_path, source, destination, channels, sample_rate = sys.argv[1:]
    channels, sample_rate = int(channels), int(sample_rate)
    signal = np.fromfile(source, dtype="<f4").reshape(channels, -1)
    if not np.isfinite(signal).all():
        raise ValueError("Non-finite samples")
    effect = load_plugin(plugin_path)
    if not effect.is_effect or effect.is_instrument:
        raise ValueError("Not a VST3 audio effect")
    # Render one continuous offline pass with a short flush for plug-in latency.
    # Return the original clip length (no automatic reverb/delay tail extension).
    padded = np.pad(signal, ((0, 0), (0, sample_rate * 2)))
    result = np.asarray(effect.process(padded, sample_rate, reset=True), dtype="<f4").reshape(channels, -1)
    if result.shape[1] < signal.shape[1] or not np.isfinite(result).all():
        raise ValueError("Incomplete or non-finite output")
    with open(destination, "xb") as file:
        result[:, :signal.shape[1]].tofile(file)


def render_instrument():
    plugin_path, source, destination, frames, sample_rate, *preset = sys.argv[2:]
    frames, sample_rate = int(frames), int(sample_rate)
    with open(source, encoding="utf-8") as file:
        clip = json.load(file)
    plugin = load_plugin(plugin_path)
    if not plugin.is_instrument:
        sys.exit(3)
    if preset:
        plugin.preset_data = Path(preset[0]).read_bytes()
    # A MIDI pitch/channel has one note gate; close earlier overlapping notes before retrigger.
    onsets = {}
    for note in clip["notes"]:
        p = note["pitch"]
        start = round(note["step"] * 15 * sample_rate / clip["bpm"])
        end = max(start + 1, round((note["step"] + note["length"]) * 15 * sample_rate / clip["bpm"]))
        velocity = max(1, round(note["velocity"] * 127 / 100))
        prev = onsets.get((p, start), (0, 0))
        onsets[p, start] = (max(end, prev[0]), max(velocity, prev[1]))
    events = []
    last = {}
    for (p, start), (end, velocity) in sorted(onsets.items(), key=lambda entry: (entry[0][0], -entry[0][1])):
        events += [(start, 0x90, p, velocity), (min(end, last.get(p, frames)), 0x80, p, 0)]
        last[p] = start
    messages = [([status, pitch, velocity], frame / sample_rate)
                for frame, status, pitch, velocity in sorted(events)]
    # Extra second lets latency-compensated plugs flush even when tail is set to zero.
    result = np.asarray(plugin.process(messages, (frames + sample_rate) / sample_rate,
                                       sample_rate, num_channels=2, buffer_size=512), dtype="<f4")
    if result.ndim != 2 or result.shape[0] != 2 or result.shape[1] < frames or not np.isfinite(result).all():
        raise ValueError("Invalid instrument output")
    if np.max(np.abs(result[:, :frames])) < 1e-6:
        sys.exit(4)
    with open(destination, "xb") as file:
        result[:, :frames].tofile(file)


def edit_instrument():
    path, source, destination = sys.argv[2:]
    plugin = load_plugin(path)
    if not plugin.is_instrument:
        sys.exit(3)
    if Path(source).is_file():
        plugin.preset_data = Path(source).read_bytes()
    if sys.platform=="darwin":
        from importlib.util import spec_from_file_location, module_from_spec
        spec=spec_from_file_location("vst_mac_focus",Path(__file__).with_name("vst_mac_focus.py"))
        focus=module_from_spec(spec); spec.loader.exec_module(focus)
        label=Path(path).stem+" | BD STUDIO"
        stop=focus.focus_native_editor(lambda _: print("BD_NATIVE_EDITOR_VISIBLE",flush=True), title_override=label)
        try:
            plugin.show_editor()
        finally:
            stop()
    else:
        plugin.show_editor()
    data = plugin.preset_data
    if not 48 <= len(data) <= 16 * 1024 * 1024 or not data.startswith(b"VST3"):
        raise ValueError("Invalid editor state")
    with open(destination,"xb") as file:
        file.write(data)


if __name__ == "__main__":
    if sys.argv[1:2] == ["--editor"]:
        edit_instrument()
    elif sys.argv[1:2] == ["--instrument"]:
        render_instrument()
    else:
        main()
