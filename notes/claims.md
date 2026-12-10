# Claims ledger

Every number and factual sentence of the narration (`storyboard.yaml`), with where it comes from.
`invoke verify` fails when a number written in digits in the storyboard is not in the "Said"
column below. Change the script and this file together.

Sources, as read on 2026-12-10:

- **paper**: `cneuromod.paper` at `c9525d4` (bioRxiv preprint, doi:10.64898/2026.12.02.770826).
  File names are under `paper/`.
- **STATS**: `paper/_stats.py` of the same checkout, evaluated; it reads the tables of
  `cneuromod.all.statistics` at `3fb6d56`.
- **comparison**: `datasets_tidy_per_subject.csv` of `dataset_comparison` at `69aebaf` (19 datasets).
- **CCN list**: the Algonauts 2027 announcement on the comp-neuro mailing list
  (lists.cnsorg.org, thread BMBS7KE7KI6ZZPB57RHBRZ4TWWEX2IJ7), read through a web search summary
  only, not opened.

| Said | Scene | Source | Value in the source |
| --- | --- | --- | --- |
| Six people | hook | STATS `n_subjects` | 6 |
| More than five years | hook | paper `intro.md`, abstract | "Over more than five years" |
| Watched films, listened to stories, played videogames | hook | paper `intro.md`, table of categories | Movies, Stories, Videogames |
| An encoding model uses a network to predict brain activity | encoding | paper `intro.md`, first paragraph | "trained to predict neural activity directly from rich stimuli, using the representations of artificial neural networks" |
| Imitating one person needs many hours, of many kinds | encoding | paper `intro.md`, abstract | "requires many hours of their brain and behavioural data, across many cognitive domains" |
| Most datasets scan many people briefly | landscape | paper `intro.md` | "Classical large-scale neuroimaging initiatives have been designed for breadth" |
| Or go deep in a single domain | landscape | paper `intro.md` | "each tends to optimize for depth within one specific cognitive domain, such as vision, language, or audition" |
| 183 hours per participant on average | landscape | STATS `fmri_per_subject_h` | 183 (953 h in total) |
| The most among the datasets we compared | landscape | comparison, fMRI; paper Fig. 1 caption | CNeuroMod 158.9 h, then IBC 40.0 h, NSD 35.5 h. The comparison table holds an older, lower CNeuroMod figure than STATS; the ranking is the same |
| 23 datasets | landscape | STATS `n_datasets` | 23 |
| The largest part is movies | movies | STATS, fMRI per subject by category | Movies 74.2 h, Videogames 45.6 h, Taskscapes 37.7 h, Stories 14.3 h, Localizers 10.6 h |
| About 60 hours of Friends per participant | movies | STATS, `friends`, fMRI per subject | 61.9 h |
| Brain on the same clock as the video | movies | paper `data_overview.md`, friends | "brain responses synchronized to visual frames, audio samples and time-stamped transcripts" |
| With heartbeat and breathing | movies | paper `data_overview.md`, summary statistics | ECG 470 h, photoplethysmography 491 h, respiration 535 h |
| Classic localizers and controlled tasks | localizers | paper `intro.md`, table of categories | Functional localizers (4 datasets), Taskscapes (5 datasets) |
| A last set of very different films tests generalization | movies | paper `data_overview.md`, ood | "out-of-distribution compared to other movie datasets, to test the generalization of brain encoding models" |
| A controller built for the scanner | videogames | paper `intro.md` | "a custom fiber-optic controller developed specifically for the project" |
| Shinobi and three Super Mario games | videogames | paper `data_overview.md`, videogames | `shinobi`; `mario` (Super Mario Bros.), `mariostars` (its All-Stars remake), `mario3` (Super Mario Bros. 3) |
| Every button press is recorded | videogames | paper `data_overview.md`, mario3 | replay files; to be checked against the bundle events when the scene is built |
| Stimulus, brain, gaze, body, actions from the same person | omni | paper `intro.md`, abstract | "what the person sees and hears, the language they encounter, where they look, what they do and how their body responds" |
| What an omnimodal model of an individual brain is trained on | omni | paper title and abstract | "omnimodal models of each individual" |
| The Algonauts challenge used the movies in 2025 | algonauts | paper `usage_notes.md`, section 1 | "predict fMRI responses in 1,000 cortical parcels from multimodal movie features"; `friends`, `movie10`, `ood` |
| Its 2027 edition moves to the videogames | algonauts | paper `data_overview.md`, mariostars and mario3; CCN list | "a subset of the fMRI data will be released for the Algonauts Project 2027 Challenge" |
| Open for five of the six participants | takeaway | paper `intro.md`, abstract | "openly for five of the six participants" |
| cneuromod.ca | takeaway | Lune Bellec, 2026-12-10; checked with an HTTP request the same day | resolves to the dashboard |
| (picture) DeepGaze marker on the movie | movies | `cneuromod.dash.code` `FORMAT.md`; `friends.dash` `CLAUDE.md` | gaze predicted by DeepGaze MR from the video alone; Friends has no measured eye tracking, so the marker is labelled "model prediction" |

## Left out for lack of a source

- The number of teams in Algonauts 2025 ("60+" in the plan): not in the paper, not found online.
  It is not said in the script. Give a source to put it back.
