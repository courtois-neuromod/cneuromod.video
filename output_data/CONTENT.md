# Output data contents

Once the pipeline has run:

- `clips/<shot>/00001.jpg ...` — the stimulus frames of each shot, one per frame of the video,
  written by `invoke run-clips`.
- `shots/<shot>.mp4` — each shot rendered on its own (H.264, silent), by `invoke run-shots`.
- `video.mp4` — the shots joined in storyboard order, by `invoke run-video`.
- `smoke/` — the same three, for the first second of every shot, by `invoke run-smoke`.
- `PROVENANCE.json` — the commit, environment, inputs and output checksums, by `invoke run`.

Nothing here is tracked by git except this file and `PROVENANCE.json`: the frames and videos
contain copyrighted pictures.
