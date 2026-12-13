"""The sound track: the narration of every scene, placed on the timeline and set to one loudness,
and the music under it, turned down while a line is said."""
import json
import subprocess
from pathlib import Path

from analysis.voice import RATE, read_audio, write_wav


def measure_loudness(path, start_s=0, duration_s=None):
    """
    ffmpeg's loudnorm measurement of an audio file: `{input_i, input_tp, input_lra, ...}`; of
    its `duration_s` seconds from `start_s` when given.
    """
    part = ["-ss", str(start_s)] + (["-t", str(duration_s)] if duration_s else [])
    err = subprocess.run([
        "ffmpeg", "-hide_banner", "-nostats", *part, "-i", str(path),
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


def spoken_spans(timeline, min_gap_s):
    """
    When a line is being said, on the clock of the video: `[[start_s, end_s]]`, from the lines
    of the timeline. Two lines less than `min_gap_s` apart make one span.
    """
    spans = []
    for scene in timeline["scenes"].values():
        for line in scene["lines"]:
            start, end = scene["start_s"] + line["start_s"], scene["start_s"] + line["end_s"]
            if spans and start - spans[-1][1] < min_gap_s:
                spans[-1][1] = end
            else:
                spans.append([start, end])
    return spans


def music_gain_db(timeline, music, step_s=0.001):
    """
    The level of the music along the video, in dB relative to the narration, one value every
    `step_s`: `under_db` while a line is said, `open_db` in a silence longer than `min_gap_s`
    and in a scene with no line. It moves from one to the other in `ramp_s`, a straight line in
    dB: down before a line starts, up after it ends.
    """
    import numpy as np

    n = round(timeline["duration_s"] / step_s)
    level = np.full(n, float(music["open_db"]))
    half = music["ramp_s"] / 2
    for start, end in spoken_spans(timeline, music["min_gap_s"]):
        level[max(0, round((start - half) / step_s)):round((end + half) / step_s)] = music["under_db"]
    width = max(1, round(music["ramp_s"] / step_s))
    padded = np.pad(level, width, mode="edge")
    return np.convolve(padded, np.ones(width) / width, mode="same")[width:-width]


def _ffmpeg_stereo(samples, *args):
    """Run ffmpeg on stereo float32 `samples` at RATE (stdin); return its stdout and stderr."""
    out = subprocess.run([
        "ffmpeg", "-hide_banner", "-nostats", "-f", "f32le", "-ac", "2", "-ar", str(RATE),
        "-i", "-", *args,
    ], input=samples.astype("<f4").tobytes(), check=True, capture_output=True)
    return out.stdout, out.stderr.decode()


def music_plan(timeline, music):
    """
    How the track is laid under the video, from the two `cues` of `music` (a time in the track
    and the scene whose start it falls on) and its `repeat` (`[from_s, to_s]`: on reaching
    `to_s` the track jumps back to `from_s`, once; null for none).

    The track, with its repeat, is played at the one speed that brings each cue onto the start
    of its scene: `tempo` (1 is the track's own speed, below 1 slower; the pitch is kept).
    Returns `{start_s, tempo, repeat}`: `start_s` is where the video starts in the track,
    counted along the track with its repeat (before the repeat, the track's own clock).
    """
    (a, b) = music["cues"]
    starts = {k: s["start_s"] for k, s in timeline["scenes"].items()}
    for cue in (a, b):
        if cue["scene"] not in starts:
            raise RuntimeError(f"music.cues: no scene '{cue['scene']}' in the storyboard.")
    repeat = music.get("repeat")
    extra = 0.0
    if repeat:
        lo, hi = repeat
        if not a["track_s"] <= lo < hi <= b["track_s"]:
            raise RuntimeError("music.repeat must lie between the two music.cues.")
        extra = hi - lo
    span_video = starts[b["scene"]] - starts[a["scene"]]
    if span_video <= 0:
        raise RuntimeError("music.cues: the second cue's scene must come after the first's.")
    tempo = (b["track_s"] + extra - a["track_s"]) / span_video
    start = a["track_s"] - tempo * starts[a["scene"]]
    if start < 0 or (repeat and start >= repeat[0]):
        raise RuntimeError(f"music.cues put the start of the video at {start:.2f} s in the "
                           "track, before the track or after the start of music.repeat.")
    return {"start_s": start, "tempo": tempo, "repeat": repeat}


def music_bed(track, plan, duration_s, crossfade_s=0.05):
    """
    The music under a video of `duration_s` seconds, as `music_plan` lays it: stereo float32
    samples at RATE. The jump of the repeat is a crossfade of `crossfade_s`; the tempo is
    changed by rubberband, which keeps the pitch.
    """
    import numpy as np

    raw = subprocess.run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-i", str(track), "-vn",
        "-f", "f32le", "-ac", "2", "-ar", str(RATE), "-",
    ], check=True, capture_output=True).stdout
    full = np.frombuffer(raw, np.float32).reshape(-1, 2)
    edited = full
    if plan["repeat"]:
        lo, hi = (round(t * RATE) for t in plan["repeat"])
        half = round(crossfade_s * RATE / 2)
        ramp = np.linspace(0, 1, 2 * half, dtype=np.float32)[:, None]
        seam = full[hi - half:hi + half] * (1 - ramp) + full[lo - half:lo + half] * ramp
        edited = np.concatenate([full[:hi - half], seam, full[lo + half:]])
    first = round(plan["start_s"] * RATE)
    # Enough of the track for the video at that tempo, and a little more for rubberband.
    excerpt = edited[first:first + round((duration_s * plan["tempo"] + 1) * RATE)]
    if abs(plan["tempo"] - 1) > 1e-6:
        out, _ = _ffmpeg_stereo(
            excerpt, "-af", f"rubberband=tempo={plan['tempo']:.6f}:transients=crisp",
            "-f", "f32le", "-ac", "2", "-ar", str(RATE), "-")
        excerpt = np.frombuffer(out, np.float32).reshape(-1, 2)
    n = round(duration_s * RATE)
    if len(excerpt) < n:
        raise RuntimeError(
            f"{track} laid by music.cues lasts {len(excerpt) / RATE:.1f} s past the start of "
            f"the video, less than the video ({duration_s:.1f} s): take a longer track.")
    return excerpt[:n].copy()


def mix_music(timeline, narration, music, lufs, true_peak=-1.5):
    """
    Put the music under the narration: rewrite `narration` (the file of `mix_narration`) in
    stereo, the voice in the middle.

    The music is `music["track"]` laid by `music_plan` and `music_bed`, for the length of the
    video. That bed is brought to the loudness of the narration (`lufs`), then follows
    `music_gain_db`, with a fade of `fade_in_s` at the start of the video and of `fade_out_s` at
    its end. The whole is turned down if its peaks pass `true_peak` dBFS. Returns the measured
    loudness of the result.
    """
    import wave

    import numpy as np

    voice = read_audio(narration)
    n = len(voice)
    bed = music_bed(Path(music["track"]), music_plan(timeline, music), n / RATE)
    _, err = _ffmpeg_stereo(bed, "-af", "loudnorm=print_format=json", "-f", "null", "-")
    measured = float(json.loads(err[err.rindex("{"):])["input_i"])
    t = np.arange(n) / RATE
    gain_db = np.interp(t, np.arange(round(timeline["duration_s"] / 0.001)) * 0.001,
                        music_gain_db(timeline, music))
    gain = 10 ** ((lufs - measured + gain_db) / 20)
    gain *= np.clip(t / max(music["fade_in_s"], 1e-6), 0, 1)
    gain *= np.clip((n / RATE - t) / max(music["fade_out_s"], 1e-6), 0, 1)
    mix = bed * gain[:, None] + voice[:, None]
    peak, ceiling = np.abs(mix).max(), 10 ** (true_peak / 20)
    if peak > ceiling:
        mix *= ceiling / peak
    with wave.open(str(narration), "wb") as f:
        f.setnchannels(2)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes((np.clip(mix, -1, 1) * 32767).astype("<i2").tobytes())
    return measure_loudness(narration)["input_i"]
