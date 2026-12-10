"""Draw a shot frame by frame in a browser page and encode it with ffmpeg."""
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


def render_shots(shots, video, scenes_dir, root="."):
    """
    Render each shot to its `shot_file` (H.264, no sound).

    The scene page exposes `loadShot(config)` and `renderFrame(i)`. Each frame
    is drawn for its own time (`start_s + i / fps`), awaited, then screenshot
    as PNG and piped to ffmpeg, so the result does not depend on how fast the
    page draws. The repository root is served locally so the page can read the
    bundle (through the `source_data` symlinks) and the clip frames.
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
            page.on("pageerror", lambda e: print(f"page error: {e}"))
            for shot in shots:
                _render_shot(page, base, shot, video, scenes_dir)
            browser.close()
    finally:
        server.shutdown()


def _render_shot(page, base, shot, video, scenes_dir):
    out = Path(shot["shot_file"])
    out.parent.mkdir(parents=True, exist_ok=True)
    partial = out.with_suffix(".partial.mp4")
    config = {
        "scene": shot["scene"],
        "bundle": f"/{Path(shot['bundle_dir']).as_posix()}/",
        "clip": f"/{Path(shot['clip_dir']).as_posix()}/",
        "subject": shot["subject"],
        "run": shot["run"],
        "segment": shot["segment"],
        "start_s": shot["start_s"],
        "duration_s": shot["duration_s"],
        "fps": video["fps"],
        "width": video["width"],
        "height": video["height"],
    }
    page.goto(f"{base}/{Path(scenes_dir).as_posix()}/index.html")
    page.evaluate("config => window.loadShot(config)", config)

    ffmpeg = subprocess.Popen([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-f", "image2pipe", "-framerate", str(video["fps"]), "-c:v", "png", "-i", "-",
        "-c:v", "libx264", "-preset", "slow", "-crf", str(video["crf"]),
        "-pix_fmt", "yuv420p", "-movflags", "+faststart", str(partial),
    ], stdin=subprocess.PIPE)
    try:
        for i in range(shot["n_frames"]):
            page.evaluate("i => window.renderFrame(i)", i)
            ffmpeg.stdin.write(page.screenshot(type="png"))
    finally:
        ffmpeg.stdin.close()
        code = ffmpeg.wait()
    if code != 0:
        partial.unlink(missing_ok=True)
        raise RuntimeError(f"ffmpeg failed on shot {shot['id']} (exit {code})")
    partial.replace(out)
    print(f"🎬 {out} ({shot['n_frames']} frames)")


def concat_shots(shot_files, output):
    """Join the shot videos, in order, without re-encoding."""
    output = Path(output)
    output.parent.mkdir(parents=True, exist_ok=True)
    listing = output.with_suffix(".txt")
    listing.write_text("".join(f"file '{Path(f).resolve()}'\n" for f in shot_files))
    try:
        subprocess.run([
            "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
            "-f", "concat", "-safe", "0", "-i", str(listing),
            "-c", "copy", "-movflags", "+faststart", str(output),
        ], check=True)
    finally:
        listing.unlink(missing_ok=True)
