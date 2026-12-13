"""The timeline of the video: when each scene starts, how long it lasts, when each anchor falls.

Everything comes from the voice files (`output_data/voice/<scene>.json`, see `analysis/voice.py`),
never from a typed duration: swapping the scratch voice for the recording retimes the video.
A scene lasts its voice rounded up to a whole frame, and scenes follow each other with no gap,
so scene starts are exact frame counts and the sound cannot drift from the picture.
"""
import json
import math
from pathlib import Path

from analysis.voice import scene_none, scene_settings, script_sha


def scene_voice(scene_id, scene, voice, voice_dir):
    """
    The voice file of a scene, checked against the storyboard.

    Raises when the file was made from other lines or other voice settings than the current
    ones, a stand-in scratch voice whose scene now has a recording included. Returns `None`
    when there is no file.
    """
    path = Path(voice_dir) / f"{scene_id}.json"
    if not path.is_file():
        return None
    content = json.loads(path.read_text())
    if content["script_sha"] != script_sha(scene, scene_settings(scene_id, scene, voice)):
        raise RuntimeError(
            f"{path} was made from another script or voice setting than the current one "
            "(or the scene has been recorded since): run `invoke clean-voice` then "
            "`invoke run-voice`.")
    return content


def build_timeline(scenes, voice, voice_dir, fps):
    """
    The timeline, from the voice files; from reading speed when no voice file exists at all.

    Returns `{fps, backend, n_frames, duration_s, scenes: {id: {...}}}`; `backend` names the
    scenes voiced by the fallback, if any. Per scene: `start_frame`,
    `n_frames`, `start_s`, `duration_s`, `audio` (path of its wav, or None), `lines` (with their
    words) and `anchors`, the anchors of all its lines as `[{word, t_s}]`. Times inside a scene
    count from the start of that scene.
    """
    found = {sid: scene_voice(sid, scene, voice, voice_dir) for sid, scene in scenes.items()}
    missing = [sid for sid, content in found.items() if content is None]
    estimated = len(missing) == len(scenes)
    if missing and not estimated:
        raise RuntimeError(f"No voice file for: {', '.join(missing)}. Run `invoke run-voice`.")
    out, frame = {}, 0
    for scene_id, scene in scenes.items():
        if estimated:
            lines, duration, _ = scene_none(scene, voice)
            audio = None
        else:
            content = found[scene_id]
            lines, duration = content["lines"], content["duration_s"]
            audio = str(Path(voice_dir) / content["audio"]) if content["audio"] else None
        n_frames = math.ceil(duration * fps - 1e-6)
        out[scene_id] = {
            "start_frame": frame,
            "n_frames": n_frames,
            "start_s": frame / fps,
            "duration_s": n_frames / fps,
            "audio": audio,
            "lines": lines,
            "anchors": [a for line in lines for a in line["anchors"]],
        }
        frame += n_frames
    backend = "estimate" if estimated else voice["backend"]
    stand_ins = [] if estimated else [
        sid for sid, content in found.items() if scenes[sid]["lines"] and content["backend"] != backend]
    if stand_ins:
        backend += f", {found[stand_ins[0]]['backend']} for {', '.join(stand_ins)}"
    return {"fps": fps, "backend": backend,
            "n_frames": frame, "duration_s": frame / fps, "scenes": out}


def load_timeline(c):
    """The timeline of the project `c` (see `build_timeline`)."""
    from analysis.storyboard import load_scenes

    voice = c.config.get("voice")
    return build_timeline(load_scenes(c), voice, voice["output_dir"], c.config.get("video")["fps"])
