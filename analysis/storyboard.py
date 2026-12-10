"""Read the storyboard and resolve each shot against the project config."""
from pathlib import Path

import yaml


def load_scenes(c):
    """
    The scenes of the storyboard, in order: `{scene_id: scene}`.

    Each scene gets its `lines` normalised: `tts` defaults to `text`, `anchors`
    to none, `pauseAfterMs` to `voice.pause_ms`. An anchor that is not a word
    of its line is an error, as it could never be timed.
    """
    pause_ms = c.config.get("voice")["pause_ms"]
    story = yaml.safe_load(Path(c.config.get("storyboard")).read_text())
    scenes = {}
    for scene_id, scene in story["scenes"].items():
        lines = []
        for line in scene.get("lines") or []:
            text = " ".join(line["text"].split())
            anchors = [str(a) for a in line.get("anchors") or []]
            for anchor in anchors:
                if anchor not in text:
                    raise ValueError(f"Scene '{scene_id}': anchor '{anchor}' is not in \"{text}\".")
            lines.append({
                "text": text,
                "tts": " ".join(line.get("tts", text).split()),
                "anchors": anchors,
                "pauseAfterMs": int(line.get("pauseAfterMs", pause_ms)),
            })
        scenes[scene_id] = {**scene, "lines": lines}
    return scenes


def load_shots(c, shot=None, smoke=False):
    """
    The shots of the storyboard, in order, as resolved dicts.

    Adds to each shot its `id`, the paths of its inputs (`bundle_dir`,
    `stimulus_file`), its frame count at the configured fps, and where its
    outputs go (`clip_dir`, `shot_file`). With `shot`, only that one. With
    `smoke`, each shot is cut to `video.smoke_seconds` and its outputs go under
    `output_data/smoke/`, so a smoke run never touches the real ones.
    """
    video = c.config.get("video")
    files = c.config.get("files")
    out = Path(c.config.get("output_data_dir"))
    if smoke:
        out = out / "smoke"
    specs = {}
    for scene_id, scene in load_scenes(c).items():
        for shot_id, spec in (scene.get("shots") or {}).items():
            if shot_id in specs:
                raise ValueError(f"Shot '{shot_id}' is defined twice in the storyboard.")
            specs[shot_id] = {**spec, "story_scene": scene_id}

    shots = []
    for shot_id, spec in specs.items():
        if shot and shot_id != shot:
            continue
        duration = float(spec["duration_s"])
        if smoke:
            duration = min(duration, float(video["smoke_seconds"]))
        shots.append({
            **spec,
            "id": shot_id,
            "duration_s": duration,
            "n_frames": round(duration * video["fps"]),
            "bundle_dir": Path(files[spec["bundle"]]["output_file"]),
            "stimulus_file": Path(files[spec["stimuli"]]["output_file"]) / spec["stimulus"],
            "clip_dir": out / "clips" / shot_id,
            "shot_file": out / "shots" / f"{shot_id}.mp4",
        })
    if shot and not shots:
        raise ValueError(f"No shot named '{shot}' in the storyboard.")
    return shots
