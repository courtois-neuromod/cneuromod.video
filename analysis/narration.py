"""Narration recordings: the take of each scene, cut out of the narrator's raw recordings.

The raw recordings hold chatter, silence and more than one take or scene per file. The cut list
of invoke.yaml (`narration.cuts`) names, per scene, the segments that make its narration: a
file and rough start and end times, which only have to fall in the silence around the read.
Each segment is read through a high-pass filter, cut where the recording is quietest near its
times and faded at both ends; the segments of a scene are joined with a silence between them,
and the scene is brought to a common speech level, under a peak ceiling. Nothing else is done
to the sound: no denoiser, no compressor.

The cut is then heard with faster-whisper and compared with the script of the scene, as a check
that no cut ate the read.
"""
import difflib

from analysis.voice import RATE, _norm, hear, read_audio

HIGHPASS_HZ = 70       # removes the rumble under the voice
SNAP_S = 0.4           # a cut moves at most this far from its typed time
WINDOW_S = 0.05        # length of the quiet stretch a cut is put in
FADE_S = 0.01
PEAK = 10 ** (-1 / 20)  # ceiling of the samples of a scene
FRAME_S = 0.05         # frames the speech level is measured on
SPEECH_RANGE_DB = 25   # a frame is speech when within this of the loud frames
EDGE_DB = 20           # the ends of a cut must be this far under the speech level
EDGE_WORDS = 3         # one of the first and one of the last words must be heard


def _db(amplitude):
    import numpy as np

    return 20 * np.log10(np.maximum(amplitude, 1e-9))


def read_recording(path):
    """Mono float32 samples of the audio track of a recording, high-passed, at `RATE`."""
    return read_audio(path, audio_filter=f"highpass=f={HIGHPASS_HZ}")


def quietest(samples, t, rate=RATE):
    """
    The time near `t` (within `SNAP_S`) to cut `samples` at: the middle of a `WINDOW_S` stretch
    about as quiet as the quietest one (within 3 dB of its power), the closest to `t` of those.
    """
    import numpy as np

    n = int(WINDOW_S * rate)
    lo = max(0, int((t - SNAP_S) * rate))
    hi = min(len(samples), int((t + SNAP_S) * rate))
    if hi - lo <= n:
        return min(max(t, 0.0), len(samples) / rate)
    power = np.convolve(samples[lo:hi].astype(np.float64) ** 2, np.ones(n) / n, mode="valid")
    quiet = np.flatnonzero(power <= 2 * power.min() + 1e-12)
    centres = (lo + quiet + n // 2) / rate
    return float(centres[np.argmin(np.abs(centres - t))])


def cut_segment(samples, start_s, end_s, rate=RATE):
    """
    `samples` from `start_s` to `end_s`, each moved to the quiet stretch near it, faded in and
    out. Returns `(cut, start_s, end_s)` with the times the cut was made at.
    """
    import numpy as np

    start, end = quietest(samples, start_s, rate), quietest(samples, end_s, rate)
    if end - start <= 2 * FADE_S:
        raise ValueError(f"nothing between {start_s} and {end_s} s")
    cut = samples[int(start * rate):int(end * rate)].copy()
    n = int(FADE_S * rate)
    ramp = np.linspace(0.0, 1.0, n, dtype=np.float32)
    cut[:n] *= ramp
    cut[-n:] *= ramp[::-1]
    return cut, start, end


def _frames(samples, rate=RATE):
    """RMS of each `FRAME_S` frame of `samples`."""
    import numpy as np

    n = int(FRAME_S * rate)
    whole = samples[:len(samples) // n * n].astype(np.float64).reshape(-1, n)
    return np.sqrt((whole ** 2).mean(axis=1))


def speech_level(samples, rate=RATE):
    """
    Level of the speech of `samples`, in dBFS: the RMS over the frames that are speech, those
    within `SPEECH_RANGE_DB` of the loud frames (the 95th percentile of the frames' RMS).
    """
    import numpy as np

    rms = _frames(samples, rate)
    if not rms.size or rms.max() <= 0:
        raise ValueError("the audio is silent")
    speech = rms[_db(rms) > _db(np.percentile(rms, 95)) - SPEECH_RANGE_DB]
    return float(_db(np.sqrt((speech ** 2).mean())))


def level(samples, target_dbfs):
    """
    `samples` with the gain that brings their speech to `target_dbfs`, or less gain when that
    would take a sample over `PEAK`. Returns `(samples, gain in dB)`.
    """
    import numpy as np

    gain = 10 ** ((target_dbfs - speech_level(samples)) / 20)
    gain = min(gain, PEAK / float(np.abs(samples).max()))
    return samples * np.float32(gain), float(_db(gain))


def compare(scene, heard):
    """
    The words `heard` in a cut against the script of `scene`, in its spoken form (`tts`) or as
    written (`text`), whichever is closer to what was heard: whisper writes "183" where the
    spoken form has "one hundred and eighty-three". Words are compared without case or
    punctuation.

    Returns `{missing, extra, edges}`: the scripted words not heard, the heard words not in the
    script, and whether one of the first `EDGE_WORDS` words and one of the last were heard, in
    either form.
    """
    b = [w for w in heard if _norm(w)]
    best, edges = None, False
    for form in ("tts", "text"):
        words = [w for line in scene["lines"] for w in line[form].split()]
        matcher = difflib.SequenceMatcher(None, [_norm(w) for w in words], [_norm(w) for w in b],
                                          autojunk=False)
        found = {i + k for i, _, n in matcher.get_matching_blocks() for k in range(n)}
        missing = [w for i, w in enumerate(words) if i not in found]
        there = {j + k for _, j, n in matcher.get_matching_blocks() for k in range(n)}
        extra = [w for j, w in enumerate(b) if j not in there]
        last = len(words) - 1
        edges = edges or (any(i in found for i in range(EDGE_WORDS))
                          and any(last - i in found for i in range(EDGE_WORDS)))
        if best is None or len(missing) + len(extra) < len(best[0]) + len(best[1]):
            best = (missing, extra)
    return {"missing": best[0], "extra": best[1], "edges": edges}


def make_scene(scene, segments, source_dir, target_dbfs, gap_ms, whisper_model, recordings=None):
    """
    The narration of one scene from its `segments` (`[{file, start_s, end_s}]`, files under
    `source_dir`), joined with `gap_ms` of silence and levelled to `target_dbfs`.

    `recordings` is a dict that keeps the files already read, so a file that holds several
    scenes is decoded once.

    Returns `(samples, report)`. The report has the segments as cut (`file`, `start_s`,
    `end_s`), `duration_s`, `gain_db`, `peak_dbfs`, the comparison with the script (`missing`,
    `extra`) and `problems`, a list of sentences, empty when the cut passes: a cut that starts
    or ends in sound (its first or last `WINDOW_S` less than `EDGE_DB` under the speech), or a
    read of which none of the first or of the last words is heard.
    """
    from pathlib import Path

    import numpy as np

    recordings = {} if recordings is None else recordings
    parts, cuts, problems = [], [], []
    gap = np.zeros(int(gap_ms / 1000 * RATE), np.float32)
    n = int(WINDOW_S * RATE)
    for k, segment in enumerate(segments):
        name = segment["file"]
        if name not in recordings:
            recordings[name] = read_recording(Path(source_dir) / name)
        raw = recordings[name]
        cut, start, end = cut_segment(raw, float(segment["start_s"]), float(segment["end_s"]))
        speech = speech_level(cut)
        for label, t in (("starts", start), ("ends", end)):
            at = int(t * RATE)
            edge = raw[max(0, at - n // 2):at + n // 2]
            edge_db = float(_db(np.sqrt((edge.astype(np.float64) ** 2).mean())))
            if edge_db > speech - EDGE_DB:
                problems.append(f"{name} {label} in sound at {t:.2f} s "
                                f"({edge_db:.0f} dBFS, speech at {speech:.0f})")
        parts += ([gap] if k else []) + [cut]
        cuts.append({"file": name, "start_s": round(start, 3), "end_s": round(end, 3)})
    samples, gain_db = level(np.concatenate(parts), target_dbfs)
    words = compare(scene, [w for w, _, _ in hear(samples, whisper_model)])
    if not words["edges"]:
        problems.append("the first or the last words of the scene are not heard")
    report = {
        "segments": cuts,
        "duration_s": round(len(samples) / RATE, 3),
        "gain_db": round(gain_db, 1),
        "peak_dbfs": round(float(_db(np.abs(samples).max())), 1),
        "missing": words["missing"],
        "extra": words["extra"],
        "problems": problems,
    }
    return samples, report
