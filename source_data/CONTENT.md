# Source data contents

After `invoke fetch`, the bundles, stimuli, sites, tables and logos symlink to data already on
disk in sibling repositories, and the sprites, the authors, the pictures of the title card, those of the taskscapes scene and
the narration are written from their source:

- `bundles/friends/` — the full dashboard bundle built by `friends.dash` (`output_data/bundle`):
  parcel time series, physiology, events and the surface atlas of the runs it holds.
  The `movies` scene reads one run of it, and the `hook` scene one run of each of the six
  participants (sub-01 to sub-06), each on the episode its clip is cut from.
- `bundles/shinobi/`, `bundles/mario/`, `bundles/mariostars/`, `bundles/mario3/` — the full
  dashboard bundles built by `shinobi.dash`, `mario.dash`, `mariostars.dash` and `mario3.dash`
  (`output_data/bundle`): the same contents, with the game events and the button presses in the
  events, and the gameplay video of each run (`stim/<segment>/video.mp4`, the participant's
  replays put back on the run clock, silent). The `videogames` scene cuts its clips from them.
- `stimuli/friends/` — the original Friends stimulus files (`.mkv`) of the `cneuromod.all`
  superdataset (`friends/bids/stimuli`). Only the files whose content is present can be used.
- `stimuli/movie10/`, `stimuli/ood/` — the original movie10 and ood stimulus files (`.mkv`) of
  the `cneuromod.all` superdataset (`movie10/bids/stimuli`, `ood/bids/stimuli`), for the mosaic
  of the `movies` scene and the 2025 card of the `algonauts` scene
  (both also show Friends). Only the files whose content is present can be used.
- `sites/floc/` — the site built by `floc.dash` (`output_data/site`), the fLoc page of the
  dashboard. The `localizers` scene reads `data/sub-01/`: `entry.json` (the views, and per set of
  areas the name, category and colour of each area), the surface montage `surf_bg.webp` and the
  label picture of the released task ROIs, `surf_labels_task.png` (area index + 1 per pixel).
- `sites/things/` — the site built by `things.dash` (`output_data/site`), the THINGS page of the
  dashboard. The `taskscapes` scene reads `data/index.json` (the list of concept pictures),
  `data/concepts/<concept>.webp` (public-domain THINGSplus pictures of the concepts, 96 px, for
  its wall; not the stimuli) and `data/sub-01/`: `entry.json` (the layer `rois` and, per area,
  the ranking `mean` with its top images), `surf_bg.webp` and `surf_labels_rois.png`.
- `things_pictures/` — the pictures of the piles of the `taskscapes` scene, written by
  `invoke fetch-things-pictures` (`things_pictures:` in `invoke.yaml`) from the source_data of
  `things.dash`: for the top images of the ranking `mean` of FFA and EBA of sub-01, the picture
  the THINGS page shows, whole and scaled down to fit 640 px: `concept-<concept>.png` (THINGSplus,
  public domain) or `open-<file>.png` (openly licensed, some with conditions: attribution, no
  derivative, non-commercial). `pictures.json` lists them per area in the order of the ranking
  (`image`, `category`, `concept`, `file` or null when the page has no picture, `credit`:
  `author`, `licence`, `licence_url`, `source`). Not tracked.
- `tables/comparison/` — the `output_data` of `dataset_comparison`: `datasets_tidy_per_subject.csv`
  and `datasets_tidy_total.csv`, one row per dataset and modality (public numbers, curated from
  the publications). The `landscape` scene draws Figure 1 of the paper from them.
- `tables/cneuromod/` — the `output_data` of `cneuromod.all.statistics`:
  `cneuromod_tidy_per_subject.csv` gives the CNeuroMod fMRI hours per dataset, whose sum is the
  hours per participant quoted in the paper and said in the `landscape` scene, and the category
  of each dataset with the modalities it has, which the end of that scene draws.
- `logos/` — the content of the cneuromod.ca site (`../cneuromod.ca/content`), linked. The
  `credits` scene reads three logos in it: `collaborators/collaborators/logo_neuromod_white.png`,
  `about/about/logo_udem_white.png` and `about/about/logo_ciusss_white.png`.
- `sprites/` — one picture of a character per game of the Algonauts 2027 challenge (`mario.png`,
  `mariostars.png`, `mario3.png`, `shinobi.png`), written by `invoke fetch-sprites` from the
  pictures of a slide deck and one picture on disk (`sprites:` in `invoke.yaml`). The
  `algonauts` scene shows them on its 2027 card. Game artwork: not tracked.
- `credits/authors.json` — the title of the paper, its DOI and its authors in its order
  (`{source, title, doi, authors: [name]}`), written by `invoke fetch-authors` from the paper's
  `index.md` (its first heading and its front matter). The `title` scene shows the title and
  the DOI, the `credits` scene lists the authors.
- `title/` — the pictures of the `title`, `algonauts` and `takeaway` scenes, written by `invoke fetch-title-art`
  (`title_art:` in `invoke.yaml`): `background.png`, the NeuroMod mark in relief, the picture
  behind the first slide of a slide deck, and `logo_neuromod_white.svg`, the NeuroMod logo as a
  drawing, copied from a file on disk, and `logo_conp_white.png`, the logo of the Canadian
  Open Neuroscience Platform, downloaded from conp.ca (the `takeaway` scene shows it with the
  NeuroMod logo), and `logo_algonauts.png`, the logo of the Algonauts Project with its name,
  downloaded from algonautsproject.com (the first card of the `algonauts` scene shows it).
  Not tracked.
- `narration/` — the narrator's recording of each scene, `<scene>.wav` (mono, 48 kHz), cut by
  `invoke fetch-narration` out of the raw recordings (the `source` of the asset, a folder of
  unedited files with several takes and scenes per file): the segments of `narration.cuts` in
  `invoke.yaml`, each cut in the silence near its times, high-passed at 70 Hz, with the steady noise of
  the room turned down by up to `narration.denoise_db` (measured in the silences of each raw
  recording) and brought to a common speech level. `cuts.json` records, per scene, the segments as cut, the gain, and the
  words of the script that faster-whisper did not hear in the cut. Read by `invoke run-voice`
  when `voice.backend` is `recorded`. The scenes `landscape` and `algonauts` have no file yet:
  they are not recorded whole, and get the scratch voice meanwhile (`voice.fallback`). Not tracked.
- `music/razorgirl.flac` — the track of the music bed, downloaded by `invoke fetch-music` from
  the media server of DEF CON: "Razorgirl" by Dubvirus, DEF CON 24 soundtrack (Gravitas
  Recordings). Copyrighted and not cleared for reuse: a draft, pending permission. Not tracked.
- `scanner/cneuromod_fmri.wav` — a recording of the CNeuroMod scanner running the BOLD
  sequence (9.5 s, mono, 48 kHz; TR 1.49 s, 15 shots a TR), copied by `invoke fetch-scanner`.
  CC0, by the CNeuroMod team. Cut into its shots for the opening sound (`music.intro`). Not
  tracked.
- `MANIFEST.json` — what each asset resolved to, written by `invoke fetch`.

This is registered-access CNeuroMod data and copyrighted stimuli. Nothing here is tracked by git
except this file and `MANIFEST.json`. A `fetch` that fails means the sibling repository is not at
the path given in `invoke.yaml`: pass `--source` to the matching `fetch-{name}` task.
