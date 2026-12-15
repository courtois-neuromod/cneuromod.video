# cneuromod.video

Builds the video that presents the CNeuroMod dataset paper, from code. Built on the
[airoh-project](https://github.com/airoh-pipeline/airoh-project) template
([`airoh`](https://pypi.org/project/airoh/) tasks on the [`invoke`](https://www.pyinvoke.org/) runner).

```bash
uv sync
uv run invoke fetch       # link the dashboard bundles and the stimulus files of sibling repositories
uv run invoke run         # voice -> clips -> scenes -> audio -> output_data/video.mp4
uv run invoke run-smoke   # the first second of every scene, under output_data/smoke/
```

Needs `ffmpeg` and Google Chrome (or Playwright's Chromium, see `video.browser_channel` in
`invoke.yaml`). The scratch voice (`voice.backend: edge`) needs the network: it sends the text of
the script to Microsoft's online voices, and the model that times the words is downloaded from
Hugging Face on first use.

## How it works

- `storyboard.yaml` lists the scenes of the video, each with its narration (`lines`), the page
  that draws it and the shots it shows. A shot is a time range of one stimulus file, with the run
  of a dashboard bundle recorded on it or alone (a tile of a mosaic).
- `notes/understanding.md` says what the video is about and for whom; `notes/claims.md` maps every
  number and factual sentence of the narration to its source. `verify` fails on a number said that
  is not in the ledger.
- `notes/youtube.txt` is the description of the video on YouTube, to paste as is: links, authors,
  credits and chapters. It is written by hand: the chapter times are those of the scenes in the
  current video, to update after a change of the voice.
- `run-voice --dry-run` estimates the length of the narration from reading speed, per scene and in
  total.
- `run-voice` makes the voice of each scene and times every word of it (`analysis/voice.py`):
  a scratch voice from edge-tts, the narrator's recording per scene
  (one file per scene under `source_data/narration/`), or no sound at all (`voice.backend`). Word times come from
  faster-whisper, aligned to the script. With the recording and `voice.fallback: edge`, a scene
  not recorded yet keeps the scratch voice, at the speech level of the recordings.
- `fetch-narration` cuts those recordings out of the narrator's raw files (`analysis/narration.py`):
  `narration.cuts` in `invoke.yaml` names, per scene, a file and rough times around the take
  to use. The steady noise of the room is turned down first (`narration.denoise_db`, measured in the
  silences of each raw file). The cut is made in the silence near those times, levelled, then heard with
  faster-whisper and compared with the script. Listen to the files: tone, breaths and clicks
  are not checked.
- The timeline (`analysis/timeline.py`) comes from the voice files: a scene lasts as long as its
  voice, and the anchors of its lines give the times of its visual beats. Nothing is timed by a
  typed duration, so replacing the scratch voice with the recording retimes the video. The one
  exception is a scene with no line (the `credits` card), which is silent for its `silence_s`.
- `run-clips` cuts the stimulus frames of each shot straight from the original video file with
  ffmpeg, resampled to the video's frame rate. The clips of the games are the gameplay videos
  of the dashboard bundles, at their own size or enlarged by a whole factor, with square pixels (`scaling: neighbor`). No sound is read: the video has no stimulus sound.
- `run-scenes` opens the scene page (`scenes/`) in a headless browser, draws every frame for its
  own time and screenshots it, then encodes the frames. A frame depends on its index only, never
  on how fast the page draws. A scene with no page yet is drawn as a placeholder card: its title,
  the description of its picture and the caption being said.
- `run-audio` places the voice of each scene on the timeline and brings the whole to
  `voice.loudness_lufs`, then puts the music of `music.track` under it (`music:` in
  `invoke.yaml`): at `under_db` while a line is said, at `open_db` in a longer silence and on the
  credits. The track is laid by `music.cues`: moments of the track, each on the start of a
  scene or on the end of its last line (`at: said`), with, when `music.repeat` is set (now null), one stretch of it played twice, each stretch between two cues
  at the one speed that brings both on time (pitch kept). Before the track comes in, the video
  opens on the sound of a scanner (`music.intro`): an EPI sequence synthesised from its gradient
  waveform (`analysis/mri.py`), giving way to the shots of a recording of the CNeuroMod scanner
  running the BOLD sequence (CC0, by the CNeuroMod team) laid on the same clock, with a low-pass that wobbles once a TR and opens wider TR by TR.
  It speeds up and swells to an apex in the pause after the hook line, stops, and its echo dies
  away before the title line. With `music.intro.plain` (the current setting) it is the recording
  alone, low under the voice and opening up when it stops, then fading out. `run-video` joins the scenes in storyboard order with that sound. The current track
  is under CC BY 4.0 ("Eyeless (Retrowave)" by Never Sleep, OpenGameArt) and credited on the credits card; set `music.track` to null
  for the narration alone.

The scenes do not show the dashboards themselves. They read the same data (the bundle format of
`cneuromod.dash.code`) and redraw its visualizations full-frame, with no borders or controls:
`scenes/js/viz.js` adapts the brain, physiology and subtitle drawing of the cndash player.

Steps skip what already exists. After editing a scene page, run `invoke clean-scenes` then
`invoke run`; after changing a shot's time range, `invoke clean-clips` as well; after changing the
narration or a voice setting, `invoke clean-voice`, which removes everything timed by the voice.

## Tasks

| Task | Description |
| --- | --- |
| `fetch` | Links every asset and writes `source_data/MANIFEST.json` |
| `fetch-friends-bundle` | Links the full Friends dashboard bundle (`--source PATH`) |
| `fetch-friends-stimuli` | Links the original Friends stimulus files (`--source PATH`) |
| `fetch-movie10-stimuli` | Links the original movie10 stimulus files (`--source PATH`) |
| `fetch-ood-stimuli` | Links the original ood stimulus files (`--source PATH`) |
| `fetch-shinobi-bundle`, `fetch-mario-bundle`, `fetch-mariostars-bundle`, `fetch-mario3-bundle` | Link the full dashboard bundle of a videogame, with its gameplay videos (`--source PATH`) |
| `fetch-floc-site` | Links the site of the fLoc page of the dashboard, built by `floc.dash` (`--source PATH`) |
| `fetch-things-site` | Links the site of the THINGS page of the dashboard, built by `things.dash` (`--source PATH`) |
| `fetch-things-pictures` | Writes the pictures of the piles of the taskscapes scene, with their credits, from the pictures `things.dash` downloaded (`--source PATH`: its source_data) |
| `fetch-comparison-tables` | Links the tables of the dataset comparison, Figure 1 of the paper (`--source PATH`) |
| `fetch-cneuromod-tables` | Links the CNeuroMod statistics tables, hours per dataset (`--source PATH`) |
| `fetch-logos` | Links the content of the cneuromod.ca site, for the logos of the credits (`--source PATH`) |
| `fetch-sprites` | Writes the picture of a character per game, from a slide deck and a picture on disk (`--source PATH`: the deck) |
| `fetch-authors` | Writes the title, the DOI and the authors of the paper, from its `index.md` (`--source PATH`) |
| `fetch-narration` | Cuts the narrator's recording of each scene out of the raw recordings, turns its background noise down, levels it and compares it with the script (`--source PATH`: the folder of raw recordings; `--scene`) |
| `fetch-title-art` | Writes the pictures of the title, algonauts and takeaway cards, from a slide deck, a picture on disk and two downloaded, from conp.ca and algonautsproject.com (`--source PATH`: the deck) |
| `fetch-music` | Downloads the track of the music bed (`files.music`) to `source_data/music/` |
| `fetch-scanner` | Copies the recording of the scanner (`files.scanner`) to `source_data/scanner/` (`--source PATH`, `--link`) |
| `run` | `run-voice`, `run-clips`, `run-scenes`, `run-audio`, `run-video`; `--force` cleans first |
| `run-voice` | Makes the voice and word times of each scene (`--scene`); `--dry-run` only prints lengths from reading speed |
| `run-clips` | Cuts the stimulus frames of each shot (`--scene`, `--smoke`) |
| `run-scenes` | Draws and encodes each scene (`--scene`, `--smoke`) |
| `run-review` | Writes a contact sheet per scene, `output_data/review/` (`--scene`) |
| `run-audio` | Joins the narration into `output_data/audio.wav` at `voice.loudness_lufs`, with the music of `music.track` under it |
| `run-video` | Joins the scenes into `output_data/video.mp4`, with the sound track (`--smoke`: silent) |
| `run-smoke` | First second of every scene, end to end |
| `verify` | Checks that code, config, data and docs agree, that the numbers said are in the ledger, and that the voice files match the script |
| `clean` | Removes all computed outputs |
| `clean-voice` | Removes the voice files and everything timed by them (clips, scenes, audio, video) |
| `clean-clips`, `clean-scenes`, `clean-audio`, `clean-video` | Remove one step's outputs (and the video joined from them) |
| `clean-music` | Removes the track downloaded by `fetch-music` |
| `clean-scanner` | Removes the recording copied by `fetch-scanner` |
| `clean-source` | Removes the links to the source assets, and the sprites, authors, title pictures, taskscapes pictures and narration written from theirs |
| `clean-friends-bundle`, `clean-friends-stimuli`, `clean-movie10-stimuli`, `clean-ood-stimuli`, `clean-shinobi-bundle`, `clean-mario-bundle`, `clean-mariostars-bundle`, `clean-mario3-bundle`, `clean-floc-site`, `clean-things-site`, `clean-comparison-tables`, `clean-cneuromod-tables`, `clean-logos` | Remove one asset's link |
| `clean-sprites`, `clean-authors`, `clean-title-art`, `clean-things-pictures`, `clean-narration` | Remove what `fetch-sprites`, `fetch-authors`, `fetch-title-art`, `fetch-things-pictures` and `fetch-narration` wrote |

## Status

The script is written and timed with a scratch voice (about 2:43 with the credits). The scenes
come in this order: `hook`, `title`, `encoding`, `landscape`, `movies`, `videogames`,
`localizers`, `taskscapes`, `omni`, `algonauts`, `takeaway`, `credits`. All of them have a picture:
`hook` brings in six viewers one after the other, from the first statement of its line to the
last, one per participant, three on each side of the
frame: a clip of Friends that holds on one of its six main characters and, beside it, the
cortical surface of the participant watching that clip (the female participants on the left with
the female characters, the male participants on the right with the male characters); the four
statements of its line come between them (6 people, 1 MRI scanner, 1–2 scans / week, 5+ years);
`encoding` and `omni` are one diagram in two states, whose stimulus, brain and streams are
recordings and whose other parts are drawn and labelled "(schematic)": in `encoding`, the take
of Friends of the hook with the cortical surface of sub-03 watching it and the traces of the
three parcels that vary most, a drawn network and its drawn prediction, then "Many hours" and
the icons of the categories as "Many kinds"; in `omni`, a run of Super Mario Bros. (sub-01)
with its brain traces, a drawn gaze (no gaze is measured in the bundles), its pulse and
breathing and its button presses on one clock, the loop from the actions back to the game, and
the network renamed "Omnimodal model", which predicts every stream, in the silence after the last line; `landscape` is Figure 1 of the paper drawn
from its tables (hours per participant against participants, the broad datasets, then the deep
ones, then CNeuroMod, each named by one word, as the narration is burned in below; then the CNeuroMod dot alone opens into its radar chart, and the
categories of stimuli come beside it as icons, each lighting the axes of the chart its datasets
contribute to; the number of datasets, which is not said, comes above them with the
heading "Domains", and each category as the narration names it); `movies` opens on that last picture and keeps its movies icon,
plays Friends (sub-03) small on the right, moves the frame to the left and adds the cortical
surface, then the physiology streams, and ends on a mosaic that fills one clip at a time (the
Friends seasons, the movie10 films and the ood segments whose files are on disk); `videogames`
follows the same grammar: its icon comes large and lights up as the participants are said to play,
Shinobi III comes large beside it, then moves into its quadrant of a frame of four clips as the
three others land (Super Mario Bros., Super Mario All-Stars, Super
Mario Bros. 3), then the Super Mario Bros. clip (sub-01, World 1-1) stays with the level being
played as a chip and the game events as badges on its picture, a controller pictogram that
lights the buttons held, the button presses of the last 8 s as a roll under a row of the game
events, and last the cortical surface of the same run; `localizers` brings its icon the same
way, then the cortical surface of sub-01 (lateral, medial and ventral views) on which the areas
of the fLoc localizer light up one category at a time, each with its names (faces, places,
bodies), read from the fLoc page of the dashboard; its retinotopy maps and its card for the
other categories are not built; `taskscapes` opens on that surface with its own icon, moves it
to the left beside a wall of object pictures, then, for the face area (FFA) and the body area
(EBA) in turn, shows two of the pictures the area responded to most in CNeuroMod-THINGS large,
then shrinks them into a pile of its top ten, with a ring on the area, read from the THINGS page
of the dashboard (openly licensed pictures close to the stimuli, credited, not the stimuli);
`algonauts` shows one card per edition of the challenge: the 2025 card says "Brain encoding
challenge" while the first line is said, then fills with clips of
Friends, movie10 and ood, then dims as an arrow leads to the 2027 card, with the address of the
challenge and a character of each of its four games, which hops in from the right edge of the
frame to its place, each year appearing as it is said; `credits` is a silent card on the whole
frame, with the NeuroMod logo, cneuromod.ca, the authors of the paper, the funders and the logos
of the two institutions; `takeaway` is three rows, each with a part of the narration: "Open data", the logo and
the portal of the Canadian Open Neuroscience Platform, then the NeuroMod logo and cneuromod.ca; `title` is the title card: the NeuroMod mark in relief as a backdrop,
the NeuroMod logo, the title of the paper and the address of its preprint, each with a word of
the line. Not built yet: the narrator's recording and the cover. The line being said is burned into the
bottom of every frame (`video.caption_height`), so the video can be followed with the sound off;
every scene is laid out above that band.

## Data

All inputs are registered-access CNeuroMod data and copyrighted stimuli, linked from sibling
repositories and never tracked here; see `source_data/CONTENT.md`. The rendered video contains
copyrighted pictures: decide where it may be published before sharing it.
