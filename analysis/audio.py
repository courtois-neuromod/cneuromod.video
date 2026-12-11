"""The sound track: the narration of every scene, placed on the timeline and set to one loudness."""
import json
import subprocess
from pathlib import Path

from analysis.voice import RATE, read_audio, write_wav


def measure_loudness(path):
    """ffmpeg's loudnorm measurement of an audio file: `{input_i, input_tp, input_lra, ...}`."""
    err = subprocess.run([
        "ffmpeg", "-hide_banner", "-nostats", "-i", str(path),
        "-af", "loudnorm=print_format=json", "-f", "null", "-",
    ], check=True, capture_output=True, text=True).stderr
    return {k: float(v) for k, v in json.loads(err[err.rindex("{"):]).items()
            if k.startswith(("input_", "output_", "target_"))}


def mix_narration(timeline, output, lufs, true_peak=-1.5):
    """
    Write the narration of the whole video to `output` (WAV, mono, 48 kHz).

    Each scene's voice is placed at the scene's start and padded with silence (or cut) to the
    scene's exact length in frames, so the sound follows the picture to the sample. The whole is
    then brought to `lufs` (integrated loudness) with ffmpeg's two-pass loudnorm, a plain gain
    unless the peaks would pass `true_peak` dBTP. Returns the measured loudness of the result.
    """
    import numpy as np

    fps = timeline["fps"]
    parts = []
    for scene_id, scene in timeline["scenes"].items():
        if not scene["audio"]:
            raise RuntimeError(f"Scene '{scene_id}' has no voice audio (voice.backend is none?).")
        n = round(scene["n_frames"] * RATE / fps)
        samples = read_audio(scene["audio"])[:n]
        parts.append(np.concatenate([samples, np.zeros(n - len(samples), np.float32)]))
    output = Path(output)
    raw = output.with_suffix(".raw.wav")
    write_wav(raw, np.concatenate(parts))
    try:
        m = measure_loudness(raw)
        subprocess.run([
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(raw),
            "-af", (f"loudnorm=I={lufs}:TP={true_peak}:LRA=11:linear=true"
                    f":measured_I={m['input_i']}:measured_TP={m['input_tp']}"
                    f":measured_LRA={m['input_lra']}:measured_thresh={m['input_thresh']}"
                    f":offset={m['target_offset']}"),
            "-ar", str(RATE), "-ac", "1", "-c:a", "pcm_s16le", str(output),
        ], check=True)
    finally:
        raw.unlink(missing_ok=True)
    return measure_loudness(output)["input_i"]
