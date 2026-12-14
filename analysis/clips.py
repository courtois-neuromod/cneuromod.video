"""Cut the stimulus frames of a shot straight from the original video file."""
import subprocess
from pathlib import Path


def extract_clip(stimulus_file, clip_dir, start_s, n_frames, fps, display, scaling="lanczos", blend=1):
    """
    Write the `n_frames` stimulus frames of a shot as `clip_dir/00001.jpg`, ...

    Frame `i` (from 0) is the stimulus at `start_s + i / fps`: the stimulus is
    resampled to the video's frame rate, so the scene page shows frame `i` of
    the clip on frame `i` of the shot and nothing drifts. Frames are scaled to
    `display` (square pixels; the sources are anamorphic) with the scaler
    `scaling`: `lanczos` for filmed pictures, `neighbor` for pixel art enlarged
    by a whole factor, whose pixels stay square and sharp. With `blend` > 1, each
    frame is the mean of that many consecutive source frames before resampling:
    a sprite that a game blinks on alternate frames at 60 Hz (the flicker of
    Mario after a hit) then shows half-visible, as the eye sees it, instead of
    vanishing when 30 fps happens to keep only the frames it is hidden on.
    No sound is read.
    """
    if scaling not in ("lanczos", "neighbor"):
        raise ValueError(f"Unknown scaling '{scaling}': lanczos or neighbor.")
    clip_dir = Path(clip_dir)
    clip_dir.mkdir(parents=True, exist_ok=True)
    width, height = display
    blend = int(blend)
    if blend < 1:
        raise ValueError(f"blend must be at least 1, not {blend}.")
    mix = f"tmix=frames={blend}," if blend > 1 else ""
    subprocess.run([
        "ffmpeg", "-hide_banner", "-loglevel", "error", "-y",
        "-ss", f"{start_s:.3f}", "-i", str(stimulus_file),
        "-an", "-frames:v", str(n_frames),
        "-vf", f"{mix}fps={fps},scale={width}:{height}:flags={scaling},setsar=1",
        "-q:v", "2", str(clip_dir / "%05d.jpg"),
    ], check=True)
    written = len(list(clip_dir.glob("*.jpg")))
    if written != n_frames:
        raise RuntimeError(f"{clip_dir}: expected {n_frames} frames, ffmpeg wrote {written}")
