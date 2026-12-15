// Scene "landscape": Figure 1 of the paper, animated. Every mark is read from the tables of
// dataset_comparison (one row per dataset and modality) and of cneuromod.all.statistics (the
// CNeuroMod hours per dataset); nothing is typed in but the layout.
//
// First: each fMRI dataset by hours per participant (x) and number of participants (y), both
//        on log scales, as in Figure 1a. The broad datasets come first, one dot at a time, then
//        the deep ones, then CNeuroMod, each named by one word on the right. The narration
//        is burned in under the stage, so the picture does not repeat it.
// Then:  the plot goes. The dot of CNeuroMod alone moves out and opens into its radar chart of
//        Figure 1c (log radial scale): what each participant did.
// Last:  the categories of stimuli of CNeuroMod come beside the chart under the number of
//        datasets (shown as it is said) and the heading "Domains", each as the narration names it, and
//        each lights the axes of the chart its datasets contribute to (the
//        modalities with a value for a dataset of that category, in cneuromod.all.statistics).
//        The scene "movies" opens on this last picture (`drawFinale`).
//
// CNeuroMod sits at the hours the paper quotes and the narration says: the sum over its
// datasets of the mean hours per participant (cneuromod.all.statistics). Figure 1a places it
// at the total divided by the six participants, which is lower.
//
// Every beat is keyed to a word of the narration (config.anchors), never to a typed time.
import { drawIcon } from "./icons.js";
import { ACCENT, BACKGROUND, FAINT, INK, MUTED, ease, font, mix } from "./theme.js";

// Laid out above the caption band (see main.js).
export const stage = true;

const BLUE = "#6aa9ff";
const VIOLET = "#b79cf2";

const CNEUROMOD = "CNeuroMod";
// A dataset is "broad" from this many participants, "deep" from this many hours per
// participant. These only choose a colour; the positions are the data.
const BROAD_FROM = 15;
const DEEP_FROM = 10;
// Datasets named on the chart, per group (the others keep their dot).
const NAMED = 3;

// Everything sits above config.stage_height: the band below is kept for the captions.
const BOTTOM = 870;
const PLOT = { x: 170, y: 120, w: 850, h: 620 };
const X_RANGE = [0.03, 300];      // hours per participant
const Y_RANGE = [0.6, 200000];    // participants
const X_TICKS = [[0.1, "0.1"], [1, "1"], [10, "10"], [100, "100"]];
const Y_TICKS = [[1, "1"], [10, "10"], [100, "100"], [1000, "1k"], [10000, "10k"], [100000, "100k"]];
// Where the name of a dot goes; a name not listed goes to the right.
const NAME_SIDE = { Narratives: "left", IBC: "above", NSD: "left" };

// The key beside the plot, one word per beat.
const COLUMN = { x: 1190 };
const BLOCK_Y = [340, 430, 520];
// The radar chart of CNeuroMod.
const BIG = { x: 1270, y: 530, r: 230 };
const DOT = 11;

// Axes of the radar charts, clockwise from the top, as in Figure 1c: [modality of the table,
// unit shown, divisor]. Images are counted in hundreds so that they share the scale of hours.
const RADAR = [
  ["Images", "×100", 100], ["Video", "h", 1], ["Audio", "h", 1], ["Speech", "h", 1], ["Text", "h", 1],
  ["Rest", "h", 1], ["Controlled", "h", 1], ["Games", "h", 1], ["Contrasts", "#", 1],
];
const RADAR_FLOOR = 0.1;
// A petal that no category shown yet contributes to is this opaque; a lit one is PETAL.
const PETAL_DIM = 0.2;
const PETAL = 0.85;

// The categories of stimuli, in the order they come: [category of the table, name shown, icon].
// Datasets of any other category are counted together under the list.
export const CATEGORIES = [
  ["Movies", "Movies", "movies"], ["Stories", "Stories", "stories"], ["Videogames", "Videogames", "videogames"],
  ["Taskscapes", "Taskscapes", "taskscapes"], ["Functional localizers", "Localizers", "localizers"],
];
// Their column, left of the chart: the count on top, one row per category.
const ROWS = { x: 150, y: 250, pitch: 118, icon: 84, total: 122, head: 168, foot: 810 };
const HEADING = "Domains";

// --- Tables --------------------------------------------------------------------------------------
export async function table(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  const text = await r.text();
  if (text.includes('"')) throw new Error(`${url}: quoted fields are not handled`);
  const [head, ...rows] = text.trim().split(/\r?\n/).map((l) => l.split(","));
  return rows.map((row) => Object.fromEntries(head.map((name, k) => [name, row[k]])));
}

// {dataset: {modality: value}} of a tidy table; an empty cell is absent.
function byDataset(rows) {
  const out = {};
  for (const r of rows) {
    if (r.value === "") continue;
    (out[r.dataset] ||= {})[r.modality] = Number(r.value);
  }
  return out;
}

function anchor(config, word) {
  const a = config.anchors.find((e) => e.word === word);
  if (!a) throw new Error(`scene ${config.id}: no anchor "${word}" in the storyboard`);
  return a.t_s;
}
const since = (tau, t0, length = 0.6) => ease((tau - t0) / length);
const pulse = (tau, t0, length = 0.9) => {
  const x = (tau - t0) / length;
  return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 2;
};

// Mean fMRI hours per participant of a category of the CNeuroMod table: the sum over its datasets.
export function categoryHours(rows, category) {
  const hours = rows.filter((r) => r.category === category && r.modality === "fMRI").reduce((sum, r) => sum + Number(r.value), 0);
  if (!(hours > 0)) throw new Error(`no fMRI hours for the category "${category}" in the CNeuroMod table`);
  return hours;
}

// The same, for a scene that draws nothing else of the tables: `name` is the name shown.
export async function loadHours(tables, name) {
  if (!tables?.cneuromod) throw new Error(`the hours of "${name}" need the table \`cneuromod\``);
  const entry = CATEGORIES.find((c) => c[1] === name);
  if (!entry) throw new Error(`no category shown as "${name}"`);
  return categoryHours(await table(`${tables.cneuromod}cneuromod_tidy_per_subject.csv`), entry[0]);
}

// Everything the scene draws, read from the tables (`config.tables` of the scene).
export async function loadData(tables) {
  if (!tables.comparison || !tables.cneuromod) throw new Error("the landscape needs the tables `comparison` and `cneuromod`");
  const [perSubjectRows, totalRows, cneuromodRows] = await Promise.all([
    table(`${tables.comparison}datasets_tidy_per_subject.csv`),
    table(`${tables.comparison}datasets_tidy_total.csv`),
    table(`${tables.cneuromod}cneuromod_tidy_per_subject.csv`),
  ]);
  const perSubject = byDataset(perSubjectRows);
  const total = byDataset(totalRows);

  // The CNeuroMod hours, per dataset and summed.
  const parts = cneuromodRows
    .filter((r) => r.modality === "fMRI" && Number(r.value) > 0)
    .map((r) => ({ name: r.dataset, hours: Number(r.value) }))
    .sort((a, b) => b.hours - a.hours);
  const hours = parts.reduce((sum, p) => sum + p.hours, 0);
  const nDatasets = new Set(cneuromodRows.map((r) => r.dataset)).size;

  // One dot per dataset with fMRI: the number of participants is total hours / hours each.
  const dots = [];
  for (const [name, row] of Object.entries(perSubject)) {
    const each = row.fMRI;
    const all = total[name]?.fMRI;
    if (!(each > 0) || !(all > 0)) continue;
    dots.push({ name, hours: name === CNEUROMOD ? hours : each, n: all / each });
  }
  const cneuromod = dots.find((d) => d.name === CNEUROMOD);
  if (!cneuromod) throw new Error(`no ${CNEUROMOD} row in the comparison table`);
  const others = dots.filter((d) => d !== cneuromod);
  const deepest = Math.max(...others.map((d) => d.hours));
  if (cneuromod.hours <= deepest) throw new Error("the narration says CNeuroMod has the most hours per participant; the tables do not");
  const broad = others.filter((d) => d.n >= BROAD_FROM).sort((a, b) => b.n - a.n);
  const deep = others.filter((d) => d.hours >= DEEP_FROM).sort((a, b) => b.hours - a.hours);
  for (const d of others) {
    d.group = broad.includes(d) ? "broad" : deep.includes(d) ? "deep" : null;
    d.named = broad.indexOf(d) >= 0 && broad.indexOf(d) < NAMED || deep.indexOf(d) >= 0 && deep.indexOf(d) < NAMED;
  }

  // The radar chart of CNeuroMod.
  const radarOf = (name) => RADAR.map(([modality, , divisor]) => (perSubject[name][modality] || 0) / divisor);
  const radarValues = radarOf(CNEUROMOD);
  const radarMax = Math.max(...radarValues);

  // The categories of stimuli: their datasets, and the axes of the chart they contribute to.
  const categories = CATEGORIES.map(([category, name, icon]) => {
    const rows = cneuromodRows.filter((r) => r.category === category);
    if (!rows.length) throw new Error(`no dataset of category "${category}" in the CNeuroMod table`);
    const axes = RADAR.map(([modality]) => rows.some((r) => r.modality === modality && Number(r.value) > 0));
    if (!axes.some(Boolean)) throw new Error(`category "${category}" contributes to no axis of the chart`);
    return { name, icon, axes, n: new Set(rows.map((r) => r.dataset)).size, hours: categoryHours(cneuromodRows, category) };
  });
  const nOthers = nDatasets - categories.reduce((sum, c) => sum + c.n, 0);
  return { dots: others, broad, deep, cneuromod, parts, hours, nDatasets, radarValues, radarMax, categories, nOthers };
}

export async function load(config, canvas) {
  if (config.stage_height < BOTTOM) throw new Error(`the landscape page draws down to ${BOTTOM} px, the stage ends at ${config.stage_height}`);
  const data = await loadData(config.tables);
  const { broad, deep, dots: others, hours, nDatasets } = data;

  // The numbers said are the numbers drawn: a change of the tables or of the script that
  // separates them stops the render here.
  const beats = {
    many: anchor(config, "many"),
    deep: anchor(config, "deep"),
    cneuromod: anchor(config, CNEUROMOD),
    hours: anchor(config, String(Math.round(hours))),
    most: anchor(config, "average"),
  };
  // Each category comes as the narration names it (the name shown, in lowercase, is an anchor
  // of the last line), under a heading that comes with that line, as does the number of
  // datasets, which is counted from the tables and not said.
  if (config.lines.length < 4) throw new Error(`scene ${config.id}: the landscape page is timed on four lines`);
  beats.domains = config.lines[3].start_s;
  beats.count = beats.domains;
  beats.categories = data.categories.map((c) => anchor(config, c.name.toLowerCase()));
  // The dots of a group come one at a time, spread over the time until the next beat: the broad
  // ones from the most participants down, the deep ones towards the most hours.
  beats.scanned = config.lines[2].start_s;
  const spread = (list, t0, t1) => list.forEach((d, k) => { d.t = mix(t0, t1, list.length > 1 ? k / (list.length - 1) : 0); });
  spread(broad, 0.4, beats.deep - 0.5);
  spread([...deep].reverse(), beats.deep, beats.cneuromod - 0.4);
  for (const d of others) if (!d.group) d.t = 0.2;
  return { config, g: canvas.getContext("2d"), beats, ...data };
}

// --- Drawing helpers -----------------------------------------------------------------------------
function label(g, text, x, y, { size = 24, weight = 500, color = INK, align = "left", baseline = "alphabetic", alpha = 1 } = {}) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  g.font = font(size, weight);
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = baseline;
  g.fillText(text, x, y);
  g.restore();
}

const logPos = (v, [lo, hi]) => (Math.log10(v) - Math.log10(lo)) / (Math.log10(hi) - Math.log10(lo));
const px = (hours) => PLOT.x + PLOT.w * logPos(hours, X_RANGE);
const py = (n) => PLOT.y + PLOT.h * (1 - logPos(n, Y_RANGE));

function disc(g, x, y, r, color, alpha = 1) {
  if (alpha <= 0 || r <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  g.fillStyle = color;
  g.fill();
  g.restore();
}

function axes(g, alpha) {
  g.save();
  g.globalAlpha = alpha;
  g.strokeStyle = FAINT;
  g.lineWidth = 2;
  for (const [v, text] of X_TICKS) {
    g.beginPath(); g.moveTo(px(v), PLOT.y); g.lineTo(px(v), PLOT.y + PLOT.h); g.stroke();
    label(g, text, px(v), PLOT.y + PLOT.h + 34, { size: 22, color: MUTED, align: "center" });
  }
  for (const [v, text] of Y_TICKS) {
    g.beginPath(); g.moveTo(PLOT.x, py(v)); g.lineTo(PLOT.x + PLOT.w, py(v)); g.stroke();
    label(g, text, PLOT.x - 16, py(v), { size: 22, color: MUTED, align: "right", baseline: "middle" });
  }
  g.strokeStyle = MUTED;
  g.beginPath();
  g.moveTo(PLOT.x, PLOT.y); g.lineTo(PLOT.x, PLOT.y + PLOT.h); g.lineTo(PLOT.x + PLOT.w, PLOT.y + PLOT.h);
  g.stroke();
  label(g, "fMRI hours per participant (log scale)", PLOT.x + PLOT.w / 2, PLOT.y + PLOT.h + 80, { size: 24, color: MUTED, align: "center" });
  g.translate(64, PLOT.y + PLOT.h / 2);
  g.rotate(-Math.PI / 2);
  label(g, "Participants (log scale)", 0, 0, { size: 24, color: MUTED, align: "center" });
  g.restore();
}

function dotName(g, d, x, y, color, alpha) {
  const side = NAME_SIDE[d.name] || "right";
  const style = { size: 22, weight: 600, color, alpha, baseline: "middle" };
  if (side === "left") label(g, d.name, x - 18, y, { ...style, align: "right" });
  else if (side === "above") label(g, d.name, x, y - 26, { ...style, align: "center" });
  else label(g, d.name, x + 18, y, { ...style, align: "left" });
}

// One radar chart: petals from the centre, on a log radial scale from RADAR_FLOOR to `max`.
// `grow` (0..1) is how far the petals are out, one after the other around the chart.
// `lit` (per axis, 0..1) is how bright each petal and its name are, `flash` (per axis, 0..1)
// outlines a petal for a moment.
function radar(g, { x, y, r }, values, max, { color, alpha = 1, grow = 1, frame = 1, names = 0, size = 22, ticks = false, lit = null, nameLit = null, flash = null }) {
  const decades = Math.log10(max) - Math.log10(RADAR_FLOOR);
  const radius = (v) => (v > 0 ? r * (Math.log10(Math.max(v, RADAR_FLOOR)) - Math.log10(RADAR_FLOOR)) / decades : 0);
  const step = (2 * Math.PI) / RADAR.length;
  const at = (k, rr) => [x + Math.sin(k * step) * rr, y - Math.cos(k * step) * rr];
  g.save();
  g.globalAlpha = alpha * frame;
  g.strokeStyle = FAINT;
  g.lineWidth = 2;
  for (const tick of [1, 10, 100]) {
    if (tick > max) continue;
    g.beginPath(); g.arc(x, y, radius(tick), 0, 2 * Math.PI); g.stroke();
  }
  g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.stroke();
  RADAR.forEach((_, k) => { g.beginPath(); g.moveTo(x, y); g.lineTo(...at(k, r)); g.stroke(); });
  if (names > 0) {
    g.globalAlpha = alpha * frame * names;
    RADAR.forEach(([name, unit], k) => {
      const [lx, ly] = at(k, r + 16);
      const s = Math.sin(k * step);
      const c = Math.cos(k * step);
      const style = {
        size,
        align: s > 0.3 ? "left" : s < -0.3 ? "right" : "center",
        baseline: c > 0.5 ? "alphabetic" : c < -0.5 ? "top" : "middle",
      };
      label(g, `${name} (${unit})`, lx, ly, { ...style, color: MUTED });
      if (nameLit) label(g, `${name} (${unit})`, lx, ly, { ...style, color: INK, alpha: nameLit[k] });
      if (flash) label(g, `${name} (${unit})`, lx, ly, { ...style, color: ACCENT, alpha: flash[k] });
    });
  }
  g.restore();

  g.save();
  g.globalAlpha = alpha;
  values.forEach((v, k) => {
    const out = radius(v) * ease(grow * (1 + 0.12 * RADAR.length) - 0.12 * k);
    if (out <= 0) return;
    const a0 = k * step - step * 0.4 - Math.PI / 2;
    g.beginPath();
    g.moveTo(x, y);
    g.arc(x, y, out, a0, a0 + step * 0.8);
    g.closePath();
    g.fillStyle = color;
    g.globalAlpha = alpha * (lit ? mix(PETAL_DIM, PETAL, lit[k]) : PETAL);
    g.fill();
    g.globalAlpha = alpha;
    g.strokeStyle = BACKGROUND;
    g.lineWidth = 2;
    g.stroke();
    if (flash && flash[k] > 0) {
      g.globalAlpha = alpha * flash[k];
      g.strokeStyle = INK;
      g.lineWidth = 3;
      g.stroke();
    }
  });
  if (ticks && names > 0) {
    // Radial ticks, along the gap between the first two petals, each on a dark plate.
    g.font = font(20, 600);
    for (const tick of [1, 10, 100]) {
      if (tick > max) continue;
      const rr = radius(tick);
      const tx = x + Math.sin(step / 2) * rr;
      const ty = y - Math.cos(step / 2) * rr;
      const w = g.measureText(String(tick)).width + 14;
      g.globalAlpha = alpha * names * 0.85;
      g.fillStyle = BACKGROUND;
      g.beginPath(); g.roundRect(tx - w / 2, ty - 15, w, 30, 8); g.fill();
      g.globalAlpha = alpha * names;
      label(g, String(tick), tx, ty + 1, { size: 20, weight: 600, color: INK, align: "center", baseline: "middle" });
    }
  }
  g.restore();
}

// --- The last picture ----------------------------------------------------------------------------
// Where the icon of category k sits in the column.
export const categoryPlace = (k) => ({ x: ROWS.x + ROWS.icon / 2, y: ROWS.y + k * ROWS.pitch, size: ROWS.icon });

const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

// The name of a category and the number of its datasets, beside its icon.
function categoryText(g, c, k, alpha) {
  const { x, y, size } = categoryPlace(k);
  label(g, c.name, x + size / 2 + 24, y - 6, { size: 34, weight: 600, alpha });
  label(g, plural(c.n, "dataset"), x + size / 2 + 24, y + 28, { size: 22, color: MUTED, alpha });
}

// The column of categories. `shown` and `flash` are per category (0..1); `total` (0..1) shows
// the number of datasets above the column, `heading` (0..1) the heading under that number,
// `count` (0..1) the datasets of no category shown, under the column.
// Categories listed in `skip` keep their text but not their icon (the caller draws it).
function drawCategories(g, data, { shown, flash, total, heading, count, alpha = 1, skip = [] }) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  label(g, plural(data.nDatasets, "dataset"), ROWS.x - ROWS.icon / 2, ROWS.total, { size: 38, weight: 700, alpha: total });
  label(g, HEADING, ROWS.x - ROWS.icon / 2, ROWS.head, { size: 28, weight: 600, color: MUTED, alpha: heading });
  data.categories.forEach((c, k) => {
    if (shown[k] <= 0) return;
    const { x, y, size } = categoryPlace(k);
    g.save();
    g.translate(-24 * (1 - shown[k]), 0);
    if (!skip.includes(k)) drawIcon(g, c.icon, x, y, size, { alpha: shown[k], flash: flash[k] });
    categoryText(g, c, k, shown[k]);
    g.restore();
  });
  if (data.nOthers > 0) label(g, `and ${plural(data.nOthers, "other")}`, ROWS.x, ROWS.foot, { size: 22, color: MUTED, alpha: count });
  g.restore();
}

// What the categories shown so far make of the chart: per axis, how lit and how flashed.
function axesOf(data, shown, flash) {
  const over = (levels) => RADAR.map((_, a) => Math.max(0, ...data.categories.map((c, k) => (c.axes[a] ? levels[k] : 0))));
  return { lit: over(shown), flash: over(flash) };
}

// The text that goes with the charts.
function chartText(g, alpha) {
  label(g, CNEUROMOD, BIG.x - BIG.r - 170, BIG.y - BIG.r - 40, { size: 44, weight: 700, color: ACCENT, alpha });
  label(g, "Per participant, radial log scale", 1840, 850, { size: 22, color: MUTED, align: "right", alpha });
}

// The last picture of the scene, at `alpha`: the chart of CNeuroMod fully lit, its text and the
// column of categories. With `skip`, the icons of those categories are left to the caller.
export function drawFinale(g, data, { alpha = 1, skip = [] } = {}) {
  if (alpha <= 0) return;
  const all = data.categories.map(() => 1);
  const none = data.categories.map(() => 0);
  const { lit } = axesOf(data, all, none);
  radar(g, BIG, data.radarValues, data.radarMax, { color: ACCENT, alpha, names: 1, size: 24, ticks: true, lit, nameLit: lit });
  chartText(g, alpha);
  drawCategories(g, data, { shown: all, flash: none, total: 1, heading: 1, count: 1, alpha, skip });
}

// --- The frame -----------------------------------------------------------------------------------
// One entry of the key beside the plot: a dot and a word, in the colour of the group.
function block(g, k, heading, color, alpha) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha = alpha;
  g.translate(24 * (1 - alpha), 0);
  disc(g, COLUMN.x + DOT, BLOCK_Y[k] - 15, DOT, color);
  label(g, heading, COLUMN.x + 44, BLOCK_Y[k], { size: 44, weight: 700, color });
  g.restore();
}

export async function draw(state, { tau }) {
  const { config, g, beats: b, dots, cneuromod, hours, radarValues, radarMax } = state;
  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, config.width, config.height);

  const open = since(tau, 0, 0.7);
  const many = since(tau, b.many);
  const deep = since(tau, b.deep);
  const here = since(tau, b.cneuromod);
  const said = since(tau, b.hours);
  // The plot leaves, then the CNeuroMod dot travels and opens.
  const leave = since(tau, b.most, 0.6);
  const morph = since(tau, b.most + 0.3, 1.4);
  const plot = open * (1 - leave);

  // The scatter plot. A group has no dot until its beat.
  label(g, "fMRI datasets, by depth and breadth", PLOT.x, 76, { size: 34, weight: 600, alpha: plot });
  if (plot > 0) axes(g, plot);
  for (const d of dots) {
    const lit = since(tau, d.t, 0.45);
    const color = d.group === "broad" ? BLUE : d.group === "deep" ? VIOLET : MUTED;
    const x = px(d.hours);
    const y = py(d.n);
    // A dot lands a little large, then settles.
    disc(g, x, y, (d.group ? DOT : 9) * (lit + 0.5 * pulse(tau, d.t, 0.6)), color, lit * (1 - leave));
    if (d.named) dotName(g, d, x, y, color, lit * (1 - leave));
  }
  const cx = px(cneuromod.hours);
  const cy = py(cneuromod.n);
  const ring = pulse(tau, b.cneuromod, 1.2);
  if (ring > 0) {
    g.save();
    g.globalAlpha = ring * 0.6;
    g.strokeStyle = ACCENT;
    g.lineWidth = 3;
    g.beginPath(); g.arc(cx, cy, 14 + 30 * since(tau, b.cneuromod, 1.2), 0, 2 * Math.PI); g.stroke();
    g.restore();
  }
  label(g, CNEUROMOD, cx + 24, cy, { size: 26, weight: 700, color: ACCENT, baseline: "middle", alpha: here * (1 - leave) });
  // While "each participant was scanned for" is said, a line runs from the dot down to the
  // axis of hours; it lands as the number is said.
  const reading = ease((tau - b.scanned) / (b.hours - b.scanned)) * (1 - leave);
  if (reading > 0) {
    g.save();
    g.globalAlpha = 1 - leave;
    g.strokeStyle = ACCENT;
    g.lineWidth = 2;
    g.setLineDash([8, 8]);
    g.beginPath(); g.moveTo(cx, cy + 22); g.lineTo(cx, mix(cy + 22, PLOT.y + PLOT.h, reading)); g.stroke();
    g.restore();
  }
  const callout = said * (1 - leave);
  if (callout > 0) {
    g.save();
    g.globalAlpha = callout;
    g.strokeStyle = ACCENT;
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(cx, cy - 22); g.lineTo(cx, cy - 78); g.stroke();
    g.restore();
    label(g, `${Math.round(hours)} h`, PLOT.x + PLOT.w, cy - 124, { size: 64, weight: 700, color: ACCENT, align: "right", alpha: callout });
    label(g, "per participant", PLOT.x + PLOT.w, cy - 92, { size: 24, weight: 600, color: ACCENT, align: "right", alpha: callout });
  }

  // The text beside it.
  block(g, 0, "Breadth", BLUE, many * (1 - leave));
  block(g, 1, "Depth", VIOLET, deep * (1 - leave));
  block(g, 2, CNEUROMOD, ACCENT, here * (1 - leave));

  // The CNeuroMod dot stays: it travels from its place on the plot to its chart and opens into
  // it. Once it is open the chart dims, and each category of stimuli lights the axes it
  // contributes to as it comes.
  const named = since(tau, b.most + 1.5, 0.6);
  const dim = since(tau, b.categories[0] - 0.3, 0.4);
  const arrived = b.categories.map((t) => since(tau, t, 0.5));
  const flashed = b.categories.map((t) => pulse(tau, t, 1.2));
  const axesNow = axesOf(state, arrived, flashed);
  if (here > 0) {
    const x = mix(cx, BIG.x, morph);
    const y = mix(cy, BIG.y, morph);
    // The dot breathes while it waits, so the plot is never still.
    const size = 14 + 1.5 * Math.sin(2.2 * (tau - b.cneuromod)) * (1 - morph);
    if (morph > 0) {
      radar(g, { x, y, r: mix(size, BIG.r, morph) }, radarValues, radarMax, {
        color: ACCENT, alpha: Math.min(1, morph * 4), frame: morph, names: named, size: 24, ticks: true,
        lit: axesNow.lit.map((v) => mix(1, v, dim)), nameLit: axesNow.lit.map((v) => v * dim), flash: axesNow.flash,
      });
    }
    disc(g, x, y, size * here, ACCENT, 1 - Math.min(1, morph * 4));
  }
  chartText(g, named);
  drawCategories(g, state, { shown: arrived, flash: flashed, total: since(tau, b.count), heading: since(tau, b.domains), count: since(tau, b.categories.at(-1) + 0.6) });
}
