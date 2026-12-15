# Claims ledger

Every number and factual sentence of the narration (`storyboard.yaml`), with where it comes from.
`invoke verify` fails when a number written in digits in the storyboard is not in the "Said"
column below. Change the script and this file together.

Sources, as read on 2026-12-10 (the narration was shortened on 2026-12-11, with wording by Lune
Bellec where a row says so):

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
| One or two scans a week | hook | stated by Lune Bellec (2026-12-10); not in the paper | The paper gives no weekly rate. `session_counts.tsv` of `cneuromod.all.statistics` sums to 85 to 341 sessions per participant, so over five years the average is below one a week for some: the figure is the rate while a participant was scanned, to be confirmed |
| CNeuroMod was designed to train brain encoding models | encoding | paper `intro.md`, abstract | "The Courtois NeuroMod (CNeuroMod) project was designed to fill this gap. Its aim is to train omnimodal models of each individual"; an encoding model is the brain part of such a model |
| An encoding model uses a network to predict brain activity | encoding | paper `intro.md`, first paragraph | "trained to predict neural activity directly from rich stimuli, using the representations of artificial neural networks" |
| Training a personalized brain model takes a special kind of data | encoding | paper `intro.md`, abstract; wording by Lune Bellec, 2026-12-11 | "requires many hours of their brain and behavioural data, across many cognitive domains"; "personalized brain model" stands for the paper's model of an individual |
| (picture) One person, Many hours, Many kinds | encoding | paper `intro.md`, abstract | same sentence of the abstract: what the special kind of data is, written on the frame and no longer said |
| (picture) Clip, cortical surface and "Measured activity" traces | encoding | `friends.dash` bundle, sub-03, run `s05e02a`, from 313.2 s (the take of the hook) | the surface is coloured as in the player (z per parcel, shifted by 5 s); the traces are the three parcels whose activity varies most over the shot, on the same shift |
| (picture) Network and "Predicted activity" | encoding, omni | drawn for the video, each labelled "(schematic)" | no model was run: the predicted curve is made up and is not compared to the measured one |
| Most datasets scan many people briefly | landscape | paper `intro.md` | "Classical large-scale neuroimaging initiatives have been designed for breadth" |
| Or go deep in a single domain | landscape | paper `intro.md` | "each tends to optimize for depth within one specific cognitive domain, such as vision, language, or audition" |
| 183 hours per participant on average | landscape | STATS `fmri_per_subject_h` | 183 (953 h in total) |
| CNeuroMod goes deep, and across many domains | landscape | paper `intro.md`, abstract | "many hours of their brain and behavioural data, across many cognitive domains"; wording by Lune Bellec, 2026-12-14, replacing "deep and wide" |
| Those hours of experiments span movies, stories, videogames, taskscapes and localizers | landscape | paper `intro.md`, and its table of categories | "all of these domains, from movies and stories to videogames, taskscapes and localizers, were sampled in the same individuals"; the table has a sixth category, Others (anatomical, auditory and hardware validation data), which is not said |
| The largest part is movies | movies | STATS, fMRI per subject by category | Movies 74.2 h, Videogames 45.6 h, Taskscapes 37.7 h, Stories 14.3 h, Localizers 10.6 h |
| (picture) 74 h per participant beside the Movies tag, 14 h beside Stories | movies | STATS, fMRI per subject by category (`cneuromod_tidy_per_subject.csv`, summed over the datasets of the category) | Movies 74.2 h, Stories 14.3 h; shown on the mosaic only, after the line that says 60 hours of Friends. Stories has no scene of its own |
| About 60 hours of Friends per participant | movies | STATS, `friends`, fMRI per subject | 61.9 h |
| Brain on the same clock as a video | movies | paper `data_overview.md`, friends | "brain responses synchronized to visual frames, audio samples and time-stamped transcripts" |
| With the heartbeat and breathing | movies | paper `data_overview.md`, summary statistics | ECG 470 h, photoplethysmography 491 h, respiration 535 h |
| Personalized maps locate key brain areas: for faces, places and bodies | localizers | paper `intro.md`, table of categories; `floc.dash` site, `data/sub-01/entry.json`; "personalized maps of key brain areas" is wording by Lune Bellec, 2026-12-11 | "Standard tasks that map functional regions in each participant"; the three categories are those of the fLoc areas the scene draws (next row) |
| (picture) 11 h per participant, on average | localizers | STATS, fMRI per subject by category | Functional localizers 10.6 h |
| (picture) fLoc areas on the cortical surface of sub-01, named by category | localizers | `floc.dash` site, `data/sub-01/entry.json`, layer `task` (the released fLocVisionTask ROIs) | Faces: FFA, OFA, pSTS; Places: PPA, OPA, MPA; Bodies: EBA; names and colours as on the fLoc page of the dashboard, "Places" for its category `scene` |
| We can then track how these areas respond across an entire landscape of tasks | taskscapes | wording by Lune Bellec, 2026-12-11; paper `intro.md` | the paper defines a taskscape as one task sampled densely ("densely sampled experimental paradigms (which we term *taskscapes*)"), not as many tasks: "landscape of tasks" is the author's image, to be confirmed. The scene is an instance: the response of the fLoc face and body areas to the pictures of `things` |
| Such as thousands of pictures | taskscapes | paper `usage_notes.md`; `intro.md` | "thousands of object images in `things`"; unique images per participant drawn from 720 object categories of THINGS |
| The face area responds most to these images, the body area responds more to these | taskscapes | `things.dash` site, `data/sub-01/entry.json`, `rankings.FFA.mean.top` and `rankings.EBA.mean.top` | the 10 images with the highest GLMsingle beta averaged over the up-to-50 voxels of the fLoc area with the highest noise ceilings (the page's ranking "mean"; its ranking "best" is Fig. 5 of St-Laurent et al. 2026). "Face area" is FFA (fusiform face area), "body area" is EBA (extrastriate body area). The whole top 10 of each is shown, in the order of the ranking; the two that come large are chosen by eye among them (FFA: ranks 4 and 7; EBA: ranks 1 and 2) |
| (picture) 38 h per participant | taskscapes | STATS, fMRI per subject by category | Taskscapes 37.7 h |
| (picture) Wall and piles of object pictures | taskscapes | `things.dash` site, `data/index.json` (`pictures`, `concepts`, `open`) and `data/concepts/`; `source_data/things_pictures/pictures.json` | for each ranked image, the picture reviewed on that page: the THINGSplus public-domain picture of its concept or of a stand-in concept, or an openly licensed picture close to the stimulus, drawn whole and credited under its pile (author, licence); an image with no such picture is a card with its name. Never the stimuli, and the frame says so. The wall holds the concept pictures of that page (those ranked in an area of a participant), not all concepts of THINGS |
| (picture) Areas and rings on the surface of sub-01 | taskscapes | `things.dash` site, `data/sub-01/entry.json`, layer `rois` | the unsmoothed fLoc ROIs the ranking is made in, smaller than the released ROIs of the localizers scene; a ring is drawn around the centre of the pixels of an area in each view where it shows |
| A last set of very different films tests generalization | movies | paper `data_overview.md`, ood | "out-of-distribution compared to other movie datasets, to test the generalization of brain encoding models" |
| They play Shinobi and three Super Mario games | videogames | paper `data_overview.md`, videogames | `shinobi`; `mario` (Super Mario Bros.), `mariostars` (its All-Stars remake), `mario3` (Super Mario Bros. 3) |
| Every button press is recorded | videogames | paper `data_overview.md`, mario3; `mario.dash` bundle, `stim/<segment>/events.json` | replay files; the bundle holds one interval per press of each of the six buttons (left, right, up, down, jump, run), which the scene draws |
| (picture) 46 h per participant, on average | videogames | STATS, fMRI per subject by category | Videogames 45.6 h |
| (picture) Game names, level chip, KILL / HIT / POWER-UP badges | videogames | player `config.json` of the four game dashboards (`notice_html`, `video_events`); `mario.dash` bundle events | Shinobi III, Super Mario Bros., Super Mario All-Stars, Super Mario Bros. 3; the chip and badges are the `levels` track and the point tracks of sub-01, ses-001, run 1 |
| (picture) Controller pictogram | videogames | drawn for the video, labelled "schematic" | its layout is not that of the fiber-optic controller; only its lights are data |
| (picture) Clip, cortical surface, brain traces, pulse, breathing and button presses | omni | `mario.dash` bundle, sub-01, ses-001, run 1, from 270.6 s (World 1-1) | the streams of that run on one clock; the buttons shown are those pressed in the shot (left, right, jump, run) |
| (picture) Gaze row | omni | drawn for the video, labelled "(schematic)" | the bundles hold no measured gaze (`lanes.gaze: false`) |
| Stimulus, brain, gaze, body, actions from the same person | omni | paper `intro.md`, abstract | "what the person sees and hears, the language they encounter, where they look, what they do and how their body responds" |
| In a game, the actions change what comes next on the screen | omni | paper `data_overview.md`, videogames | the participants play the games; the stimulus is the gameplay their button presses produce |
| (picture) "Omnimodal model", which predicts every stream | omni | paper title and abstract | "omnimodal models of each individual, which relate what the person sees and hears, the language they encounter, where they look, what they do and how their body responds"; the word is written, not said, and no model was run |
| Teams compete to build the best brain encoding model in the Algonauts Project challenge | algonauts | paper `usage_notes.md`, section 1 (Gifford et al. 2025); the name "the Algonauts Project challenge", and no claim that every edition uses CNeuroMod, by Lune Bellec, 2026-12-10 | "This open competition invited participants to predict fMRI responses in 1,000 cortical parcels from multimodal movie features", with test sets "deciding the winners" |
| The Algonauts challenge used the movies in 2025 | algonauts | paper `usage_notes.md`, section 1 | "predict fMRI responses in 1,000 cortical parcels from multimodal movie features"; `friends`, `movie10`, `ood` |
| Its 2027 edition moves to the videogames | algonauts | paper `data_overview.md`, mariostars and mario3; CCN list | "a subset of the fMRI data will be released for the Algonauts Project 2027 Challenge" |
| (picture) Clips on the 2025 Algonauts card | algonauts | paper `data_overview.md`, friends, movie10, ood | `friends` and `movie10`, with `ood` "held out as the out-of-distribution test set" |
| (picture) The logo of the Algonauts Project on the 2025 card | algonauts | Lune Bellec, 2026-12-10; challenge page | the logo with its name, for a dark background, downloaded from algonautsproject.com by `fetch-title-art` |
| (picture) Four games on the 2027 Algonauts card | algonauts | Lune Bellec, 2026-12-10; challenge page, "Challenge games" | Super Mario Bros., Super Mario All-Stars, Super Mario Bros. 3, Shinobi III: Return of the Ninja Master. The paper (`usage_notes.md`, held-out data) names only `mariostars` and `mario3` for the challenge |
| (picture) "Brain encoding challenge" on the 2025 card | algonauts | the first line of the scene, in short | same source as that line |
| (picture) One character per game on the 2027 card | algonauts | Lune Bellec's slide deck `bellec_uss_202605.pptx`, slide 24 (Super Mario Bros., Super Mario All-Stars, Shinobi III); `mario3.png` given by Lune Bellec, 2026-12-10 | game artwork, shown as an emblem of each game, not as data |
| (picture) algonautsproject.com/2027 | algonauts | comp-neuro announcement; checked with an HTTP request on 2026-12-10 | resolves to "The Algonauts Project 2027 Challenge: How the Human Brain Makes Sense of Video Games" |
| (picture) The title of the paper | title | paper `index.md`, its first heading | "The CNeuroMod Dataset: Intensive Neuroimaging Across Diverse Tasks to Build Omnimodal Models of Individual Brains and Behaviour", read by `fetch-authors` |
| (picture) Preprint on bioRxiv, doi.org/10.64898/2026.12.02.770826 | title | paper `index.md`, `doi` of the front matter | "bioRxiv preprint (version-independent DOI; v1 posted 2026-12-02)", read by `fetch-authors` |
| (picture) The NeuroMod mark in relief and the NeuroMod logo | title | Lune Bellec's slide deck `bellec_simexp_roadmap_2026.pptx`, picture behind slide 1; `logo_neuromod_white.svg` given by Lune Bellec, 2026-12-10 | artwork of the project, not data |
| Five of the six participants have shared their data | takeaway | paper `intro.md`, abstract; wording by Lune Bellec, 2026-12-11 | "openly for five of the six participants" |
| On the Canadian Open Neuroscience Platform | takeaway | paper `data_availability.md`, Open access to five participants | "These data are deposited on the Canadian Open Neuroscience Platform (CONP)" |
| A resource for the global neuroAI community | takeaway | stated by Lune Bellec, 2026-12-10 | the intent of the release; the paper says the open data are under CC0, "which places no restriction on redistribution or derivative works" |
| (picture) Open data, 5 of the 6 participants | takeaway | same as "Five of the six participants have shared their data" | the start of the first line of the scene, in short |
| (picture) portal.conp.ca and the CONP logo | takeaway | Lune Bellec, 2026-12-10; paper `data_availability.md` | the paper links `https://portal.conp.ca/dataset?id=projects/cneuromod`; the logo is downloaded from conp.ca by `fetch-title-art` |
| cneuromod.ca | takeaway | Lune Bellec, 2026-12-10; checked with an HTTP request the same day | resolves to the dashboard |
| (picture) The authors | credits | paper `index.md`, generated author block of the front matter | 35 authors, in the order of the paper, read by `fetch-authors` |
| (picture) Funded by the Courtois Foundation, with support from IVADO and NSERC | credits | paper `acknowledgements.md`, Funding Sources, and its list per dataset | "made possible by a 6.3M CAD (2018–23, PI Bellec) donation from the Courtois Foundation"; "NSERC (RGPIN-2025-06022): emotion-videos"; "Institut de valorisation des données (IVADO): langlocalizer, narratives, triplets". The list also names FRQNT (a scholarship), which the card does not |
| (picture) Logos of Université de Montréal and of the CIUSSS du Centre-Sud-de-l'Île-de-Montréal | credits | paper `acknowledgements.md`, Funding Sources; logos of the cneuromod.ca site | the funds "are administered by the Fondation Institut Gériatrie Montréal (FIGM), part of CIUSSS du Centre-Sud-de-l'île-de-Montréal, as well as the Université de Montréal" |
| (picture) 23 datasets, above the column of domains | landscape | STATS `n_datasets` | 23; counted from the tables by the page, written and not said |
| (picture) DeepGaze marker on the movie | movies | `cneuromod.dash.code` `FORMAT.md`; `friends.dash` `CLAUDE.md` | gaze predicted by DeepGaze MR from the video alone; Friends has no measured eye tracking, so the marker is labelled "model prediction" |

## Left out for lack of a source

- The number of teams in Algonauts 2025 ("60+" in the plan): not in the paper, not found online.
  It is not said in the script. Give a source to put it back.
