# CLAUDE.md

Guidance for Claude Code in this repository.

## Overview

`cneuromod.video` builds a video presenting the CNeuroMod dataset paper, from code. It follows the
airoh-project template: `invoke` tasks in `tasks.py`, configuration in `invoke.yaml`, Python logic
in `analysis/`, inputs in `source_data/`, results in `output_data/`. Read `tasks.py` first.

## Commands

```bash
uv run invoke fetch         # link the source assets, write source_data/MANIFEST.json
uv run invoke run-voice --dry-run   # length of the script, per scene and in total
uv run invoke run           # clips -> shots -> video (skips what exists)
uv run invoke run --force   # clean, then run from scratch
uv run invoke run-smoke     # first second of every shot, under output_data/smoke/
uv run invoke verify        # code, config, data and docs agree; numbers said are in the ledger
uv run invoke clean         # remove computed outputs, never source_data/
```

## Conventions

- Tasks are named `fetch-{name}`, `run-{name}` and `clean-{name}`; `fetch`, `run` and `clean` call
  them in their bodies (a `pre=` chain does not fire when a task is called as a function).
- Every `run-{name}` skips when its output exists. Editing a scene or the storyboard does not
  invalidate anything: `clean-shots` (and `clean-clips` after a change of time range), then `run`.
- A frame is a pure function of its index. Scene code must not read the wall clock, use
  `requestAnimationFrame` timing or play a `<video>`: stimulus pictures come from the clip frames.
- The scenes read dashboard bundles in the format of `cneuromod.dash.code` (`FORMAT.md` there) and
  adapt its lanes; keep the display conventions of the player (colour map, hemodynamic shift).
- The video has no stimulus sound. Never read an audio track from a stimulus.
- Nothing under `source_data/` or `output_data/` is tracked except `CONTENT.md`, `MANIFEST.json`
  and `PROVENANCE.json`. Never commit a stimulus frame or a video.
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
