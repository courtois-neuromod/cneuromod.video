# CLAUDE.md

Guidance for Claude Code in this repository.

## Overview

`cneuromod.video` builds a video presenting the CNeuroMod dataset paper, from code. It follows the
airoh-project template: `invoke` tasks in `tasks.py`, configuration in `invoke.yaml`, Python logic
in `analysis/`, inputs in `source_data/`, results in `output_data/`. Read `tasks.py` first.

## Commands

```bash
uv run invoke fetch         # link the source assets, write source_data/MANIFEST.json
uv run invoke fetch-music    # download the track of the music bed (files.music)
uv run invoke fetch-scanner  # copy the recording of the scanner (files.scanner)
uv run invoke fetch-narration   # cut the narrator's recording of each scene (narration.cuts)
uv run invoke run-voice --dry-run   # length of the script, per scene and in total
uv run invoke run-voice     # voice and word times of each scene (voice.backend)
uv run invoke run           # voice -> clips -> scenes -> audio -> video (skips what exists)
uv run invoke run --force   # clean, then run from scratch
uv run invoke run-review    # contact sheet of every scene, under output_data/review/
uv run invoke run-smoke     # first second of every scene, under output_data/smoke/
uv run invoke verify        # code, config, data and docs agree; numbers said are in the ledger
uv run invoke clean         # remove computed outputs, never source_data/
```

## Conventions

- Tasks are named `fetch-{name}`, `run-{name}` and `clean-{name}`; `fetch`, `run` and `clean` call
  them in their bodies (a `pre=` chain does not fire when a task is called as a function).
- Every `run-{name}` skips when its output exists. Editing a scene page does not invalidate
  anything: `clean-scenes` (and `clean-clips` after a change of time range), then `run`. After a
  change of the narration or of a voice setting: `clean-voice`, which removes all that is timed
  by the voice. A voice file made from another script stops `run` and `verify`.
- A scene with no line is silent and lasts its `silence_s` (the `credits` card): the one typed
  duration of the video. Its voice file is silence, it has no caption band, and its page draws
  on the whole frame. A scene with lines must not set `silence_s`.
- Time comes from the voice, never from a typed duration. A scene lasts as long as its voice
  file says (`analysis/timeline.py`); a visual beat is keyed to an anchor of a line
  (`config.anchors` in the scene page), so the recording can replace the scratch voice with no
  other change. Do not write a beat as a number of seconds when a word can time it.
- The first scene with lines starts with `voice.lead_in_ms` of silence (its voice file holds
  it, its line times count it), so a web player slow to start its sound does not cut the first
  word; the music fades in over it (`music.fade_in_s`). After a change: `clean-voice`, `run`.
- A frame is a pure function of its index. Scene code must not read the wall clock, use
  `requestAnimationFrame` timing or play a `<video>`: stimulus pictures come from the clip frames.
- A scene page is a module under `scenes/js/` with `load(config, canvas)` and `draw(state, {i, tau})`,
  registered in `scenes/js/main.js`. Colours, type, easing and text helpers come from
  `scenes/js/theme.js`; its text helpers throw when a string does not fit, which fails the render.
- The scenes read dashboard bundles in the format of `cneuromod.dash.code` (`FORMAT.md` there) and
  adapt its lanes; keep the display conventions of the player (colour map, hemodynamic shift).
- The video has no stimulus sound. Never read an audio track from a stimulus.
- The music under the narration is set by `music:` in `invoke.yaml` and mixed by `run-audio`
  (`analysis/audio.py`): it is turned down while a line is said, from the line times of the voice
  files, never from typed times. Where the track sits is set the same way: `music.cues` pin
  moments of the track to the start of scenes or to the end of their last line, and the speed between two cues and the start
  follow from the timeline (a `music.repeat`, now null, can fill a gap near the track's own tempo). The
  video opens on the sound of a scanner (`music.intro`, `analysis/mri.py`): synthesised from an
  EPI gradient waveform, blended (`music.intro.recorded`) with the shots of a recording of the
  CNeuroMod scanner running the BOLD sequence (`files.scanner`, CC0, by the CNeuroMod team),
  laid on the same clock. No other recording. It speeds up and swells to an apex in the pause
  after the last word of the hook (`music.intro.apex`, within its `pauseAfterMs`), stops, and
  its echo dies away before the next line. With `music.intro.plain` it is the recording
  alone, low under the voice and opening up
  when it stops, then fading out.
  After a change of `music:`: `clean-audio`, then `run`. The
  current track is under CC BY 4.0, credited on the credits card.
- The `edge` voice backend sends the text of the script to an online service. Keep anything that
  is not meant to be public out of the narration while that backend is in use.
- Nothing under `source_data/` or `output_data/` is tracked except `CONTENT.md`, `MANIFEST.json`
  and `PROVENANCE.json`. Never commit a stimulus frame, a voice file or a video, nor a game
  sprite or a logo (`source_data/sprites/`, `source_data/logos/`, `source_data/title/`).
- Six assets are not links to a sibling folder of data: `logos` links the content of the
  cneuromod.ca site, and `fetch-sprites`, `fetch-authors`, `fetch-title-art`,
  `fetch-things-pictures` and `fetch-narration` write `source_data/sprites/`,
  `source_data/credits/authors.json`, `source_data/title/`, `source_data/things_pictures/`
  and `source_data/narration/` from their `source` (a slide deck, the paper, a slide deck,
  the source_data of things.dash, a folder of raw recordings); `fetch-title-art` also
  downloads the logos of CONP and of the Algonauts Project from the `url` of their entries.
  A seventh, `music`, is downloaded by `fetch-music` from its `url`, and an eighth,
  `scanner`, is copied (not linked) by `fetch-scanner` from its `source`.
- The narrator's recordings are cut from code: to take another take of a scene or move a cut,
  change its entry in `narration.cuts` (`invoke.yaml`), then `fetch-narration --scene <id>`
  and, with the `recorded` backend, `clean-voice` and `run`. Never edit a file of
  `source_data/narration/` by hand. With that backend the pauses inside a scene are the
  narrator's: `pauseAfterMs` only applies after the last line of a scene. A scene with no
  recording gets the scratch voice while `voice.fallback` is `edge`; once it is recorded its
  voice file stops `run` until `clean-voice`.
- The pictures of the taskscapes scene follow the THINGS page of the dashboard: never a
  stimulus, an openly licensed picture is drawn whole (no crop) and credited in the frame.
  After a rebuild of things.dash: `fetch-things-pictures`, then `clean-scenes` and `run`.
- The captions are burned in: `scenes/js/captions.js` draws the line being said in the bottom
  `video.caption_height` pixels of every frame. A scene page draws above `config.stage_height`
  and says so with `export const stage = true`; a page without it is shown scaled down to fit
  above the band, which is a stopgap until its layout is redone. `run-review` shades the band.
- After building or changing a scene page, run `run-review --scene <id>` and read its sheet for
  overlap, clipped text and empty frames before rendering the scene.
- Update `source_data/CONTENT.md` and `output_data/CONTENT.md` when assets or outputs change.

## Script

`storyboard.yaml` holds the scenes with their narration; `notes/understanding.md` says what the
video is about and for whom; `notes/claims.md` maps every number and factual sentence said to its
source. Change the script and the ledger together. The process follows the `paper2video` skill
(Lunamos/paper2video): understand, write the script, check its length, then voice, then picture.

Writing for the ear:

- Short sentences, one idea each. One number per sentence, rounded when the exact value adds nothing.
- Concrete nouns. No list of three or more items read out without the picture changing on each.
- Name institutions and projects, not authors.
- The caption (`text`) is written as read; the spoken form (`tts`) spells out numbers, acronyms and
  addresses when a voice would get them wrong.
- No stretch over about 20 s without a new real visual.

Hard rules for the picture:

- No number counts up. A number appears at its value.
- No full-frame zoom or shake.
- Bars start at zero unless the axis is logarithmic, and then it says so.
- An illustration that is not data is labelled "schematic".
- Charts are drawn from real data, read from the source tables, never typed in.
