"""Isolated subprocess for rendering a user-approved native VST3 audio effect."""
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


if __name__ == "__main__":
    main()
