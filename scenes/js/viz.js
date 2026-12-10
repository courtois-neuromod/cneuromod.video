// Full-frame versions of the dashboard's visualizations, adapted from the lanes of the cndash
// player (cneuromod.dash.code, src/cndash/player/assets/js): same colour map, same display
// conventions, but drawn on one canvas with no axes, borders or controls.

export const INK = "#e8ebf0";
export const MUTED = "#8a909c";

// --- Brain -----------------------------------------------------------------------------------

// Diverging cold-hot colour (cndash colormap.js): cyan-blue below 0, red-yellow above.
function coldHot(x) {
  const a = Math.min(1, Math.abs(x));
  return x >= 0
    ? [255 * Math.min(1, a * 2), 255 * Math.max(0, a * 2 - 1), 0]
    : [0, 255 * Math.max(0, a * 2 - 1), 255 * Math.min(1, a * 2)];
}

// z-score of every parcel at stimulus time t. As in the player: the display is shifted by the
// hemodynamic delay (the brain shown at t is the volume acquired `shift_s` later), and the two
// volumes whose centres surround that time are mixed linearly.
export function parcelZ(brain, t, shift_s = 5) {
  const { data, n_frames: n, n_parcels: p, start_s, dt_s, scale, missing } = brain;
  const rel = (t + shift_s - start_s) / dt_s - 0.5;
  const i = Math.min(Math.max(Math.floor(rel), 0), n - 1);
  const next = Math.min(i + 1, n - 1);
  const alpha = Math.min(Math.max(rel - i, 0), 1);
  const z = new Float32Array(p);
  for (let k = 0; k < p; k++) {
    const a = data[i * p + k];
    const b = data[next * p + k];
    z[k] = a === missing || b === missing ? NaN : ((1 - alpha) * a + alpha * b) * scale;
  }
  return z;
}

// The cortical surface montage. `labels` holds parcel index + 1 in R | G << 8 (0: no parcel);
// `bg` is the shaded grey surface. Returns {canvas, width, height, paint(z)}.
export function makeSurface(bg, labels, { threshold_z = 0.5, opacity = 0.8, clip_z = 4 } = {}) {
  const W = labels.naturalWidth;
  const H = labels.naturalHeight;
  const read = (img) => {
    const c = new OffscreenCanvas(W, H);
    const g = c.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, W, H);
    return g.getImageData(0, 0, W, H).data;
  };
  const lab = read(labels);
  const grey = read(bg);
  const index = new Uint16Array(W * H);
  const shade = new Uint8ClampedArray(W * H);
  const cover = new Uint8ClampedArray(W * H); // 0 outside the brain, so the page shows through
  const paper = grey[0]; // the montage's own background, read at its corner
  for (let k = 0; k < W * H; k++) {
    index[k] = lab[k * 4] | (lab[k * 4 + 1] << 8);
    shade[k] = grey[k * 4];
    // Opaque on a parcel; elsewhere as opaque as the pixel differs from the montage background,
    // which keeps the anti-aliased rim of the surface without a halo.
    cover[k] = index[k] ? 255 : Math.min(255, Math.abs(grey[k * 4] - paper) * 6);
  }

  const canvas = new OffscreenCanvas(W, H);
  const g = canvas.getContext("2d");
  const out = g.createImageData(W, H);

  function paint(z) {
    const d = out.data;
    for (let k = 0; k < W * H; k++) {
      const s = shade[k];
      let r = s, gr = s, b = s;
      const v = index[k] ? z[index[k] - 1] : NaN;
      if (Math.abs(v) >= threshold_z) { // false for NaN
        const c = coldHot(v / clip_z);
        r = s * (1 - opacity) + c[0] * opacity;
        gr = s * (1 - opacity) + c[1] * opacity;
        b = s * (1 - opacity) + c[2] * opacity;
      }
      d[k * 4] = r; d[k * 4 + 1] = gr; d[k * 4 + 2] = b; d[k * 4 + 3] = cover[k];
    }
    g.putImageData(out, 0, 0);
  }

  return { canvas, width: W, height: H, paint };
}

// --- Physiology ------------------------------------------------------------------------------

// Colours of the cndash physio lane (the colour of each signal's peak marks).
export const STREAMS = [
  { channel: "PPG", label: "Pulse", color: "#e5736a" },
  { channel: "RSP", label: "Breathing", color: "#6aa9ff" },
  { channel: "EDA", label: "Skin conductance", color: "#7fd18b" },
];

// Range of each stream over [t0, t1], so a trace keeps one scale for the whole shot.
export function streamRanges(physio, t0, t1) {
  const k0 = Math.max(0, Math.floor((t0 - physio.start_s) * physio.rate_hz));
  const k1 = Math.min(physio.n - 1, Math.ceil((t1 - physio.start_s) * physio.rate_hz));
  const ranges = {};
  for (const { channel } of STREAMS) {
    const x = physio.channels[channel];
    if (!x) continue;
    let lo = Infinity, hi = -Infinity;
    for (let k = k0; k <= k1; k++) {
      if (x[k] < lo) lo = x[k];
      if (x[k] > hi) hi = x[k];
    }
    ranges[channel] = [lo, hi > lo ? hi : lo + 1];
  }
  return ranges;
}

// The streams as stacked traces of the last `window_s` seconds: the newest sample is at the
// right end, under a dot, and the trace fades out to the left.
export function drawStreams(g, rect, physio, ranges, t, { window_s = 8, labelWidth = 250 } = {}) {
  const rows = STREAMS.filter((s) => physio.channels[s.channel]);
  const rowH = rect.h / rows.length;
  const x0 = rect.x + labelWidth;
  const x1 = rect.x + rect.w - 12;
  g.save();
  g.lineJoin = "round";
  g.lineCap = "round";
  rows.forEach((row, r) => {
    const data = physio.channels[row.channel];
    const [lo, hi] = ranges[row.channel];
    const top = rect.y + r * rowH + rowH * 0.15;
    const h = rowH * 0.7;
    const yOf = (v) => top + h * (1 - (v - lo) / (hi - lo));

    g.font = '500 26px "Inter"';
    g.textBaseline = "middle";
    g.fillStyle = row.color;
    g.fillText(row.label, rect.x, rect.y + (r + 0.5) * rowH);

    const fade = g.createLinearGradient(x0, 0, x1, 0);
    fade.addColorStop(0, `${row.color}00`);
    fade.addColorStop(0.35, `${row.color}cc`);
    fade.addColorStop(1, row.color);
    g.strokeStyle = fade;
    g.lineWidth = 3;
    g.beginPath();
    let pen = false;
    let last = null;
    const kEnd = Math.floor((t - physio.start_s) * physio.rate_hz);
    const kStart = Math.max(0, Math.ceil((t - window_s - physio.start_s) * physio.rate_hz));
    for (let k = kStart; k <= kEnd && k < physio.n; k++) {
      const v = data[k];
      if (Number.isNaN(v)) { pen = false; continue; }
      const ts = physio.start_s + k / physio.rate_hz;
      const x = x1 - ((t - ts) / window_s) * (x1 - x0);
      const y = yOf(v);
      if (pen) g.lineTo(x, y); else g.moveTo(x, y);
      pen = true;
      last = [x, y];
    }
    g.stroke();
    if (last) {
      g.fillStyle = row.color;
      g.beginPath();
      g.arc(last[0], last[1], 6, 0, 2 * Math.PI);
      g.fill();
    }
  });
  g.restore();
}

// --- Subtitle --------------------------------------------------------------------------------

// The sentence being said at t, filled word by word as it is spoken (the player's karaoke
// subtitle): said words are bright, the word being said fills from the left, the rest is dim.
export function drawSubtitle(g, rect, speech, t) {
  const item = (speech || []).find((e) => t >= e.onset_s && t < e.onset_s + e.duration_s);
  if (!item || !item.words || !item.words.length) return;
  const size = Math.round(rect.h * 0.052);
  g.save();
  g.font = `600 ${size}px "Inter"`;
  g.textBaseline = "alphabetic";
  const space = g.measureText(" ").width;
  const maxW = rect.w * 0.86;

  // Greedy wrap into lines of {word, width}.
  const lines = [[]];
  let lineW = 0;
  for (const word of item.words) {
    const w = g.measureText(word.text).width;
    if (lines.at(-1).length && lineW + space + w > maxW) { lines.push([]); lineW = 0; }
    lineW += (lines.at(-1).length ? space : 0) + w;
    lines.at(-1).push({ word, w });
  }

  const lineH = size * 1.3;
  let y = rect.y + rect.h * 0.93 - (lines.length - 1) * lineH;
  g.shadowColor = "rgba(0, 0, 0, 0.9)";
  g.shadowBlur = size * 0.35;
  for (const line of lines) {
    const total = line.reduce((s, e) => s + e.w, 0) + space * (line.length - 1);
    let x = rect.x + (rect.w - total) / 2;
    for (const { word, w } of line) {
      const said = word.duration_s > 0
        ? Math.min(1, Math.max(0, (t - word.onset_s) / word.duration_s))
        : (t >= word.onset_s ? 1 : 0);
      g.fillStyle = "rgba(255, 255, 255, 0.5)";
      g.fillText(word.text, x, y);
      if (said > 0) {
        g.save();
        g.beginPath();
        g.rect(x, y - size * 1.1, w * said, size * 1.5);
        g.clip();
        g.fillStyle = "#ffffff";
        g.fillText(word.text, x, y);
        g.restore();
      }
      x += w + space;
    }
    y += lineH;
  }
  g.restore();
}
