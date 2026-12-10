# cneuromod.video

Builds the video that presents the CNeuroMod dataset paper, from code. Built on the
[airoh-project](https://github.com/airoh-pipeline/airoh-project) template
([`airoh`](https://pypi.org/project/airoh/) tasks on the [`invoke`](https://www.pyinvoke.org/) runner).

```bash
uv sync
uv run invoke fetch       # link the dashboard bundles and the stimulus files of sibling repositories
uv run invoke run         # clips -> shots -> output_data/video.mp4
uv run invoke run-smoke   # the first second of every shot, under output_data/smoke/
```

Needs `ffmpeg` and Google Chrome (or Playwright's Chromium, see `video.browser_channel` in
`invoke.yaml`).

## How it works

- `storyboard.yaml` lists the scenes of the video, each with its narration (`lines`) and the shots
  built for it. A shot says which scene page draws it, which run of which dashboard bundle it
  reads, and which time range of which stimulus file it shows.
- `notes/understanding.md` says what the video is about and for whom; `notes/claims.md` maps every
  number and factual sentence of the narration to its source. `verify` fails on a number said that
  is not in the ledger.
- `run-voice --dry-run` estimates the length of the narration from reading speed, per scene and in
  total. The voice itself is not built yet.
- `run-clips` cuts the stimulus frames of each shot straight from the original video file with
  ffmpeg, resampled to the video's frame rate. No sound is read: the video has no stimulus sound.
- `run-shots` opens the scene page (`scenes/`) in a headless browser, draws every frame for its
  own time and screenshots it, then encodes the frames. A frame depends on its index only, never
  on how fast the page draws.
- `run-video` joins the shots in storyboard order.

The scenes do not show the dashboards themselves. They read the same data (the bundle format of
`cneuromod.dash.code`) and redraw its visualizations full-frame, with no borders or controls:
`scenes/js/viz.js` adapts the brain, physiology and subtitle drawing of the cndash player.

Steps skip what already exists. After editing a scene, run `invoke clean-shots` then `invoke run`;
after changing a shot's time range, `invoke clean-clips` as well.

## Tasks

| Task | Description |
| --- | --- |
| `fetch` | Links every asset and writes `source_data/MANIFEST.json` |
| `fetch-friends-bundle` | Links the full Friends dashboard bundle (`--source PATH`) |
| `fetch-friends-stimuli` | Links the original Friends stimulus files (`--source PATH`) |
| `run` | `run-clips`, `run-shots`, `run-video`; `--force` cleans first |
| `run-clips` | Cuts the stimulus frames of each shot (`--shot`, `--smoke`) |
| `run-shots` | Draws and encodes each shot (`--shot`, `--smoke`) |
| `run-video` | Joins the shots into `output_data/video.mp4` (`--smoke`) |
| `run-smoke` | First second of every shot, end to end |
| `verify` | Checks that code, config, data and docs agree |
| `clean` | Removes all computed outputs |
| `clean-clips`, `clean-shots`, `clean-video` | Remove one step's outputs |
| `clean-source` | Removes the links to the source assets |
| `clean-friends-bundle`, `clean-friends-stimuli` | Remove one asset's link |

## Status

One shot so far, `friends_dashboard`: 10 s of Friends (sub-03) that opens on the stimulus, then
adds the cortical surface, then the physiology streams. Not built yet: the figure 1 animation, the
other datasets, the narration and the subtitles.

## Data

All inputs are registered-access CNeuroMod data and copyrighted stimuli, linked from sibling
repositories and never tracked here; see `source_data/CONTENT.md`. The rendered video contains
copyrighted pictures: decide where it may be published before sharing it.
