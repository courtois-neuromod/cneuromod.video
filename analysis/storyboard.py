"""Read the storyboard and resolve each scene and its shots against the project config."""
from pathlib import Path

import yaml


def load_scenes(c):
    """
    The scenes of the storyboard, in order: `{scene_id: scene}`.

    Each scene gets its `lines` normalised: `tts` defaults to `text`, `anchors`
    to none, `pauseAfterMs` to `voice.pause_ms`. An anchor that is not a word
    of its line is an error, as it could never be timed.

    A scene with no line is silent and must say how long it lasts (`silence_s`); a scene
    with lines must not, as its length comes from its voice. `silence_s` is 0.0 for the latter.

    `leadInMs` is the silence before the first line of a scene: `voice.lead_in_ms` for the first
    scene with lines, so a player that is slow to start its sound does not cut the first word;
    0 for every other scene.
    """
    pause_ms = c.config.get("voice")["pause_ms"]
    lead_in_ms = int(c.config.get("voice").get("lead_in_ms") or 0)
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
        silence = float(scene.get("silence_s", 0))
        if lines and "silence_s" in scene:
            raise ValueError(f"Scene '{scene_id}' has lines: its length comes from its voice, "
                             "not from `silence_s`.")
        if not lines and silence <= 0:
            raise ValueError(f"Scene '{scene_id}' has no line: give its length as `silence_s`.")
        lead = lead_in_ms if lines and not any(s["lines"] for s in scenes.values()) else 0
        scenes[scene_id] = {**scene, "lines": lines, "silence_s": silence, "leadInMs": lead}
    return scenes


def load_jobs(c, scene=None, smoke=False):
    """
    The scenes of the storyboard as render jobs, in order.

    Each job is one scene of the video, drawn by its `page` (scenes/js/<page>.js; `placeholder`
    when the scene names none) for the length the timeline gives it (`analysis/timeline.py`):
    `id`, `page`, `title`, `picture`, `n_frames`, `duration_s`, `lines`, `anchors`, `shots`,
    `sprites`, `tables`, `maps`, `assets`, `music_credit` (`music.credit` when a `music.track`
    is set, else None, for the page that credits it) and `scene_file`, where its video goes.

    `tables` maps the names a scene gives its tables to the folders of the assets they name
    under `files:` (`{name: Path}`), for a page that draws a chart from them; `maps` does the
    same for the brain maps a page draws, and `assets` for any other asset (a folder, or a
    file when the asset is one). `sprites` are the still pictures of a scene, in its order:
    `{id: {label, file}}`, with `file` resolved under the asset `sprites`.

    A shot of a scene starts `offset_s` into the scene (default 0), or with line `from_line`
    of its narration (counted from 1), and lasts `duration_s` (default: to the end of the
    scene). Each is resolved with the paths of its inputs (`bundle_dir`, or None for a shot
    that shows the stimulus alone; `stimulus_file`), its frame count and its `clip_dir`.

    With `scene`, only that one. With `smoke`, each scene is cut to `video.smoke_seconds` and
    outputs go under `output_data/smoke/`, so a smoke run never touches the real ones; a shot
    that starts after the cut has no frame.
    """
    from analysis.timeline import load_timeline

    video = c.config.get("video")
    fps = video["fps"]
    files = c.config.get("files")
    music = c.config.get("music")
    music_credit = music.get("credit") if music.get("track") else None
    out = Path(c.config.get("output_data_dir"))
    if smoke:
        out = out / "smoke"
    timeline = load_timeline(c)
    jobs, seen = [], set()
    for scene_id, spec in load_scenes(c).items():
        timed = timeline["scenes"][scene_id]
        n_frames = timed["n_frames"]
        if smoke:
            n_frames = min(n_frames, round(float(video["smoke_seconds"]) * fps))
        shots = {}
        for shot_id, shot in (spec.get("shots") or {}).items():
            if shot_id in seen:
                raise ValueError(f"Shot '{shot_id}' is defined twice in the storyboard.")
            seen.add(shot_id)
            if "from_line" in shot:
                if "offset_s" in shot:
                    raise ValueError(f"Shot '{shot_id}' has both `from_line` and `offset_s`.")
                number = int(shot["from_line"])
                if not 1 <= number <= len(timed["lines"]):
                    raise ValueError(f"Shot '{shot_id}': scene '{scene_id}' has no line {number}.")
                offset = round(float(timed["lines"][number - 1]["start_s"]) * fps)
            else:
                offset = round(float(shot.get("offset_s", 0)) * fps)
            length = (round(float(shot["duration_s"]) * fps) if "duration_s" in shot
                      else timed["n_frames"] - offset)
            if offset + length > timed["n_frames"]:
                raise ValueError(f"Shot '{shot_id}' ends after its scene '{scene_id}' "
                                 f"({(offset + length) / fps:.2f} s > {timed['duration_s']:.2f} s).")
            shot_frames = max(0, min(length, n_frames - offset))
            shots[shot_id] = {
                **shot,
                "id": shot_id,
                "offset_s": offset / fps,
                "duration_s": shot_frames / fps,
                "n_frames": shot_frames,
                "bundle_dir": Path(files[shot["bundle"]]["output_file"]) if shot.get("bundle") else None,
                "stimulus_file": Path(files[shot["stimuli"]]["output_file"]) / shot["stimulus"],
                "clip_dir": out / "clips" / shot_id,
            }
        if scene and scene_id != scene:
            continue
        jobs.append({
            "id": scene_id,
            "page": spec.get("page", "placeholder"),
            "title": spec.get("title", scene_id),
            "picture": " ".join(str(spec.get("picture", "")).split()),
            "n_frames": n_frames,
            "duration_s": n_frames / fps,
            "lines": timed["lines"],
            "anchors": timed["anchors"],
            "shots": shots,
            "tables": {name: Path(files[asset]["output_file"])
                       for name, asset in (spec.get("tables") or {}).items()},
            "maps": {name: Path(files[asset]["output_file"])
                     for name, asset in (spec.get("maps") or {}).items()},
            "assets": {name: Path(files[asset]["output_file"])
                       for name, asset in (spec.get("assets") or {}).items()},
            "sprites": {sprite_id: {**sprite, "file": Path(files["sprites"]["output_file"]) / sprite["file"]}
                        for sprite_id, sprite in (spec.get("sprites") or {}).items()},
            "music_credit": music_credit,
            "scene_file": out / "scenes" / f"{scene_id}.mp4",
        })
    if scene and not jobs:
        raise ValueError(f"No scene named '{scene}' in the storyboard.")
    return jobs
