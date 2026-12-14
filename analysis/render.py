"""Draw a scene frame by frame in a browser page and encode it with ffmpeg."""
import functools
import subprocess
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class _QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def _serve(root):
    """Serve `root` on a free local port; returns (server, base_url)."""
    handler = functools.partial(_QuietHandler, directory=str(root))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_address[1]}"


def render_scenes(jobs, video, scenes_dir, root="."):
    """
    Render each scene job (`analysis.storyboard.load_jobs`) to its `scene_file` (H.264, no sound).

    The scene page exposes `loadScene(config)` and `renderFrame(i)`. Each frame is drawn for its
    own time (`i / fps` since the start of the scene), awaited, then screenshot as PNG and piped
    to ffmpeg, so the result does not depend on how fast the page draws. The repository root is
    served locally so the page can read the bundles (through the `source_data` symlinks) and the
    clip frames.
    """
    from playwright.sync_api import sync_playwright

    root = Path(root).resolve()
    server, base = _serve(root)
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=video.get("browser_channel") or None)
            page = browser.new_page(
                viewport={"width": video["width"], "height": video["height"]},
                device_scale_factor=1,
            )
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            for job in jobs:
                _render_scene(page, base, job, video, scenes_dir)
                if errors:
                    Path(job["scene_file"]).unlink(missing_ok=True)
                    raise RuntimeError(f"scene {job['id']}: page error: {errors[0]}")
            browser.close()
    finally:
        server.shutdown()


def scene_config(job, video):
    """What the scene page is given for one job (JSON; paths as URLs under the served root)."""
    return {
        "id": job["id"],
        "page": job["page"],
        "title": job["title"],
        "picture": job["picture"],
        "duration_s": job["duration_s"],
        "lines": job["lines"],
        "anchors": job["anchors"],
        "shots": {
            shot_id: {
                "bundle": f"/{Path(shot['bundle_dir']).as_posix()}/" if shot["bundle_dir"] else None,
                "clip": f"/{Path(shot['clip_dir']).as_posix()}/",
                **{k: shot.get(k) for k in ("subject", "run", "segment", "group", "label", "start_s",
                                            "offset_s", "duration_s", "n_frames", "display")},
            }
            for shot_id, shot in job["shots"].items()
        },
        "sprites": {sprite_id: {"label": sprite.get("label"), "url": f"/{Path(sprite['file']).as_posix()}"}
                    for sprite_id, sprite in job["sprites"].items()},
        "tables": {name: f"/{Path(folder).as_posix()}/" for name, folder in job["tables"].items()},
        "maps": {name: f"/{Path(folder).as_posix()}/" for name, folder in job["maps"].items()},
        # An asset is a folder, or a file when its path has an extension.
        "assets": {name: f"/{Path(path).as_posix()}" + ("" if Path(path).suffix else "/")
                   for name, path in job["assets"].items()},
        "music_credit": job.get("music_credit"),
        "fps": video["fps"],
        "width": video["width"],
        # Bottom of what a scene may draw on: the band below is kept for the captions.
        "stage_height": video["height"] - int(video.get("caption_height", 0)),
        "height": video["height"],
    }


def _render_scene(page, base, job, video, scenes_dir):
    out = Path(job["scene_file"])
    out.parent.mkdir(parents=True, exist_ok=True)
    partial = out.with_suffix(".partial.mp4")
    page.goto(f"{base}/{Path(scenes_dir).as_posix()}/index.html")
    page.evaluate("config => window.loadScene(config)", scene_config(job, video))

    ffmpeg = subprocess.Popen([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-f", "image2pipe", "-framerate", str(video["fps"]), "-c:v", "png", "-i", "-",
        "-c:v", "libx264", "-preset", "slow", "-crf", str(video["crf"]),
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(partial),
    ], stdin=subprocess.PIPE)
    try:
        for i in range(job["n_frames"]):
            page.evaluate("i => window.renderFrame(i)", i)
            ffmpeg.stdin.write(page.screenshot(type="png"))
    finally:
        ffmpeg.stdin.close()
        code = ffmpeg.wait()
    if code != 0:
        partial.unlink(missing_ok=True)
        raise RuntimeError(f"ffmpeg failed on scene {job['id']} (exit {code})")
    partial.replace(out)
    print(f"🎬 {out} ({job['n_frames']} frames)")


def review_times(job, settle_s=0.8):
    """
    Times (seconds into the scene) worth looking at: the first frame, each anchor once its beat
    has had `settle_s` to land, and the last frame.
    """
    last = (job["n_frames"] - 1) / job["fps"] if job.get("fps") else job["duration_s"]
    times = [0.0] + [min(a["t_s"] + settle_s, last) for a in job["anchors"]] + [last]
    out = []
    for t in times:
        if not out or t - out[-1] > 0.2:
            out.append(t)
    return out


def contact_sheets(jobs, video, scenes_dir, review_dir, root=".", columns=4, tile_width=640):
    """
    Write `review_dir/<scene>.png` for each job: the frames at `review_times`, in reading order,
    each stamped with its time and with the band kept for the captions shaded, tiled `columns` wide. Frames are drawn by the scene page itself,
    so a sheet does not need the scene's video.
    """
    import tempfile

    from playwright.sync_api import sync_playwright

    root = Path(root).resolve()
    review_dir = Path(review_dir)
    review_dir.mkdir(parents=True, exist_ok=True)
    server, base = _serve(root)
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=video.get("browser_channel") or None)
            page = browser.new_page(
                viewport={"width": video["width"], "height": video["height"]},
                device_scale_factor=1,
            )
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            for job in jobs:
                times = review_times({**job, "fps": video["fps"]})
                page.goto(f"{base}/{Path(scenes_dir).as_posix()}/index.html")
                page.evaluate("config => window.loadScene(config)", scene_config(job, video))
                with tempfile.TemporaryDirectory() as tmp:
                    for k, t in enumerate(times):
                        frame = min(round(t * video["fps"]), job["n_frames"] - 1)
                        page.evaluate("i => window.renderFrame(i)", frame)
                        page.evaluate(
                            """([label, top]) => { const c = document.getElementById("stage");
                               const g = c.getContext("2d");
                               g.save(); g.font = '600 44px "Inter"'; g.textAlign = "left";
                               const y = top < c.height ? c.height - 70 : 0;
                               g.fillStyle = "rgba(0,0,0,0.7)"; g.fillRect(0, y, 250, 70);
                               g.fillStyle = "#ffffff"; g.fillText(label, 20, y + 50);
                               if (top < c.height) {
                                 g.fillStyle = "rgba(255,255,255,0.08)"; g.fillRect(0, top, c.width, c.height - top);
                               }
                               g.restore(); }""",
                            [f"{t:5.1f} s", video["height"] - int(video.get("caption_height", 0))])
                        page.screenshot(path=f"{tmp}/{k:03d}.png", type="png")
                    if errors:
                        raise RuntimeError(f"scene {job['id']}: page error: {errors[0]}")
                    rows = -(-len(times) // columns)
                    out = review_dir / f"{job['id']}.png"
                    subprocess.run([
                        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
                        "-framerate", "1", "-i", f"{tmp}/%03d.png",
                        "-vf", f"scale={tile_width}:-1,tile={columns}x{rows}:padding=6:color=white",
                        "-frames:v", "1", str(out),
                    ], check=True)
                print(f"🗂️  {out} ({len(times)} frames)")
            browser.close()
    finally:
        server.shutdown()


def concat_scenes(scene_files, output, audio=None):
    """
    Join the scene videos, in order, without re-encoding the picture. With `audio` (the
    narration of `analysis.audio.mix_narration`), it becomes the sound track (AAC).
    """
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    listing = output.with_suffix(".txt")
    listing.write_text("".join(f"file '{Path(f).resolve()}'\n" for f in scene_files))
    try:
        sound = ["-i", str(audio)] if audio else []
        codecs = ["-c:v", "copy", "-c:a", "aac", "-b:a", "192k"] if audio else ["-c", "copy"]
        subprocess.run([
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
            "-f", "concat", "-safe", "0", "-i", str(listing), *sound,
            *codecs, "-movflags", "+faststart", str(output),
        ], check=True)
    finally:
        listing.unlink(missing_ok=True)
