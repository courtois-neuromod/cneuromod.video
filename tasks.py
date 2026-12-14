from pathlib import Path

from invoke import task


# --------------------------------------------------------------------------- #
# Fetch
# --------------------------------------------------------------------------- #
@task(help={
    "source": "Path to the full friends.dash bundle to symlink (default: the one in invoke.yaml).",
    "copy": "Copy the source data instead of symlinking it.",
})
def fetch_friends_bundle(c, source=None, copy=False):
    """
    Link the full Friends dashboard bundle (brain, physio, events, atlas).
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "friends_bundle", source=source, copy=copy)

@task(help={
    "source": "Path to the Friends stimuli folder to symlink (default: the one in invoke.yaml).",
    "copy": "Copy the source data instead of symlinking it.",
})
def fetch_friends_stimuli(c, source=None, copy=False):
    """
    Link the original Friends stimulus files (.mkv).
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "friends_stimuli", source=source, copy=copy)

@task(help={
    "source": "Path to the movie10 stimuli folder to symlink (default: the one in invoke.yaml).",
    "copy": "Copy the source data instead of symlinking it.",
})
def fetch_movie10_stimuli(c, source=None, copy=False):
    """
    Link the original movie10 stimulus files (.mkv).
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "movie10_stimuli", source=source, copy=copy)

@task(help={
    "source": "Path to the ood stimuli folder to symlink (default: the one in invoke.yaml).",
    "copy": "Copy the source data instead of symlinking it.",
})
def fetch_ood_stimuli(c, source=None, copy=False):
    """
    Link the original ood stimulus files (.mkv).
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "ood_stimuli", source=source, copy=copy)

@task(help={
    "source": "Path to the full shinobi.dash bundle to symlink (default: the one in invoke.yaml).",
    "copy": "Copy the source data instead of symlinking it.",
})
def fetch_shinobi_bundle(c, source=None, copy=False):
    """
    Link the full Shinobi dashboard bundle (brain, events, buttons, atlas, gameplay videos).
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "shinobi_bundle", source=source, copy=copy)

@task(help={
    "source": "Path to the full mario.dash bundle to symlink (default: the one in invoke.yaml).",
    "copy": "Copy the source data instead of symlinking it.",
})
def fetch_mario_bundle(c, source=None, copy=False):
    """
    Link the full Mario dashboard bundle (brain, events, buttons, atlas, gameplay videos).
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "mario_bundle", source=source, copy=copy)

@task(help={
    "source": "Path to the full mariostars.dash bundle to symlink (default: the one in invoke.yaml).",
    "copy": "Copy the source data instead of symlinking it.",
})
def fetch_mariostars_bundle(c, source=None, copy=False):
    """
    Link the full mariostars dashboard bundle (brain, events, buttons, atlas, gameplay videos).
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "mariostars_bundle", source=source, copy=copy)

@task(help={
    "source": "Path to the full mario3.dash bundle to symlink (default: the one in invoke.yaml).",
    "copy": "Copy the source data instead of symlinking it.",
})
def fetch_mario3_bundle(c, source=None, copy=False):
    """
    Link the full mario3 dashboard bundle (brain, events, buttons, atlas, gameplay videos).
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "mario3_bundle", source=source, copy=copy)

@task(help={
    "source": "Path to the site built by floc.dash to symlink (default: the one in invoke.yaml).",
    "copy": "Copy the source data instead of symlinking it.",
})
def fetch_floc_site(c, source=None, copy=False):
    """
    Link the site of the fLoc page of the dashboard (surface montage and areas per entry).
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "floc_site", source=source, copy=copy)

@task(help={
    "source": "Path to the site built by things.dash to symlink (default: the one in invoke.yaml).",
    "copy": "Copy the source data instead of symlinking it.",
})
def fetch_things_site(c, source=None, copy=False):
    """
    Link the site of the THINGS page of the dashboard (surface, areas, rankings, concept pictures).
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "things_site", source=source, copy=copy)

@task(help={
    "source": "Path to the output_data of dataset_comparison to symlink (default: the one in invoke.yaml).",
    "copy": "Copy the source data instead of symlinking it.",
})
def fetch_comparison_tables(c, source=None, copy=False):
    """
    Link the tables of the dataset comparison (Figure 1 of the paper).
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "comparison_tables", source=source, copy=copy)

@task(help={
    "source": "Path to the output_data of cneuromod.all.statistics to symlink (default: the one in invoke.yaml).",
    "copy": "Copy the source data instead of symlinking it.",
})
def fetch_cneuromod_tables(c, source=None, copy=False):
    """
    Link the CNeuroMod statistics tables (hours per dataset).
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "cneuromod_tables", source=source, copy=copy)

@task(help={
    "source": "Path to the content of the cneuromod.ca site to symlink (default: the one in invoke.yaml).",
    "copy": "Copy the source data instead of symlinking it.",
})
def fetch_logos(c, source=None, copy=False):
    """
    Link the content of the cneuromod.ca site, which holds the logos of the credits.
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "logos", source=source, copy=copy)

@task(help={
    "source": "Path to the recording of the scanner (default: the one in invoke.yaml).",
    "link": "Link the recording instead of copying it.",
})
def fetch_scanner(c, source=None, link=False):
    """
    Copy the recording of the scanner running the BOLD sequence of CNeuroMod (CC0, by the
    CNeuroMod team; `files.scanner` in invoke.yaml), heard in the opening (`music.intro`).
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "scanner", source=source, copy=not link)

@task
def fetch_music(c):
    """
    Download the track of the music bed (`files.music` in invoke.yaml) to
    `source_data/music/`. Skipped when the file exists.
    """
    from airoh.acquisition import fetch_data
    fetch_data(c, "music")

def _write_pictures(c, asset, source=None, mark="🖼️ "):
    """
    Write the files of the asset `asset`, as listed under its name in
    invoke.yaml: each taken from the slide deck of the asset (a zip), copied
    from a path or downloaded from a `url`, and cropped when the entry says so.
    """
    import shutil
    import subprocess
    import urllib.request
    import zipfile

    entry = c.config.get("files")[asset]
    deck = Path(source or entry["source"]).expanduser()
    out = Path(entry["output_file"])
    out.mkdir(parents=True, exist_ok=True)
    for name, spec in c.config.get(asset).items():
        target = out / name
        if "member" in spec:
            with zipfile.ZipFile(deck) as archive:
                target.write_bytes(archive.read(spec["member"]))
        elif "url" in spec:
            request = urllib.request.Request(spec["url"], headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(request, timeout=60) as answer:
                target.write_bytes(answer.read())
        else:
            shutil.copyfile(Path(spec["source"]).expanduser(), target)
        if spec.get("crop"):
            whole = target.with_suffix(".whole.png")
            target.replace(whole)
            try:
                subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(whole),
                                "-vf", f"crop={spec['crop']}", str(target)], check=True)
            finally:
                whole.unlink()
        print(f"{mark} {target}")

@task(help={"source": "Path to the slide deck the pictures are taken from (default: the one in invoke.yaml)."})
def fetch_sprites(c, source=None):
    """
    Write the pictures of the game characters, `source_data/sprites/<file>`:
    each file of `sprites:` in invoke.yaml, taken from the slide deck (a zip)
    or copied from a path, and cropped when the entry says so. Always rewritten.
    """
    _write_pictures(c, "sprites", source=source, mark="🍄")

@task(help={"source": "Path to the slide deck the backdrop is taken from (default: the one in invoke.yaml)."})
def fetch_title_art(c, source=None):
    """
    Write the pictures of the title, algonauts and takeaway cards, `source_data/title/<file>`:
    each file of `title_art:` in invoke.yaml, taken from the slide deck (a zip),
    copied from a path or downloaded from a `url`. Always rewritten.
    """
    _write_pictures(c, "title_art", source=source)

@task(help={"source": "Path to the source_data of things.dash (default: the one in invoke.yaml)."})
def fetch_things_pictures(c, source=None):
    """
    Write the pictures the taskscapes scene shows large, `source_data/things_pictures/`: for
    the entry and the areas of `things_pictures:` in invoke.yaml, the picture of each top image
    of the ranking, as the THINGS page chose it (the asset `things_site`, fetched first): a
    THINGSplus public-domain picture of a concept, taken from the zip, or an openly licensed
    picture, with its credit. Each is whole, scaled down to fit `max_px`. `pictures.json`
    lists them per area, in the order of the ranking; an image with no picture has `file`
    null. Always rewritten.
    """
    import json
    import subprocess
    import zipfile

    entry = c.config.get("files")["things_pictures"]
    spec = c.config.get("things_pictures")
    src = Path(source or entry["source"]).expanduser()
    site = Path(c.config.get("files")["things_site"]["output_file"]) / "data"
    index = json.loads((site / "index.json").read_text())
    ranked = json.loads((site / spec["entry"] / "entry.json").read_text())["rankings"]
    out = Path(entry["output_file"])
    _remove(out)
    out.mkdir(parents=True)

    def scaled(data, name):
        """Write the picture `data` (bytes) as out/name, scaled down to fit max_px."""
        px = int(spec["max_px"])
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", "pipe:0", "-vf",
                        f"scale={px}:{px}:force_original_aspect_ratio=decrease:force_divisible_by=2:flags=lanczos",
                        "-frames:v", "1", "-update", "1", str(out / name)], input=data, check=True)
        return name

    with zipfile.ZipFile(src / spec["zip"]) as archive:
        members = {Path(n).stem: n for n in archive.namelist() if n.endswith(".jpg")}
        written, areas = {}, {}
        for area in spec["areas"]:
            areas[area] = []
            for top in ranked[area][spec["ranking"]]["top"]:
                picture = index["pictures"].get(top["image"])
                item = {"image": top["image"], "category": top["category"], "concept": None, "file": None, "credit": None}
                if picture and picture.startswith("open:"):
                    meta = index["open"][picture[5:]]
                    item["concept"] = meta["concept"]
                    item["credit"] = {k: meta[k] for k in ("author", "licence", "licence_url", "source")}
                    stem = Path(meta["file"]).stem
                    if picture not in written:
                        written[picture] = scaled((src / spec["open_dir"] / f"{stem}.jpg").read_bytes(), f"open-{stem}.png")
                    item["file"] = written[picture]
                elif picture:
                    item["concept"] = picture
                    if picture not in written:
                        written[picture] = scaled(archive.read(members[picture]), f"concept-{picture}.png")
                    item["file"] = written[picture]
                areas[area].append(item)
    (out / "pictures.json").write_text(json.dumps(
        {"entry": spec["entry"], "ranking": spec["ranking"], "areas": areas}, indent=1, ensure_ascii=False) + "\n")
    print(f"🖼️  {out} ({len(written)} pictures, {', '.join(spec['areas'])} of {spec['entry']})")

@task(help={"source": "Path to the index.md of the paper (default: the one in invoke.yaml)."})
def fetch_authors(c, source=None):
    """
    Write the title of the paper, its DOI and its authors, in its order, to
    `source_data/credits/authors.json`: the authors and the DOI are read from
    the front matter of the paper's index.md, the title is its first heading.
    Always rewritten.
    """
    import json
    import re

    import yaml

    entry = c.config.get("files")["authors"]
    paper = Path(source or entry["source"])
    front, _, body = paper.read_text().partition("\n---\n")
    meta = yaml.safe_load(front.removeprefix("---\n"))
    names = [author["name"] for author in meta["authors"]]
    if not names:
        raise SystemExit(f"No author in the front matter of {paper}.")
    heading = re.search(r"^# +(.+)$", body, flags=re.MULTILINE)
    if not heading:
        raise SystemExit(f"No first heading, the title of the paper, in {paper}.")
    if not meta.get("doi"):
        raise SystemExit(f"No doi in the front matter of {paper}.")
    out = Path(entry["output_file"])
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"source": entry["source"], "title": heading.group(1).strip(), "doi": meta["doi"],
                               "authors": names}, indent=1, ensure_ascii=False) + "\n")
    print(f"🖋️  {out} ({len(names)} authors)")

@task(help={
    "source": "Path to the folder of raw recordings (default: the one in invoke.yaml).",
    "scene": "Only this scene of the cut list (default: all).",
})
def fetch_narration(c, source=None, scene=None):
    """
    Cut the narrator's recording of each scene out of the raw recordings,
    `source_data/narration/<scene>.wav`: the segments of `narration.cuts` in
    invoke.yaml, each cut in the silence near its times, joined, and brought
    to `narration.level_dbfs`, after the steady noise of each recording was
    turned down by up to `narration.denoise_db`. Always rewritten.

    Each cut is heard with faster-whisper and compared with the script: the
    scripted words not heard and the words heard that are not in the script
    are printed, and `cuts.json` records, per scene, the segments as cut, the
    gain and that comparison. Fails when a cut starts or ends in sound, or
    when none of the first or of the last words of a scene is heard. A scene
    with lines and no entry in the cut list is named, and has no file.
    """
    import json

    from analysis.narration import make_scene
    from analysis.storyboard import load_scenes
    from analysis.voice import write_wav

    entry = c.config.get("files")["narration"]
    spec = c.config.get("narration")
    src = Path(source or entry["source"]).expanduser()
    out = Path(entry["output_file"])
    scenes = load_scenes(c)
    cuts = spec["cuts"]
    unknown = [name for name in cuts if name not in scenes or not scenes[name]["lines"]]
    if unknown:
        raise SystemExit(f"narration.cuts names no scene with lines: {', '.join(unknown)}")
    if scene and scene not in cuts:
        raise SystemExit(f"No scene named '{scene}' in narration.cuts.")
    log = out / "cuts.json"
    if scene and log.is_file():
        reports = json.loads(log.read_text())["scenes"]
    else:
        _remove(out)
        reports = {}
    out.mkdir(parents=True, exist_ok=True)
    recordings, failed = {}, []
    for name, segments in cuts.items():
        if scene and name != scene:
            continue
        samples, report = make_scene(scenes[name], segments, src, spec["level_dbfs"], spec["gap_ms"],
                                     c.config.get("voice")["whisper_model"], recordings,
                                     spec.get("denoise_db", 0))
        write_wav(out / f"{name}.wav", samples)
        reports[name] = report
        spans = ", ".join(f"{s['file']} {s['start_s']:.2f}-{s['end_s']:.2f} s" for s in report["segments"])
        print(f"🎤 {out / name}.wav ({report['duration_s']:.1f} s, {report['gain_db']:+.1f} dB, from {spans})")
        if report["missing"] or report["extra"]:
            print(f"   not heard: {' '.join(report['missing']) or '-'} | heard instead: {' '.join(report['extra']) or '-'}")
        for problem in report["problems"]:
            print(f"❌ {name}: {problem}")
        if report["problems"]:
            failed.append(name)
    log.write_text(json.dumps({"source": entry["source"], "scenes": {k: reports[k] for k in cuts if k in reports}},
                              indent=1, ensure_ascii=False) + "\n")
    absent = [name for name, s in scenes.items() if s["lines"] and name not in cuts]
    if absent:
        print(f"⚠️  no recording for: {', '.join(absent)} (no entry in narration.cuts)")
    if failed:
        raise SystemExit(f"The cut of {', '.join(failed)} does not pass: change its times in narration.cuts.")

@task(help={
    "friends_bundle_source": "Path to the full friends.dash bundle to symlink.",
    "friends_stimuli_source": "Path to the Friends stimuli folder to symlink.",
    "copy": "Copy source data instead of symlinking it.",
})
def fetch(c, friends_bundle_source=None, friends_stimuli_source=None, copy=False):
    """
    Link all data assets, write the five that are made from their source (the
    sprites, the authors, the pictures of the title card, the pictures of the
    taskscapes scene and the narration), then record what each resolved to in
    source_data/MANIFEST.json.

    Every asset is data already on disk, most in a sibling repository (see
    `files:` in invoke.yaml; the recording of the scanner is copied, not
    linked), but two logos of the title card and the track
    of the music bed, downloaded.
    """
    from airoh.provenance import record_sources

    fetch_friends_bundle(c, source=friends_bundle_source, copy=copy)
    fetch_friends_stimuli(c, source=friends_stimuli_source, copy=copy)
    fetch_movie10_stimuli(c, copy=copy)
    fetch_ood_stimuli(c, copy=copy)
    fetch_shinobi_bundle(c, copy=copy)
    fetch_mario_bundle(c, copy=copy)
    fetch_mariostars_bundle(c, copy=copy)
    fetch_mario3_bundle(c, copy=copy)
    fetch_floc_site(c, copy=copy)
    fetch_things_site(c, copy=copy)
    fetch_comparison_tables(c, copy=copy)
    fetch_cneuromod_tables(c, copy=copy)
    fetch_logos(c, copy=copy)
    fetch_sprites(c)
    fetch_authors(c)
    fetch_title_art(c)
    fetch_things_pictures(c)
    fetch_narration(c)
    fetch_scanner(c)
    fetch_music(c)
    record_sources(c)

# --------------------------------------------------------------------------- #
# Steps
# --------------------------------------------------------------------------- #
def _out(c, smoke=False):
    out = Path(c.config.get("output_data_dir"))
    return out / "smoke" if smoke else out

@task(help={
    "dry_run": "Print the length of each scene from reading speed; no file is written.",
    "scene": "Only this scene of the storyboard (default: all).",
})
def run_voice(c, dry_run=False, scene=None):
    """
    Make the narration of each scene, with the time of every word.

    Writes `output_data/voice/<scene>.json` (lines, words and anchors with their
    times, scene length) and `<scene>.wav`, with the backend `voice.backend`:
    `edge` (scratch voice from edge-tts, which sends the script's text to
    Microsoft's online voices), `recorded` (the narrator's file per scene under
    `voice.recorded_dir`) or `none` (no sound, words timed from reading speed).
    With `recorded` and `voice.fallback: edge`, a scene that has no recording
    gets the scratch voice, at the speech level of the recordings.
    A scene whose voice file exists is skipped; a voice file made from another
    script or voice setting stops the run (`clean-voice` first).

    With `--dry-run`, only prints the length of the script at
    `voice.words_per_minute`, per scene and in total, against the targets of
    the storyboard and `voice.total_s`.
    """
    from analysis.storyboard import load_scenes
    from analysis.timeline import load_timeline, scene_voice
    from analysis.voice import estimate_scenes, format_clock, make_scene

    voice = c.config.get("voice")
    scenes = load_scenes(c)
    low, high = voice["total_s"]
    if dry_run:
        rows = estimate_scenes(scenes, voice["words_per_minute"])
        print(f"{'scene':<12} {'words':>5} {'length':>7} {'target':>7}")
        for r in rows:
            target = f"{r['target_s']:.0f} s" if r["target_s"] else ""
            print(f"{r['id']:<12} {r['words']:>5} {r['seconds']:>5.1f} s {target:>7}")
        total = sum(r["seconds"] for r in rows)
        print(f"{'total':<12} {sum(r['words'] for r in rows):>5} {format_clock(total):>7} "
              f"{format_clock(low)}-{format_clock(high)}")
        if not low <= total <= high:
            raise SystemExit(f"Narration is {format_clock(total)}, outside {format_clock(low)}-{format_clock(high)}.")
        return
    if scene and scene not in scenes:
        raise SystemExit(f"No scene named '{scene}' in the storyboard.")
    for scene_id, spec in scenes.items():
        if scene and scene_id != scene:
            continue
        if scene_voice(scene_id, spec, voice, voice["output_dir"]):
            print(f"🫧 Skipping voice {scene_id} (output exists)")
            continue
        made = make_scene(scene_id, spec, voice, voice["output_dir"],
                          level_dbfs=c.config.get("narration")["level_dbfs"])
        print(f"🎙️  {voice['output_dir']}/{scene_id}.json ({made['duration_s']:.1f} s, {made['backend']})")
    if scene:
        return
    timeline = load_timeline(c)
    print(f"{'scene':<12} {'start':>7} {'length':>7} {'target':>7}")
    for scene_id, timed in timeline["scenes"].items():
        target = scenes[scene_id].get("target_s")
        print(f"{scene_id:<12} {format_clock(timed['start_s']):>7} {timed['duration_s']:>5.1f} s "
              f"{f'{target:.0f} s' if target else '':>7}")
    total = timeline["duration_s"]
    print(f"{'total':<12} {'':>7} {format_clock(total):>7} {format_clock(low)}-{format_clock(high)}")
    if not low <= total <= high:
        raise SystemExit(f"Narration is {format_clock(total)}, outside {format_clock(low)}-{format_clock(high)}.")

@task(help={
    "scene": "Only the shots of this scene of the storyboard (default: all).",
    "smoke": "Cut each scene to video.smoke_seconds, under output_data/smoke/.",
})
def run_clips(c, scene=None, smoke=False):
    """
    Cut the stimulus frames of each shot from the original video file.

    Writes `output_data/clips/<shot>/00001.jpg ...`, one picture per frame of
    the final video the shot is on. A shot whose clip folder exists is skipped.
    """
    from analysis.clips import extract_clip
    from analysis.storyboard import load_jobs

    video = c.config.get("video")
    for job in load_jobs(c, scene=scene, smoke=smoke):
        for s in job["shots"].values():
            if not s["n_frames"]:
                continue
            if s["clip_dir"].is_dir():
                print(f"🫧 Skipping clip {s['id']} (output exists)")
                continue
            extract_clip(s["stimulus_file"], s["clip_dir"], float(s["start_s"]),
                         s["n_frames"], video["fps"], s["display"],
                         scaling=s.get("scaling", "lanczos"), blend=s.get("blend", 1))
            print(f"✂️  {s['clip_dir']} ({s['n_frames']} frames)")

@task(help={
    "scene": "Only this scene of the storyboard (default: all).",
    "smoke": "Cut each scene to video.smoke_seconds, under output_data/smoke/.",
})
def run_scenes(c, scene=None, smoke=False):
    """
    Draw each scene frame by frame in a browser page and encode it.

    Writes `output_data/scenes/<scene>.mp4` (silent), as long as the voice of
    the scene. A scene whose file exists is skipped. Needs the clips of
    `run-clips`. A scene with no `page` in the storyboard is drawn as a
    placeholder card.
    """
    from analysis.render import render_scenes
    from analysis.storyboard import load_jobs

    todo = []
    for job in load_jobs(c, scene=scene, smoke=smoke):
        if job["scene_file"].is_file():
            print(f"🫧 Skipping scene {job['id']} (output exists)")
        else:
            todo.append(job)
    if todo:
        render_scenes(todo, c.config.get("video"), c.config.get("scenes_dir"))

@task(help={"scene": "Only this scene of the storyboard (default: all)."})
def run_review(c, scene=None):
    """
    Write a contact sheet per scene, `output_data/review/<scene>.png`: the
    first frame, the frame 0.8 s after each anchor of the narration and the
    last frame, each stamped with its time in the scene. Always redrawn; the
    scenes' videos are not needed, the clips of `run-clips` are.
    """
    from analysis.render import contact_sheets
    from analysis.storyboard import load_jobs

    contact_sheets(load_jobs(c, scene=scene), c.config.get("video"),
                   c.config.get("scenes_dir"), _out(c) / "review")

@task
def run_audio(c):
    """
    Join the narration of the scenes into `output_data/audio.wav`, with the
    music under it when `music.track` is set.

    Each scene's voice sits at the scene's start on the timeline; the whole is
    brought to `voice.loudness_lufs`. The music is turned down while a line is
    said (`music:` in invoke.yaml), and the file is then stereo. Skipped when
    the file exists, and when there is no voice audio (`voice.backend: none`,
    or `run-voice` not run).
    """
    from analysis.audio import mix_music, mix_narration
    from analysis.timeline import load_timeline

    output = _out(c) / "audio.wav"
    if output.is_file():
        print("🫧 Skipping audio (output exists)")
        return
    timeline = load_timeline(c)
    if not all(s["audio"] for s in timeline["scenes"].values()):
        print("🫧 Skipping audio (no voice audio: the video will be silent)")
        return
    lufs = c.config.get("voice")["loudness_lufs"]
    music = c.config.get("music")
    if music["track"] and not Path(music["track"]).is_file():
        raise SystemExit(f"No file {music['track']} (music.track): run `invoke fetch-music`.")
    recording = (music.get("intro") or {}).get("recording")
    if recording and not Path(recording).is_file():
        raise SystemExit(f"No file {recording} (music.intro.recording): run `invoke fetch-scanner`.")
    # Written aside and renamed when whole, so a failed mix does not leave a file to skip.
    partial = output.with_name("audio.partial.wav")
    try:
        loudness = mix_narration(timeline, partial, lufs)
        if music["track"]:
            loudness = mix_music(timeline, partial, music, lufs)
        partial.replace(output)
    finally:
        partial.unlink(missing_ok=True)
    print(f"🔊 {output} ({loudness:.1f} LUFS{', with music' if music['track'] else ''})")

@task(help={"smoke": "Join the smoke scenes, into output_data/smoke/video.mp4 (silent)."})
def run_video(c, smoke=False):
    """
    Join the scenes, in storyboard order, into `output_data/video.mp4`, with
    the sound track of `run-audio` as its sound when that file exists.

    Skipped when the video exists.
    """
    from analysis.render import concat_scenes
    from analysis.storyboard import load_jobs

    output = _out(c, smoke) / "video.mp4"
    if output.is_file():
        print("🫧 Skipping video (output exists)")
        return
    audio = _out(c) / "audio.wav"
    concat_scenes([job["scene_file"] for job in load_jobs(c, smoke=smoke)], output,
                  audio=audio if audio.is_file() and not smoke else None)
    print(f"🎞️  {output}")

# --------------------------------------------------------------------------- #
# Pipeline
# --------------------------------------------------------------------------- #
@task(help={
    "force": "Delete every computed output first, then run from scratch.",
})
def run(c, force=False):
    """
    Full pipeline: voice → clips → scenes → audio → video.

    Every step skips what already exists, so an edited scene page does NOT
    re-render on its own: use `clean-scenes` (and `clean-clips` after a change
    of time range) and run again, or `--force` to start over. After a change of
    the narration, `clean-voice` as well: it removes everything timed by it.
    """
    from airoh.provenance import record_run

    if force:
        print("💥 --force: removing every computed output before running")
        clean(c)
    run_voice(c)
    run_clips(c)
    run_scenes(c)
    run_audio(c)
    run_video(c)
    record_run(c, tasks="run-voice,run-clips,run-scenes,run-audio,run-video")
    print("video completed")

@task
def run_smoke(c):
    """
    Smoke test: the first second of every scene, end to end and silent, under
    `output_data/smoke/` (rebuilt each time; the real outputs are untouched).
    Uses the voice files when they exist, reading speed otherwise.
    """
    fetch(c)
    _remove(_out(c, smoke=True))
    run_clips(c, smoke=True)
    run_scenes(c, smoke=True)
    run_video(c, smoke=True)
    print("✅ Smoke test complete.")

@task(help={
    "skip": "Comma-separated check names to skip.",
    "strict": "Treat warnings as failures.",
})
def verify(c, skip=None, strict=False):
    """
    Check that the code, config, data and docs still agree, that every number
    of the storyboard is in the claims ledger, and that the voice files, when
    they exist, were made from the current script.
    """
    from airoh.verify import verify as airoh_verify
    from analysis.claims import missing_numbers
    from analysis.storyboard import load_scenes
    from analysis.timeline import load_timeline

    airoh_verify(c, skip=skip, strict=strict)
    missing = missing_numbers(load_scenes(c), Path(c.config.get("claims")).read_text())
    for scene_id, number, text in missing:
        print(f"❌ claims: {number} in scene '{scene_id}' is not in the ledger: \"{text}\"")
    if missing:
        raise SystemExit(f"{len(missing)} number(s) of the storyboard are not in {c.config.get('claims')}.")
    print("✅ claims: every number of the storyboard is in the ledger")
    try:
        timeline = load_timeline(c)
    except RuntimeError as error:
        raise SystemExit(f"❌ voice: {error}")
    print(f"✅ voice: timeline of {timeline['duration_s']:.1f} s ({timeline['backend']})")

# --------------------------------------------------------------------------- #
# Clean
# --------------------------------------------------------------------------- #
def _remove(path):
    import shutil

    path = Path(path)
    if path.is_dir():
        shutil.rmtree(path)
        print(f"🧹 Removed: {path}")
    elif path.exists():
        path.unlink()
        print(f"🧹 Removed: {path}")
    else:
        print(f"🫧 Skipping: {path} does not exist.")

@task
def clean_video(c):
    """
    Remove the joined video.
    """
    _remove(_out(c) / "video.mp4")

@task
def clean_audio(c):
    """
    Remove the sound track (narration and music), and the video that carries it.
    """
    _remove(_out(c) / "audio.wav")
    clean_video(c)

@task
def clean_scenes(c):
    """
    Remove the rendered scenes, their contact sheets, and the video joined
    from them.
    """
    _remove(_out(c) / "scenes")
    _remove(_out(c) / "review")
    clean_video(c)

@task
def clean_clips(c):
    """
    Remove the stimulus frames cut by `run-clips`.
    """
    _remove(_out(c) / "clips")

@task
def clean_voice(c):
    """
    Remove the voice files and everything timed by them: the clips, the
    scenes, the narration and the video.
    """
    _remove(c.config.get("voice")["output_dir"])
    clean_clips(c)
    clean_scenes(c)
    clean_audio(c)

@task
def clean(c):
    """
    Remove all computed outputs (voice, clips, scenes, audio, video, smoke
    outputs). Never touches source_data/.
    """
    clean_voice(c)
    _remove(_out(c, smoke=True))

def _clean_asset(c, name):
    link = Path(c.config.get("files")[name]["output_file"])
    if link.is_symlink():
        link.unlink()
        print(f"🧹 Removed: {link}")
    elif link.exists():
        print(f"⚠️  {link} is a real copy, not a symlink: remove it by hand.")
    else:
        print(f"🫧 Skipping: {link} does not exist.")

@task
def clean_friends_bundle(c):
    """
    Remove the link to the Friends bundle (never the data it points at).
    """
    _clean_asset(c, "friends_bundle")

@task
def clean_friends_stimuli(c):
    """
    Remove the link to the Friends stimuli (never the data it points at).
    """
    _clean_asset(c, "friends_stimuli")

@task
def clean_movie10_stimuli(c):
    """
    Remove the link to the movie10 stimuli (never the data it points at).
    """
    _clean_asset(c, "movie10_stimuli")

@task
def clean_ood_stimuli(c):
    """
    Remove the link to the ood stimuli (never the data it points at).
    """
    _clean_asset(c, "ood_stimuli")

@task
def clean_shinobi_bundle(c):
    """
    Remove the link to the Shinobi bundle (never the data it points at).
    """
    _clean_asset(c, "shinobi_bundle")

@task
def clean_mario_bundle(c):
    """
    Remove the link to the Mario bundle (never the data it points at).
    """
    _clean_asset(c, "mario_bundle")

@task
def clean_mariostars_bundle(c):
    """
    Remove the link to the mariostars bundle (never the data it points at).
    """
    _clean_asset(c, "mariostars_bundle")

@task
def clean_mario3_bundle(c):
    """
    Remove the link to the mario3 bundle (never the data it points at).
    """
    _clean_asset(c, "mario3_bundle")

@task
def clean_floc_site(c):
    """
    Remove the link to the fLoc site (never the data it points at).
    """
    _clean_asset(c, "floc_site")

@task
def clean_things_site(c):
    """
    Remove the link to the THINGS site (never the data it points at).
    """
    _clean_asset(c, "things_site")

@task
def clean_comparison_tables(c):
    """
    Remove the link to the dataset comparison tables (never the data it points at).
    """
    _clean_asset(c, "comparison_tables")

@task
def clean_cneuromod_tables(c):
    """
    Remove the link to the CNeuroMod statistics tables (never the data it points at).
    """
    _clean_asset(c, "cneuromod_tables")

@task
def clean_logos(c):
    """
    Remove the link to the content of the cneuromod.ca site (never the data it points at).
    """
    _clean_asset(c, "logos")

@task
def clean_sprites(c):
    """
    Remove the pictures written by `fetch-sprites`.
    """
    _remove(c.config.get("files")["sprites"]["output_file"])

@task
def clean_authors(c):
    """
    Remove the title and authors of the paper written by `fetch-authors`.
    """
    _remove(c.config.get("files")["authors"]["output_file"])

@task
def clean_title_art(c):
    """
    Remove the pictures written by `fetch-title-art`.
    """
    _remove(c.config.get("files")["title_art"]["output_file"])

@task
def clean_things_pictures(c):
    """
    Remove the pictures written by `fetch-things-pictures`.
    """
    _remove(c.config.get("files")["things_pictures"]["output_file"])

@task
def clean_narration(c):
    """
    Remove the recordings cut by `fetch-narration` (never the raw recordings).
    """
    _remove(c.config.get("files")["narration"]["output_file"])

@task
def clean_scanner(c):
    """
    Remove the recording of the scanner copied by `fetch-scanner` (never its source).
    """
    _remove(Path(c.config.get("files")["scanner"]["output_file"]).parent)

@task
def clean_music(c):
    """
    Remove the track downloaded by `fetch-music`.
    """
    _remove(Path(c.config.get("files")["music"]["output_file"]).parent)

@task
def clean_source(c):
    """
    Remove the links to all source assets, and the five written from their
    source (the sprites, the authors, the pictures of the title card, the
    pictures of the taskscapes scene and the narration), the copied recording
    of the scanner and the downloaded music. Not called by `clean`.
    """
    clean_friends_bundle(c)
    clean_friends_stimuli(c)
    clean_movie10_stimuli(c)
    clean_ood_stimuli(c)
    clean_shinobi_bundle(c)
    clean_mario_bundle(c)
    clean_mariostars_bundle(c)
    clean_mario3_bundle(c)
    clean_floc_site(c)
    clean_things_site(c)
    clean_comparison_tables(c)
    clean_cneuromod_tables(c)
    clean_logos(c)
    clean_sprites(c)
    clean_authors(c)
    clean_title_art(c)
    clean_things_pictures(c)
    clean_narration(c)
    clean_scanner(c)
    clean_music(c)
