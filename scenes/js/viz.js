// Full-frame versions of the dashboard's visualizations, adapted from the lanes of the cndash
// player (cneuromod.dash.code, src/cndash/player/assets/js): same colour map, same display
// conventions, but drawn on one canvas with no axes, borders or controls.

import { MUTED } from "./theme.js";

// --- Brain -----------------------------------------------------------------------------------

// Diverging cold-hot colour (cndash colormap.js): cyan-blue below 0, red-yellow above.
function coldHot(x) {
  const a = Math.min(1, Math.abs(x));
  return x >= 0
    ? [255 * Math.min(1, a * 2), 255 * Math.max(0, a * 2 - 1), 0]
    : [0, 255 * Math.max(0, a * 2 - 1), 255 * Math.min(1, a * 2)];
}

// The two volumes mixed at stimulus time t, and the weight of the second one.
function volumesAt(brain, t, shift_s) {
  const rel = (t + shift_s - brain.start_s) / brain.dt_s - 0.5;
  const i = Math.min(Math.max(Math.floor(rel), 0), brain.n_frames - 1);
  return { i, next: Math.min(i + 1, brain.n_frames - 1), alpha: Math.min(Math.max(rel - i, 0), 1) };
}

// z-score of every parcel at stimulus time t. As in the player: the display is shifted by the
// hemodynamic delay (the brain shown at t is the volume acquired `shift_s` later), and the two
// volumes whose centres surround that time are mixed linearly.
export function parcelZ(brain, t, shift_s = 5) {
  const { data, n_parcels: p, scale, missing } = brain;
  const { i, next, alpha } = volumesAt(brain, t, shift_s);
  const z = new Float32Array(p);
  for (let k = 0; k < p; k++) {
    const a = data[i * p + k];
    const b = data[next * p + k];
    z[k] = a === missing || b === missing ? NaN : ((1 - alpha) * a + alpha * b) * scale;
  }
  return z;
}

// The `count` parcels whose activity varies most over the stimulus times [t0, t1] (same shift as
// parcelZ), most variable first: the ones worth drawing as traces. A parcel with a missing value
// in that range is left out.
export function activeParcels(brain, t0, t1, count, shift_s = 5) {
  const { data, n_parcels: p, missing } = brain;
  const first = volumesAt(brain, t0, shift_s).i;
  const last = volumesAt(brain, t1, shift_s).next;
  const n = last - first + 1;
  const ranked = [];
  for (let k = 0; k < p; k++) {
    let sum = 0, squares = 0, whole = true;
    for (let i = first; i <= last && whole; i++) {
      const v = data[i * p + k];
      if (v === missing) whole = false;
      sum += v;
      squares += v * v;
    }
    if (whole) ranked.push([squares / n - (sum / n) ** 2, k]);
  }
  if (ranked.length < count) throw new Error(`only ${ranked.length} parcels have data from ${t0} to ${t1} s, ${count} asked`);
  return ranked.sort((a, b) => b[0] - a[0]).slice(0, count).map((e) => e[1]);
}

// Colour of a trace of the past between x0 and x1: the present, at x1, is plain, and the past
// fades out to the left.
function pastFade(g, x0, x1, color) {
  const fade = g.createLinearGradient(x0, 0, x1, 0);
  fade.addColorStop(0, `${color}00`);
  fade.addColorStop(0.35, `${color}cc`);
  fade.addColorStop(1, color);
  return fade;
}

// The activity of the parcels `parcels` over the last `window_s` seconds, as traces on one
// scale (z from -clip_z to clip_z over the height of `rect`): the newest value is at the right
// end, under a dot, and the trace fades out to the left. As on the surface, the activity shown
// at a stimulus time is that of the volumes acquired `shift_s` later, mixed linearly.
export function drawParcelTraces(g, rect, brain, parcels, t, { window_s = 8, clip_z = 4, shift_s = 5, step_s = 0.25, colors = PARCEL_COLORS } = {}) {
  const { data, n_parcels: p, scale, missing } = brain;
  const x0 = rect.x;
  const x1 = rect.x + rect.w - 12;
  const steps = Math.round(window_s / step_s);
  g.save();
  g.lineJoin = "round";
  g.lineCap = "round";
  g.lineWidth = 3;
  parcels.forEach((parcel, r) => {
    const color = colors[r % colors.length];
    g.strokeStyle = pastFade(g, x0, x1, color);
    g.beginPath();
    let pen = false;
    let last = null;
    for (let s = 0; s <= steps; s++) {
      const { i, next, alpha } = volumesAt(brain, t - window_s + s * step_s, shift_s);
      const a = data[i * p + parcel];
      const b = data[next * p + parcel];
      if (a === missing || b === missing) { pen = false; last = null; continue; }
      const z = Math.max(-1, Math.min(1, (((1 - alpha) * a + alpha * b) * scale) / clip_z));
      const x = x0 + (s / steps) * (x1 - x0);
      const y = rect.y + (rect.h / 2) * (1 - z);
      if (pen) g.lineTo(x, y); else g.moveTo(x, y);
      pen = true;
      last = [x, y];
    }
    g.stroke();
    if (last) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(last[0], last[1], 6, 0, 2 * Math.PI);
      g.fill();
    }
  });
  g.restore();
}
// Colours of the traces of drawParcelTraces, in the order of the parcels.
const PARCEL_COLORS = ["#6aa9ff", "#b6d4ff", "#3f78c8"];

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

// A surface montage with regions of interest (the pictures of floc.dash, see its
// output_data/CONTENT.md). `labels` holds ROI index + 1 in R | G << 8 (0: no ROI); `bg` is the
// shaded grey surface; `colors` the "#rrggbb" of each ROI. Returns {canvas, width, height,
// paint(alpha)}, where alpha[k] (0..1) is how much ROI k shows.
export function makeRoiSurface(bg, labels, colors, { opacity = 0.9 } = {}) {
  const W = labels.naturalWidth;
  const H = labels.naturalHeight;
  if (bg.naturalWidth !== W || bg.naturalHeight !== H) throw new Error("the surface and its labels differ in size");
  const read = (img) => {
    const c = new OffscreenCanvas(W, H);
    const g = c.getContext("2d", { willReadFrequently: true });
    g.imageSmoothingEnabled = false;
    g.drawImage(img, 0, 0, W, H);
    return g.getImageData(0, 0, W, H).data;
  };
  const lab = read(labels);
  const grey = read(bg);
  const rgb = colors.map((hex) => { const v = parseInt(hex.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255]; });
  const paper = grey[0]; // the montage's own background, read at its corner
  const canvas = new OffscreenCanvas(W, H);
  const g = canvas.getContext("2d");
  const out = g.createImageData(W, H);

  function paint(alpha) {
    const d = out.data;
    for (let k = 0; k < W * H; k++) {
      const s = grey[k * 4];
      const roi = (lab[k * 4] | (lab[k * 4 + 1] << 8)) - 1;
      if (roi >= rgb.length) throw new Error(`label ${roi + 1} has no ROI`);
      const a = roi >= 0 ? alpha[roi] * opacity : 0;
      const c = roi >= 0 ? rgb[roi] : [s, s, s];
      d[k * 4] = s * (1 - a) + c[0] * a;
      d[k * 4 + 1] = s * (1 - a) + c[1] * a;
      d[k * 4 + 2] = s * (1 - a) + c[2] * a;
      // As makeSurface: opaque on an ROI, elsewhere as opaque as the pixel differs from the
      // montage background, so the page shows through around the brain.
      d[k * 4 + 3] = roi >= 0 ? 255 : Math.min(255, Math.abs(s - paper) * 6);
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
// right end, under a dot, and the trace fades out to the left. With `channels`, only those.
export function drawStreams(g, rect, physio, ranges, t, { window_s = 8, labelWidth = 250, channels = null } = {}) {
  const rows = STREAMS.filter((s) => physio.channels[s.channel] && (!channels || channels.includes(s.channel)));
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

    g.strokeStyle = pastFade(g, x0, x1, row.color);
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
// The type is `size` px high (default: in proportion to the picture).
export function drawSubtitle(g, rect, speech, t, { size = Math.round(rect.h * 0.052) } = {}) {
  const item = (speech || []).find((e) => t >= e.onset_s && t < e.onset_s + e.duration_s);
  if (!item || !item.words || !item.words.length) return;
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

// --- Game events and buttons -----------------------------------------------------------------

// Colours of the event tracks (cndash timeline.js): a track takes the colour of its row in the
// player, that is of its rank among the tracks that are not buttons.
const TRACK_COLORS = ["#6aa9ff", "#f0b45a", "#7fd18b", "#d98cd9", "#e5736a", "#5ee6ff"];
// The badge of each game event, as in the `video_events.flash` of the game players.
const BADGES = { kills: "KILL", damage: "HIT", deaths: "DEATH", coins: "COIN", powerups: "POWER-UP", cards: "CARD", cleared: "CLEAR" };
// The buttons, in the order of the players' button lane; the first four are the cross.
const CROSS = ["left", "right", "up", "down"];
const BUTTONS = [...CROSS, "jump", "run", "attack"];
const BUTTON_COLOR = "#f2b84b";
const KEY_OFF = "#22262e";
const KEY_EDGE = "#3a3f4a";

// The tracks of a game run (`trackList` of loadRun), by role: `level` (the intervals of the
// level being played), `points` (the game events that flash as badges, with their text and
// colour) and `buttons` (one interval per press, as long as the button is held).
export function gameTracks(trackList) {
  const sorted = (tr) => [...tr.events].sort((a, b) => a.onset_s - b.onset_s);
  const rows = trackList.filter((tr) => !BUTTONS.includes(tr.id));
  const level = rows.find((tr) => tr.id === "levels");
  return {
    level: level ? sorted(level) : null,
    points: rows.flatMap((tr, k) => (tr.kind === "point" && BADGES[tr.id]
      ? [{ id: tr.id, text: BADGES[tr.id], color: TRACK_COLORS[k % TRACK_COLORS.length], events: sorted(tr) }]
      : [])),
    buttons: BUTTONS.flatMap((id) => {
      const tr = trackList.find((e) => e.id === id);
      return tr ? [{ id, label: tr.label || id, events: sorted(tr) }] : [];
    }),
  };
}

const heldAt = (events, t) => events.some((e) => t >= e.onset_s && t < e.onset_s + e.duration_s);

function pill(g, text, x, y, size, { fill, ink, align = "left" }) {
  g.font = `700 ${size}px "Inter"`;
  const w = g.measureText(text).width + size * 1.1;
  const h = size * 1.7;
  const left = align === "right" ? x - w : x;
  g.fillStyle = fill;
  g.beginPath(); g.roundRect(left, y, w, h, h / 2); g.fill();
  g.fillStyle = ink;
  g.textAlign = "left";
  g.textBaseline = "middle";
  g.fillText(text, left + size * 0.55, y + h / 2 + size * 0.04);
  return h;
}

// The game annotations on the picture, as in the player's video lane: the level being played as
// a chip, and each game event as a badge that flashes for `flash_s` in the colour of its track,
// with the frame outlined in the colour of the freshest one. They sit under the score line that
// the games write at the top of the screen. The type is `size` px high (default: in proportion
// to the picture).
export function drawGameOverlay(g, rect, game, t, { flash_s = 0.8, radius = 10, size = Math.round(rect.h * 0.05) } = {}) {
  const pad = rect.h * 0.035;
  let y = rect.y + rect.h * 0.14;
  g.save();
  const level = (game.level || []).find((e) => t >= e.onset_s && t < e.onset_s + e.duration_s);
  if (level) pill(g, level.label, rect.x + pad, y, size, { fill: "rgba(11, 13, 18, 0.78)", ink: "#ffffff" });
  let top = null;
  const base = g.globalAlpha;
  for (const track of game.points) {
    const last = track.events.findLast((e) => e.onset_s <= t);
    if (!last || t - last.onset_s >= flash_s) continue;
    const a = 1 - ((t - last.onset_s) / flash_s) ** 2;
    g.globalAlpha = base * a;
    y += pill(g, track.text, rect.x + rect.w - pad, y, size, { fill: track.color, ink: "#14161a", align: "right" }) + pad * 0.4;
    if (!top || a > top.a) top = { a, color: track.color };
  }
  if (top) {
    g.globalAlpha = base * top.a;
    g.strokeStyle = top.color;
    g.lineWidth = 6;
    g.beginPath(); g.roundRect(rect.x, rect.y, rect.w, rect.h, radius); g.stroke();
  }
  g.restore();
}

// A controller as a pictogram, in the square `rect`: the cross and one round button per other
// button of the game, each lit while it is held at t. The layout is not that of the real device.
export function drawPad(g, rect, game, t) {
  const held = Object.fromEntries(game.buttons.map((b) => [b.id, heldAt(b.events, t)]));
  const key = (id) => {
    g.fillStyle = held[id] ? BUTTON_COLOR : KEY_OFF;
    g.strokeStyle = held[id] ? "#ffd58f" : KEY_EDGE;
    g.fill();
    g.stroke();
  };
  g.save();
  g.translate(rect.x + rect.w / 2, rect.y + rect.h / 2);
  g.scale(rect.w / 220, rect.w / 220);
  g.lineJoin = "round";
  g.lineWidth = 3;
  g.strokeStyle = "#e8ebf0";
  g.fillStyle = "#14171d";
  g.beginPath(); g.roundRect(-104, -58, 208, 116, 58); g.fill(); g.stroke();
  g.lineWidth = 1.5;
  const arm = 19;
  const cx = -50;
  for (const [id, dx, dy] of [["left", -1, 0], ["right", 1, 0], ["up", 0, -1], ["down", 0, 1]]) {
    g.beginPath(); g.roundRect(cx + dx * arm - arm / 2, dy * arm - arm / 2, arm, arm, 4);
    key(id);
  }
  g.fillStyle = KEY_OFF;
  g.fillRect(cx - arm / 2, -arm / 2, arm, arm);
  const others = game.buttons.filter((b) => !CROSS.includes(b.id));
  others.forEach((b, k) => {
    const u = others.length > 1 ? k / (others.length - 1) : 0.5;
    g.beginPath(); g.arc(34 + u * 34, 13 - u * 26, 14, 0, 2 * Math.PI);
    key(b.id);
  });
  g.restore();
}

// The game events and the button presses of the last `window_s` seconds, as the rows of a roll
// (the player's button lane): the present is at the right end, under a line, and the past fades
// out to the left. First a row of the game events, one dot each in the colour of its badge; then
// a row per button, a bar lasting as long as the button was held, with its key lit while it is.
// Without `events`, the rows of the buttons alone. `keySize` is the type of the keys, in px.
export function drawRoll(g, rect, game, t, { window_s = 8, labelWidth = 250, keyWidth = 150, events = true, keySize = 20 } = {}) {
  const head = events ? 1 : 0;
  const rows = game.buttons.length + head;
  const pitch = rect.h / rows;
  const rowH = pitch * 0.78;
  const x0 = rect.x + labelWidth;
  const x1 = rect.x + rect.w - 12;
  const xOf = (ts) => x1 - ((t - ts) / window_s) * (x1 - x0);
  const past = (color) => pastFade(g, x0, x1, color);
  g.save();
  g.textBaseline = "middle";
  const lane = (r) => {
    const y = rect.y + r * pitch;
    g.fillStyle = "#14171d";
    g.beginPath(); g.roundRect(x0, y, x1 - x0, rowH, 6); g.fill();
    return y;
  };

  let y = rect.y;
  if (events) {
    y = lane(0);
    g.font = '500 24px "Inter"';
    g.textAlign = "left";
    g.fillStyle = MUTED;
    g.fillText("Game events", rect.x, y + rowH / 2 + 1);
    for (const track of game.points) {
      g.fillStyle = past(track.color);
      for (const e of track.events) {
        if (e.onset_s > t || e.onset_s < t - window_s) continue;
        g.beginPath(); g.arc(xOf(e.onset_s), y + rowH / 2, rowH * 0.3, 0, 2 * Math.PI); g.fill();
      }
    }
  }

  game.buttons.forEach((button, k) => {
    y = lane(k + head);
    const down = heldAt(button.events, t);
    g.lineWidth = 1.5;
    g.fillStyle = down ? BUTTON_COLOR : KEY_OFF;
    g.strokeStyle = down ? "#ffd58f" : KEY_EDGE;
    g.beginPath(); g.roundRect(rect.x, y, keyWidth, rowH, 6); g.fill(); g.stroke();
    g.font = `600 ${keySize}px "Inter"`;
    g.textAlign = "center";
    g.fillStyle = down ? "#14161a" : "#aab2bf";
    g.fillText(button.label, rect.x + keyWidth / 2, y + rowH / 2 + 1);
    g.fillStyle = past(BUTTON_COLOR);
    for (const e of button.events) {
      if (e.onset_s > t || e.onset_s + e.duration_s < t - window_s) continue;
      const a = Math.max(x0, xOf(e.onset_s));
      const b = Math.min(x1, xOf(e.onset_s + e.duration_s));
      g.beginPath(); g.roundRect(a, y + 4, Math.max(b - a, 3), rowH - 8, 4); g.fill();
    }
  });

  g.strokeStyle = "#e8ebf0";
  g.lineWidth = 2;
  g.beginPath(); g.moveTo(x1, rect.y - 4); g.lineTo(x1, rect.y + (rows - 1) * pitch + rowH + 4); g.stroke();
  g.restore();
}
