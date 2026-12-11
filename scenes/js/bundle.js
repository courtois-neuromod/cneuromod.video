// Reads one run of a cndash dashboard bundle (format 0.7.0 / 0.8.0, see FORMAT.md in
// cneuromod.dash.code): the brain matrix, the physiology, the events and the surface atlas.
// Every time is in bundle seconds, the clock of the stimulus video.

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

async function buffer(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.arrayBuffer();
}

export async function image(url) {
  const img = new Image();
  img.src = url;
  await img.decode();
  return img;
}

// Planar int16 signal block -> {rate_hz, start_s, n, channels: {name: Float32Array}} (NaN = missing).
function decodeSignal(desc, buf) {
  const raw = new Int16Array(buf);
  const n = desc.n_samples;
  const channels = {};
  desc.channels.forEach((ch, c) => {
    const out = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const q = raw[c * n + k];
      out[k] = q === desc.missing ? NaN : q * ch.scale + ch.offset;
    }
    channels[ch.name] = out;
  });
  return { rate_hz: desc.rate_hz, start_s: desc.start_s, n, channels };
}

export async function loadRun(bundle, { subject, run, segment }) {
  const index = await json(`${bundle}index.json`);
  if (index.time_scale !== 1) throw new Error("expected a full bundle (time_scale 1)");
  const sub = index.subjects.find((s) => s.id === subject);
  const entry = index.runs.find((r) => r.subject === subject && r.run === run);
  const seg = index.segments.find((s) => s.id === segment);
  if (!sub || !entry || !seg) throw new Error(`not in the bundle: ${subject} ${run} ${segment}`);

  const atlasDir = `${bundle}${sub.atlas}/`;
  const runDir = `${bundle}${entry.path}/`;
  const [meta, parcels] = await Promise.all([json(`${runDir}meta.json`), json(`${atlasDir}parcels.json`)]);
  const surface = parcels.surface;
  if (!surface) throw new Error("the atlas has no surface view");

  const [brainBuf, physioBuf, events, surfBg, surfLabels] = await Promise.all([
    buffer(`${runDir}${meta.brain.file}`),
    meta.physio ? buffer(`${runDir}${meta.physio.file}`) : null,
    seg.events ? json(`${bundle}${seg.events}`) : null,
    image(`${atlasDir}${surface.bg_file || "surf_bg.png"}`),
    image(`${atlasDir}surf_labels.png`),
  ]);

  const tracks = {};
  for (const tr of events ? events.tracks : []) tracks[tr.id] = tr.events;

  return {
    brain: { ...meta.brain, data: new Int8Array(brainBuf) },
    physio: meta.physio ? decodeSignal(meta.physio, physioBuf) : null,
    tracks,
    // The same tracks in the order of the bundle, with their id, kind and label.
    trackList: events ? events.tracks : [],
    surfBg,
    surfLabels,
  };
}
