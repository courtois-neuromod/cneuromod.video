"""Narration: its length before any audio exists, then the voice of each scene with word timings.

Three backends make the voice of a scene (`voice.backend` in invoke.yaml):

- `edge`: a scratch voice from edge-tts (Microsoft's online voices; the text of the script is
  sent to that service). Each line is synthesised on its own, trimmed of its silences, and the
  lines are joined with the pause that follows each.
- `recorded`: the narrator's file for the scene (`voice.recorded_dir/<scene>.*`, cut from the
  raw recordings by `analysis/narration.py`), trimmed of its silences, followed by the pause of
  its last line. The pauses between its lines are the narrator's. A scene with no recording
  stops the run, unless `voice.fallback` is `edge`: that scene then gets the scratch voice,
  brought to the speech level of the recordings, until its recording exists.
- `none`: no audio. Words are timed from reading speed, so the picture can be built and timed
  before any voice exists.

For `edge` and `recorded` the time of every word comes from faster-whisper (word timestamps),
aligned to the script: a word whisper heard as written takes its time, the words between two
such words share the time between them in proportion to their length. Captions (`text`) are
timed from the spoken form (`tts`) the same way, so "183" spans "one hundred and eighty-three".
"""
import difflib
import hashlib
import json
import re
import subprocess
import wave
from pathlib import Path

RATE = 48000          # sample rate of every voice file
WHISPER_RATE = 16000
SILENCE = 10 ** (-45 / 20)   # amplitude under which a sample is silence when trimming
TRIM_MARGIN_S = 0.03


def count_words(text):
    """Words of a spoken line; a hyphenated number counts for each of its parts."""
    return len(re.findall(r"[^\W_]+(?:'[^\W_]+)?", text))


def estimate_scenes(scenes, words_per_minute):
    """
    Length of each scene from reading speed: the words of the spoken form
    (`tts`) at `words_per_minute`, plus the pause after each line and the scene's
    `leadInMs`; for a scene with no line, its `silence_s`.

    Returns one dict per scene: `id`, `title`, `words`, `seconds`, `target_s`.
    """
    rows = []
    for scene_id, scene in scenes.items():
        words = sum(count_words(line["tts"]) for line in scene["lines"])
        pauses = sum(line["pauseAfterMs"] for line in scene["lines"]) / 1000
        rows.append({
            "id": scene_id,
            "title": scene.get("title", scene_id),
            "words": words,
            "seconds": (words * 60 / words_per_minute + pauses + scene.get("silence_s", 0.0)
                        + scene.get("leadInMs", 0) / 1000),
            "target_s": scene.get("target_s"),
        })
    return rows


def format_clock(seconds):
    return f"{int(seconds // 60)}:{int(round(seconds % 60)):02d}"


# --------------------------------------------------------------------------- #
# Word timing
# --------------------------------------------------------------------------- #
def _norm(word):
    return re.sub(r"[\W_]", "", word.lower())


def spread(words, t0, t1):
    """`[(start, end)]` sharing [t0, t1] among `words` in proportion to their length."""
    sizes = [max(1, len(_norm(w))) for w in words]
    total = sum(sizes)
    out, t = [], t0
    for size in sizes:
        end = t + (t1 - t0) * size / total
        out.append((t, end))
        t = end
    return out


def align_words(words, heard, t0, t1):
    """
    Time every word of `words` from `heard`, a list of `(word, start, end)` within [t0, t1].

    Words found in `heard` in the same order (compared without case or punctuation) take the
    heard times. Each run of words not found shares the time between the timed words around it
    (or the ends of [t0, t1]). Returns `[(start, end)]`, never going back in time.
    """
    a = [_norm(w) for w in words]
    b = [_norm(h[0]) for h in heard]
    times = [None] * len(words)
    for i, j, n in difflib.SequenceMatcher(None, a, b, autojunk=False).get_matching_blocks():
        for k in range(n):
            times[i + k] = (float(heard[j + k][1]), float(heard[j + k][2]))
    i = 0
    while i < len(words):
        if times[i] is not None:
            i += 1
            continue
        j = i
        while j < len(words) and times[j] is None:
            j += 1
        left = times[i - 1][1] if i else t0
        right = times[j][0] if j < len(words) else t1
        times[i:j] = spread(words[i:j], left, max(left, right))
        i = j
    out, floor = [], t0
    for start, end in times:
        start = min(max(start, floor), t1)
        end = min(max(end, start), t1)
        out.append((start, end))
        floor = start
    return out


def find_anchor(anchor, words):
    """Index of the first of `words` that is `anchor` (or holds it), ignoring punctuation."""
    key = _norm(anchor)
    for exact in (True, False):
        for i, word in enumerate(words):
            if (_norm(word) == key) if exact else (key in _norm(word)):
                return i
    raise ValueError(f"anchor '{anchor}' is not a word of: {' '.join(words)}")


def time_line(line, heard, t0, t1):
    """
    One line of the voice file: the caption words of `line` with their times.

    `heard` times the spoken form over [t0, t1] (`None`: no audio, words share the span). The
    caption words are then timed from the spoken words.
    """
    spoken = line["tts"].split()
    spoken_times = spread(spoken, t0, t1) if heard is None else align_words(spoken, heard, t0, t1)
    caption = line["text"].split()
    times = align_words(caption, [(w, s, e) for w, (s, e) in zip(spoken, spoken_times)], t0, t1)
    words = [{"text": w, "start_s": round(s, 3), "end_s": round(e, 3)}
             for w, (s, e) in zip(caption, times)]
    return {
        "text": line["text"],
        "tts": line["tts"],
        "start_s": round(t0, 3),
        "end_s": round(t1, 3),
        "pause_after_s": line["pauseAfterMs"] / 1000,
        "words": words,
        "anchors": [{"word": a, "t_s": words[find_anchor(a, caption)]["start_s"]}
                    for a in line["anchors"]],
    }


# --------------------------------------------------------------------------- #
# Audio
# --------------------------------------------------------------------------- #
def read_audio(path, rate=RATE, audio_filter=None):
    """
    Mono float32 samples of the audio of any file ffmpeg reads, at `rate`, through the ffmpeg
    audio filter `audio_filter` when one is given. A video track is ignored.
    """
    import numpy as np

    raw = subprocess.run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-i", str(path), "-vn",
        *(["-af", audio_filter] if audio_filter else []),
        "-f", "f32le", "-ac", "1", "-ar", str(rate), "-",
    ], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).copy()


def write_wav(path, samples, rate=RATE):
    """Mono 16-bit WAV."""
    import numpy as np

    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    pcm = (np.clip(samples, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(rate)
        f.writeframes(pcm.tobytes())


def trim_silence(samples, rate=RATE):
    """`samples` without the silence before the first sound and after the last."""
    import numpy as np

    loud = np.flatnonzero(np.abs(samples) > SILENCE)
    if not loud.size:
        raise ValueError("the audio is silent")
    margin = int(TRIM_MARGIN_S * rate)
    return samples[max(0, loud[0] - margin):loud[-1] + margin + 1]


def synth_edge(text, voice, rate, path, tries=4):
    """
    Synthesise `text` with edge-tts into `path` (mp3). The service drops a connection now and
    then, so a failed request is tried again, `tries` times in all, after a growing wait.
    """
    import asyncio
    import time

    import edge_tts

    for attempt in range(1, tries + 1):
        try:
            asyncio.run(edge_tts.Communicate(text, voice, rate=rate).save(str(path)))
            return
        except edge_tts.exceptions.EdgeTTSException:
            if attempt == tries:
                raise
            time.sleep(3 * attempt)


_MODELS = {}


def hear(samples, model_name, rate=RATE):
    """Words faster-whisper hears in `samples`: `[(word, start_s, end_s)]`."""
    import numpy as np
    from faster_whisper import WhisperModel

    if model_name not in _MODELS:
        _MODELS[model_name] = WhisperModel(model_name, device="cpu", compute_type="int8")
    # The samples are passed as an array at whisper's rate: ffmpeg does the decoding here, and
    # linear resampling is enough for recognition.
    n = int(len(samples) * WHISPER_RATE / rate)
    audio = np.interp(np.arange(n) * rate / WHISPER_RATE, np.arange(len(samples)), samples)
    segments, _ = _MODELS[model_name].transcribe(
        audio.astype(np.float32), word_timestamps=True, beam_size=5, language="en")
    return [(w.word.strip(), w.start, w.end) for s in segments for w in s.words]


# --------------------------------------------------------------------------- #
# Scenes
# --------------------------------------------------------------------------- #
_SETTINGS = {
    "edge": ("edge_voice", "edge_rate", "whisper_model"),
    "recorded": ("whisper_model",),
    "none": ("words_per_minute",),
}


def recording(scene_id, voice):
    """The narrator's files for a scene, `voice.recorded_dir/<scene>.*` (one, when recorded)."""
    return sorted(p for p in Path(voice["recorded_dir"]).glob(f"{scene_id}.*") if p.is_file())


def scene_settings(scene_id, scene, voice):
    """
    The voice settings as they apply to one scene: `voice`, with the backend `voice.fallback`
    when the backend is `recorded`, the scene has lines and no recording, and a fallback is set.
    The fingerprint of the scene follows, so its voice file stops the run once it is recorded.
    """
    fallback = voice.get("fallback")
    if voice["backend"] != "recorded" or not fallback or not scene["lines"]:
        return voice
    if fallback != "edge":
        raise ValueError(f"voice.fallback must be edge or null, not '{fallback}'")
    return voice if recording(scene_id, voice) else {**voice, "backend": fallback}


def script_sha(scene, voice):
    """
    Fingerprint of what a scene's voice file depends on: its lines and the voice settings,
    its `leadInMs` when it has one, and for a scene with no line, its `silence_s`.
    """
    backend = voice["backend"]
    if backend not in _SETTINGS:
        raise ValueError(f"voice.backend must be edge, recorded or none, not '{backend}'")
    settings = {"backend": backend, **{k: voice.get(k) for k in _SETTINGS[backend]}}
    payload = [settings, [[line["text"], line["tts"], line["pauseAfterMs"], line["anchors"]]
                          for line in scene["lines"]]]
    if scene.get("silence_s"):
        payload.append(scene["silence_s"])
    if scene.get("leadInMs"):
        payload.append({"leadInMs": scene["leadInMs"]})
    return hashlib.sha1(json.dumps(payload, sort_keys=True).encode()).hexdigest()[:12]


def shift_lines(lines, dt):
    """`lines` (of `time_line`) with every time, of a line, a word or an anchor, moved by `dt`."""
    def move(t):
        return round(t + dt, 3)
    return [{**line, "start_s": move(line["start_s"]), "end_s": move(line["end_s"]),
             "words": [{**w, "start_s": move(w["start_s"]), "end_s": move(w["end_s"])}
                       for w in line["words"]],
             "anchors": [{**a, "t_s": move(a["t_s"])} for a in line["anchors"]]}
            for line in lines]


def scene_none(scene, voice):
    """
    Lines timed from reading speed: `(lines, scene length, None)`, after the scene's
    `leadInMs`. A scene with no line lasts its `silence_s`.
    """
    lines, t = [], scene.get("leadInMs", 0) / 1000
    for line in scene["lines"]:
        length = count_words(line["tts"]) * 60 / voice["words_per_minute"]
        lines.append(time_line(line, None, t, t + length))
        t += length + line["pauseAfterMs"] / 1000
    return lines, t + scene.get("silence_s", 0.0), None


def _scene_edge(scene, voice, work_dir):
    import numpy as np

    work_dir.mkdir(parents=True, exist_ok=True)
    lines, parts, t = [], [], 0.0
    for k, line in enumerate(scene["lines"]):
        mp3 = work_dir / f"line{k:02d}.mp3"
        synth_edge(line["tts"], voice["edge_voice"], voice.get("edge_rate") or "+0%", mp3)
        samples = trim_silence(read_audio(mp3))
        mp3.unlink()
        length = len(samples) / RATE
        heard = [(w, s + t, e + t) for w, s, e in hear(samples, voice["whisper_model"])]
        lines.append(time_line(line, heard, t, t + length))
        pause = np.zeros(int(line["pauseAfterMs"] / 1000 * RATE), np.float32)
        parts += [samples, pause]
        t += (len(samples) + len(pause)) / RATE
    work_dir.rmdir()
    return lines, t, np.concatenate(parts)


def _scene_recorded(scene_id, scene, voice):
    import numpy as np

    files = recording(scene_id, voice)
    if len(files) != 1:
        raise FileNotFoundError(
            f"{voice['recorded_dir']}: expected one recording named {scene_id}.*, found "
            f"{len(files)} (`voice.fallback: edge` gives a scene with none the scratch voice)")
    samples = trim_silence(read_audio(files[0]))
    length = len(samples) / RATE
    heard = hear(samples, voice["whisper_model"])
    # Time all the words of the scene at once, then cut them back into lines.
    spoken = [w for line in scene["lines"] for w in line["tts"].split()]
    times = align_words(spoken, heard, 0.0, length)
    lines, k = [], 0
    for line in scene["lines"]:
        n = len(line["tts"].split())
        t0, t1 = times[k][0], times[k + n - 1][1]
        lines.append(time_line(
            line, [(w, s, e) for w, (s, e) in zip(spoken[k:k + n], times[k:k + n])], t0, t1))
        k += n
    tail = scene["lines"][-1]["pauseAfterMs"] / 1000
    samples = np.concatenate([samples, np.zeros(int(tail * RATE), np.float32)])
    return lines, len(samples) / RATE, samples


def make_scene(scene_id, scene, voice, voice_dir, level_dbfs=None):
    """
    Build the voice of one scene: `voice_dir/<scene>.json` (lines, words and anchors with their
    times, scene length) and, unless the backend is `none`, `voice_dir/<scene>.wav`.

    The backend written in the file is the one that made it (`scene_settings`). A scratch voice
    that stands in for a missing recording has its speech brought to `level_dbfs`, when given.

    A scene with no line gets no line and, as its sound, silence for its `silence_s`,
    whatever the backend. A scene with a `leadInMs` (the first one with lines, see
    `load_scenes`) starts with that much silence, and the times of its lines count it.
    """
    voice_dir = Path(voice_dir)
    stand_in = voice["backend"]
    voice = scene_settings(scene_id, scene, voice)
    sha = script_sha(scene, voice)
    backend = voice["backend"]
    stand_in = backend != stand_in
    if backend == "none" or not scene["lines"]:
        lines, duration, samples = scene_none(scene, voice)
        if backend != "none":
            import numpy as np
            samples = np.zeros(round(duration * RATE), np.float32)
    elif backend == "edge":
        lines, duration, samples = _scene_edge(scene, voice, voice_dir / f".{scene_id}")
        if stand_in and level_dbfs is not None:
            from analysis.narration import level
            samples, _ = level(samples, level_dbfs)
    else:
        lines, duration, samples = _scene_recorded(scene_id, scene, voice)
    if backend != "none" and scene["lines"] and scene.get("leadInMs"):
        import numpy as np
        lead = scene["leadInMs"] / 1000
        samples = np.concatenate([np.zeros(round(lead * RATE), np.float32), samples])
        duration += lead
        lines = shift_lines(lines, lead)
    voice_dir.mkdir(parents=True, exist_ok=True)
    wav = voice_dir / f"{scene_id}.wav"
    if samples is None:
        wav.unlink(missing_ok=True)
    else:
        write_wav(wav, samples)
    content = {"scene": scene_id, "backend": backend, "script_sha": sha,
               "audio": wav.name if samples is not None else None,
               "duration_s": round(duration, 3), "lines": lines}
    (voice_dir / f"{scene_id}.json").write_text(json.dumps(content, indent=1) + "\n")
    return content
