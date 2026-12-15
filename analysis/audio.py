"""The sound track: the narration of every scene, placed on the timeline and set to one loudness,
and the music under it, turned down while a line is said."""
import json
import subprocess
from pathlib import Path

from analysis.mri import mri_intro, plain_intro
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


def cue_time(timeline, cue):
    """
    When a cue of `music.cues` falls, in seconds of the video: the start of its `scene`, or
    with `at: said` the end of the last line of that scene (from the voice).
    """
    scenes = timeline["scenes"]
    if cue["scene"] not in scenes:
        raise RuntimeError(f"music.cues: no scene '{cue['scene']}' in the storyboard.")
    scene = scenes[cue["scene"]]
    at = cue.get("at", "start")
    if at == "start":
        return scene["start_s"]
    if at != "said":
        raise RuntimeError(f"music.cues: `at` is 'start' or 'said', not '{at}'.")
    if not scene["lines"]:
        raise RuntimeError(f"music.cues: the scene '{cue['scene']}' has no line (at: said).")
    return scene["start_s"] + scene["lines"][-1]["end_s"]


def music_plan(timeline, music):
    """
    How the track is laid under the video, from the `cues` of `music` (two or more, in order: a
    time in the track and when it falls in the video, see `cue_time`) and its `repeat`
    (`[from_s, to_s]`: on reaching `to_s` the track jumps back to `from_s`, once; null for none).

    Between two cues the track is played at the one speed that brings both onto their times
    (1 is the track's own speed, below 1 slower; the pitch is kept); before the first cue and
    after the last, at the speed of the nearest stretch. Times are counted along the track with
    its repeat (the track's own clock before the repeat, `to_s - from_s` later after it).
    Returns `{start_s, segments, repeat}`: `start_s` is where the video starts in the track,
    and each segment `{video_s, track_s, tempo}` starts at `video_s` in the video and
    `track_s` in the track, and runs to the next one.
    """
    cues = music["cues"]
    if len(cues) < 2:
        raise RuntimeError("music.cues: give at least two cues.")
    repeat = music.get("repeat")
    points = []
    for cue in cues:
        t = cue["track_s"]
        if repeat:
            lo, hi = repeat
            if lo < t < hi:
                raise RuntimeError(f"music.cues: the cue at {t} s falls inside music.repeat.")
            t += (hi - lo) if t >= hi else 0.0
        points.append((cue_time(timeline, cue), t))
    if repeat and not any(a <= repeat[0] and repeat[1] + (repeat[1] - repeat[0]) <= b
                          for (_, a), (_, b) in zip(points, points[1:])):
        raise RuntimeError("music.repeat must lie between two music.cues.")
    segments = []
    for (v0, t0), (v1, t1) in zip(points, points[1:]):
        if v1 <= v0 or t1 <= t0:
            raise RuntimeError("music.cues: each cue must come after the one before it, in the "
                               "track and in the video.")
        segments.append({"video_s": v0, "track_s": t0, "tempo": (t1 - t0) / (v1 - v0)})
    first = segments[0]
    start = first["track_s"] - first["tempo"] * first["video_s"]
    if start < 0 or (repeat and start >= repeat[0]):
        raise RuntimeError(f"music.cues put the start of the video at {start:.2f} s in the "
                           "track, before the track or after the start of music.repeat.")
    segments[0] = {"video_s": 0.0, "track_s": start, "tempo": first["tempo"]}
    return {"start_s": start, "segments": segments, "repeat": repeat}


def music_bed(track, plan, duration_s, crossfade_s=0.05, pad_s=1.0):
    """
    The music under a video of `duration_s` seconds, as `music_plan` lays it: stereo float32
    samples at RATE. The jump of the repeat is a crossfade of `crossfade_s`. Each segment is
    changed in tempo by rubberband, which keeps the pitch, from an excerpt `pad_s` longer on
    each side so the joins fall where rubberband has its full context; the segments are joined
    by a crossfade of `crossfade_s`.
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
    half = round(crossfade_s * RATE / 2)
    segments = plan["segments"]
    pieces = []
    for k, seg in enumerate(segments):
        v0 = seg["video_s"]
        v1 = segments[k + 1]["video_s"] if k + 1 < len(segments) else duration_s
        if v1 <= v0:
            continue
        tempo = seg["tempo"]
        # The excerpt, from `pad_s` of track before the segment (less at the start of the track).
        a = max(0, round((seg["track_s"] - pad_s) * RATE))
        lead = round(seg["track_s"] * RATE) - a
        excerpt = edited[a:round((seg["track_s"] + (v1 - v0) * tempo + pad_s) * RATE)]
        if abs(tempo - 1) > 1e-6:
            out, _ = _ffmpeg_stereo(
                excerpt, "-af", f"rubberband=tempo={tempo:.6f}:transients=crisp",
                "-f", "f32le", "-ac", "2", "-ar", str(RATE), "-")
            excerpt = np.frombuffer(out, np.float32).reshape(-1, 2)
        skip = round(lead / tempo)
        # Each piece overlaps the next by a crossfade, centred on the join.
        b0 = max(0, skip - (half if pieces else 0))
        n_piece = round((v1 - v0) * RATE) + (half if pieces else 0) + half
        piece = excerpt[b0:b0 + n_piece]
        if len(piece) < round((v1 - v0) * RATE):
            raise RuntimeError(
                f"{track} laid by music.cues ends before the video ({duration_s:.1f} s): "
                "take a longer track.")
        pieces.append(piece)
    bed = pieces[0]
    ramp = np.linspace(0, 1, 2 * half, dtype=np.float32)[:, None]
    for piece in pieces[1:]:
        seam = bed[-2 * half:] * (1 - ramp) + piece[:2 * half] * ramp
        bed = np.concatenate([bed[:-2 * half], seam, piece[2 * half:]])
    n = round(duration_s * RATE)
    if len(bed) < n:
        bed = np.concatenate([bed, np.zeros((n - len(bed), 2), np.float32)])
    return bed[:n].copy()


def _loudness(samples):
    """Integrated loudness of stereo float32 `samples` at RATE, in LUFS."""
    _, err = _ffmpeg_stereo(samples, "-af", "loudnorm=print_format=json", "-f", "null", "-")
    return float(json.loads(err[err.rindex("{"):])["input_i"])


def music_enter(timeline, music):
    """
    When the track comes in after the opening sound of `music["intro"]`, in seconds of the
    video: the start of the scene of its first cue, or with `music.enter` (`{scene, word,
    after_s}`), `after_s` after the end of the first `word` said in that scene (letters and
    digits compared, case ignored), or of its last line when no `word` is given.
    """
    scenes = timeline["scenes"]
    enter = music.get("enter")
    if not enter:
        return scenes[music["cues"][0]["scene"]]["start_s"]
    if enter["scene"] not in scenes or not scenes[enter["scene"]]["lines"]:
        raise RuntimeError(f"music.enter: no scene '{enter['scene']}' with lines.")
    scene = scenes[enter["scene"]]
    end = scene["lines"][-1]["end_s"]
    if enter.get("word"):
        from analysis.voice import _norm

        ends = [w["end_s"] for line in scene["lines"] for w in line.get("words", [])
                if _norm(w["text"]) == _norm(enter["word"])]
        if not ends:
            raise RuntimeError(f"music.enter: the word '{enter['word']}' is not said in "
                               f"the scene '{enter['scene']}'.")
        end = ends[0]
    return scene["start_s"] + end + enter.get("after_s", 0.0)


def intro_apex(timeline, music):
    """
    When the opening sound of `music["intro"]` reaches its apex and stops, in seconds of the
    video: `intro.apex.after_s` after the end of the last line of the scene `intro.apex.scene`.
    Checks that it comes before the music comes in (`music_enter`).
    """
    apex = music["intro"]["apex"]
    scenes = timeline["scenes"]
    if apex["scene"] not in scenes or not scenes[apex["scene"]]["lines"]:
        raise RuntimeError(f"music.intro.apex: no scene '{apex['scene']}' with lines.")
    scene = scenes[apex["scene"]]
    at = scene["start_s"] + scene["lines"][-1]["end_s"] + apex["after_s"]
    enter = music_enter(timeline, music)
    if at > enter:
        raise RuntimeError(f"music.intro: the apex ({at:.2f} s) comes after the music comes in "
                           f"({enter:.2f} s): lengthen the pause after the line.")
    return at


def mix_music(timeline, narration, music, lufs, true_peak=-1.5):
    """
    Put the music under the narration: rewrite `narration` (the file of `mix_narration`) in
    stereo, the voice in the middle.

    The music is `music["track"]` laid by `music_plan` and `music_bed`, for the length of the
    video. That bed is brought to the loudness of the narration (`lufs`), then follows
    `music_gain_db`, with a fade of `fade_in_s` at the start of the video and of `fade_out_s` at
    its end. With `music["intro"]`, the video opens instead on the sound of a scanner
    (`analysis.mri.mri_intro`), fading in over `fade_in_s`, speeding up and swelling to its
    apex at `intro_apex`, where it stops and its echo dies away; with `intro.plain`, the
    recording alone, low under the voice and opening up when it stops, then fading out
    (`analysis.mri.plain_intro`). Its loudness up to the apex is
    brought to `lufs`, then it follows `intro.level_db`; it is not turned down under the voice.
    The track is silent until `music_enter` (the start of the scene of its first cue, or the
    end of a word or of the last line of `music.enter.scene`), and fades in from there over
    `fade_in_s`, or over `music.enter.fade_s` when it is set. The whole is turned down if its peaks pass `true_peak` dBFS. Returns the measured
    loudness of the result.
    """
    import wave

    import numpy as np

    voice = read_audio(narration)
    n = len(voice)
    bed = music_bed(Path(music["track"]), music_plan(timeline, music), n / RATE)
    t = np.arange(n) / RATE
    gain_db = np.interp(t, np.arange(round(timeline["duration_s"] / 0.001)) * 0.001,
                        music_gain_db(timeline, music))
    fade_in = music["fade_in_s"]
    intro = music.get("intro")
    enter = 0.0
    if intro:
        enter = music_enter(timeline, music)
        apex = intro_apex(timeline, music)
        if intro.get("plain"):
            hook = timeline["scenes"][intro["apex"]["scene"]]
            voice_end = hook["start_s"] + hook["lines"][-1]["end_s"]
            shaped, level = plain_intro(apex, intro, voice_end, music["ramp_s"])
        else:
            shaped, level = mri_intro(apex, intro)
        m = min(n, shaped.size)
        body = shaped[:round(apex * RATE)]
        sound = np.zeros(n, np.float32)
        sound[:m] = shaped[:m] * 10 ** ((lufs - _loudness(np.stack([body, body], 1))
                                         + level[:m]) / 20)
        voice = voice + sound * np.clip(t / max(fade_in, 1e-6), 0, 1)
    gain = 10 ** ((lufs - _loudness(bed) + gain_db) / 20)
    enter_fade = (music.get("enter") or {}).get("fade_s", fade_in)
    gain *= np.clip((t - enter) / max(enter_fade, 1e-6), 0, 1)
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
