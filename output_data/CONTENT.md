# Output data contents

Once the pipeline has run:

- `voice/` — one `.json` per scene: the narration of each scene, by `invoke run-voice`: `backend`
  (the one that made the file: `edge` for a scene that stands in for a missing recording),
  `script_sha` (fingerprint of the lines and voice settings it was made from), `audio`,
  `duration_s`, and `lines`, each with `text`, `tts`, `start_s`, `end_s`, `pause_after_s`, `words`
  (`text`, `start_s`, `end_s` of every caption word) and `anchors` (`word`, `t_s`). Times are in
  seconds from the start of the scene; in the first scene with lines (`hook`) they count the
  `voice.lead_in_ms` of silence that opens the video. A scene with no line (`credits`) has no line here, and
  lasts its `silence_s`.
- `voice/` also holds one `.wav` per scene, its voice (mono, 48 kHz), absent with `voice.backend: none`;
  for a scene with no line it is silence.
- `clips/<shot>/00001.jpg ...` — the stimulus frames of each shot, one per frame of the video,
  written by `invoke run-clips`.
- `scenes/` — one `.mp4` per scene, each rendered on its own (H.264, silent), by `invoke run-scenes`.
- `review/<scene>.png` — a contact sheet per scene, by `invoke run-review`: the first frame, the
  frame 0.8 s after each anchor and the last frame, each stamped with its time.
- `audio.wav` — the narration of the whole video on the timeline, at `voice.loudness_lufs`, by
  `invoke run-audio`; with the music of `music.track` under it, in stereo, when one is set, laid by `music.cues` and `music.repeat`. With `music.intro`, the video opens on the
  sound of a scanner running an EPI sequence (`analysis/mri.py`): synthesised, then the shots
  of a recording of the CNeuroMod scanner (`music.intro.recorded`), swelling to an
  apex after the hook line (with `music.intro.plain`, as now: the recording alone, low under
  the voice and opening up when it stops), and the track comes in at the start of the scene of its first cue, or with `music.enter` at the end of a word of a scene (now the word "the" of the title line) or of its last line. The
  current track is under CC BY 4.0, credited on the credits card.
- `video.mp4` — the scenes joined in storyboard order, with `audio.wav` as sound (AAC), by
  `invoke run-video`.
- `smoke/` — clips, scenes and a silent video for the first second of every scene, by
  `invoke run-smoke`.
- `PROVENANCE.json` — the commit, environment, inputs and output checksums, by `invoke run`.

Nothing here is tracked by git except this file and `PROVENANCE.json`: the frames and videos
contain copyrighted pictures.
