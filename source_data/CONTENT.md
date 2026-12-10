# Source data contents

After `invoke fetch`, all of it symlinks to data already on disk in sibling repositories:

- `bundles/friends/` — the full dashboard bundle built by `friends.dash` (`output_data/bundle`):
  parcel time series, physiology, events and the surface atlas of the runs it holds.
- `stimuli/friends/` — the original Friends stimulus files (`.mkv`) of the `cneuromod.all`
  superdataset (`friends/bids/stimuli`). Only the files whose content is present can be used.
- `MANIFEST.json` — what each asset resolved to, written by `invoke fetch`.

This is registered-access CNeuroMod data and copyrighted stimuli. Nothing here is tracked by git
except this file and `MANIFEST.json`. A `fetch` that fails means the sibling repository is not at
the path given in `invoke.yaml`: pass `--source` to the matching `fetch-{name}` task.
