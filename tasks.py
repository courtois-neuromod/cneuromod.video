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
    "friends_bundle_source": "Path to the full friends.dash bundle to symlink.",
    "friends_stimuli_source": "Path to the Friends stimuli folder to symlink.",
    "copy": "Copy source data instead of symlinking it.",
})
def fetch(c, friends_bundle_source=None, friends_stimuli_source=None, copy=False):
    """
    Link all data assets, then record what each resolved to in
    source_data/MANIFEST.json.

    Nothing is downloaded: every asset is data already on disk in a sibling
    repository (see `files:` in invoke.yaml).
    """
    from airoh.provenance import record_sources

    fetch_friends_bundle(c, source=friends_bundle_source, copy=copy)
    fetch_friends_stimuli(c, source=friends_stimuli_source, copy=copy)
    record_sources(c)

# --------------------------------------------------------------------------- #
# Steps
# --------------------------------------------------------------------------- #
@task(help={
    "shot": "Only this shot of the storyboard (default: all).",
    "smoke": "Cut each shot to video.smoke_seconds, under output_data/smoke/.",
})
def run_clips(c, shot=None, smoke=False):
    """
    Cut the stimulus frames of each shot from the original video file.

    Writes `output_data/clips/<shot>/00001.jpg ...`, one picture per frame of
    the final video. A shot whose clip folder exists is skipped.
    """
    from analysis.clips import extract_clip
    from analysis.storyboard import load_shots

    video = c.config.get("video")
    for s in load_shots(c, shot=shot, smoke=smoke):
        if s["clip_dir"].is_dir():
            print(f"🫧 Skipping clip {s['id']} (output exists)")
            continue
        extract_clip(s["stimulus_file"], s["clip_dir"], float(s["start_s"]),
                     s["n_frames"], video["fps"], s["display"])
        print(f"✂️  {s['clip_dir']} ({s['n_frames']} frames)")

@task(help={
    "shot": "Only this shot of the storyboard (default: all).",
    "smoke": "Cut each shot to video.smoke_seconds, under output_data/smoke/.",
})
def run_shots(c, shot=None, smoke=False):
    """
    Draw each shot frame by frame in a browser page and encode it.

    Writes `output_data/shots/<shot>.mp4` (silent). A shot whose file exists is
    skipped. Needs the clips of `run-clips`.
    """
    from analysis.render import render_shots
    from analysis.storyboard import load_shots

    todo = []
    for s in load_shots(c, shot=shot, smoke=smoke):
        if s["shot_file"].is_file():
            print(f"🫧 Skipping shot {s['id']} (output exists)")
        else:
            todo.append(s)
    if todo:
        render_shots(todo, c.config.get("video"), c.config.get("scenes_dir"))

@task(help={
    "dry_run": "Print the length of each scene from reading speed; no audio is made.",
})
def run_voice(c, dry_run=False):
    """
    Narration of each scene. Only `--dry-run` exists so far: the length of the
    script at `voice.words_per_minute`, per scene and in total, against the
    targets of the storyboard and `voice.total_s`.
    """
    from analysis.storyboard import load_scenes
    from analysis.voice import estimate_scenes, format_clock

    if not dry_run:
        raise SystemExit("run-voice only has --dry-run so far: the voice backends are not built.")
    voice = c.config.get("voice")
    rows = estimate_scenes(load_scenes(c), voice["words_per_minute"])
    print(f"{'scene':<12} {'words':>5} {'length':>7} {'target':>7}")
    for r in rows:
        target = f"{r['target_s']:.0f} s" if r["target_s"] else ""
        print(f"{r['id']:<12} {r['words']:>5} {r['seconds']:>5.1f} s {target:>7}")
    total = sum(r["seconds"] for r in rows)
    low, high = voice["total_s"]
    print(f"{'total':<12} {sum(r['words'] for r in rows):>5} {format_clock(total):>7} "
          f"{format_clock(low)}-{format_clock(high)}")
    if not low <= total <= high:
        raise SystemExit(f"Narration is {format_clock(total)}, outside {format_clock(low)}-{format_clock(high)}.")

@task(help={"smoke": "Join the smoke shots, into output_data/smoke/video.mp4."})
def run_video(c, smoke=False):
    """
    Join the shots, in storyboard order, into `output_data/video.mp4`.

    Skipped when the video exists. No sound yet: the narration is not built.
    """
    from analysis.render import concat_shots
    from analysis.storyboard import load_shots

    shots = load_shots(c, smoke=smoke)
    output = shots[0]["shot_file"].parent.parent / "video.mp4"
    if output.is_file():
        print("🫧 Skipping video (output exists)")
        return
    concat_shots([s["shot_file"] for s in shots], output)
    print(f"🎞️  {output}")

# --------------------------------------------------------------------------- #
# Pipeline
# --------------------------------------------------------------------------- #
@task(help={
    "force": "Delete every computed output first, then run from scratch.",
})
def run(c, force=False):
    """
    Full pipeline: clips → shots → video.

    Every step skips what already exists, so an edited scene or storyboard does
    NOT re-render on its own: use `clean-shots` (or `clean-clips` after a change
    of time range) and run again, or `--force` to start over.
    """
    from airoh.provenance import record_run

    if force:
        print("💥 --force: removing every computed output before running")
        clean(c)
    run_clips(c)
    run_shots(c)
    run_video(c)
    record_run(c, tasks="run-clips,run-shots,run-video")
    print("video completed")

@task
def run_smoke(c):
    """
    Smoke test: the first second of every shot, end to end, under
    `output_data/smoke/` (rebuilt each time; the real outputs are untouched).
    """
    fetch(c)
    _remove(Path(c.config.get("output_data_dir")) / "smoke")
    run_clips(c, smoke=True)
    run_shots(c, smoke=True)
    run_video(c, smoke=True)
    print("✅ Smoke test complete.")

@task(help={
    "skip": "Comma-separated check names to skip.",
    "strict": "Treat warnings as failures.",
})
def verify(c, skip=None, strict=False):
    """
    Check that the code, config, data and docs still agree.
    """
    from airoh.verify import verify as airoh_verify
    from analysis.claims import missing_numbers
    from analysis.storyboard import load_scenes

    airoh_verify(c, skip=skip, strict=strict)
    missing = missing_numbers(load_scenes(c), Path(c.config.get("claims")).read_text())
    for scene_id, number, text in missing:
        print(f"❌ claims: {number} in scene '{scene_id}' is not in the ledger: \"{text}\"")
    if missing:
        raise SystemExit(f"{len(missing)} number(s) of the storyboard are not in {c.config.get('claims')}.")
    print("✅ claims: every number of the storyboard is in the ledger")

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
def clean_clips(c):
    """
    Remove the stimulus frames cut by `run-clips`.
    """
    _remove(Path(c.config.get("output_data_dir")) / "clips")

@task
def clean_shots(c):
    """
    Remove the rendered shots.
    """
    _remove(Path(c.config.get("output_data_dir")) / "shots")

@task
def clean_video(c):
    """
    Remove the joined video.
    """
    _remove(Path(c.config.get("output_data_dir")) / "video.mp4")

@task
def clean(c):
    """
    Remove all computed outputs (clips, shots, video, smoke outputs). Never
    touches source_data/.
    """
    clean_clips(c)
    clean_shots(c)
    clean_video(c)
    _remove(Path(c.config.get("output_data_dir")) / "smoke")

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
def clean_source(c):
    """
    Remove the links to all source assets. Not called by `clean`.
    """
    clean_friends_bundle(c)
    clean_friends_stimuli(c)
