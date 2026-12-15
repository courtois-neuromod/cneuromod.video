// Scene "movies". It opens on the last picture of the scene "landscape", of which only the
// movies icon stays.
//
// First: the icon grows on the left and Friends plays small on the right.
// Then:  the frame moves to the left, the icon becomes a tag in the corner, and the other
//        measures of the same run join the stimulus: the cortical surface, then the physiology.
// Last:  these go. The frame becomes one tile of a mosaic that fills one clip at a time, set by
//        set: the Friends seasons, the movie10 films, the ood segments. The hours of the whole
//        category come beside its tag, then the stories category beside it, with its hours:
//        it has no scene of its own.
//
// The shot with a bundle is the one that plays from the start; every other shot is a tile. The
// mosaic is laid out in the order of the storyboard, by the `group` of each shot. Every beat is
// keyed to the narration (a line or an anchor of config), never to a typed time.
import { image, loadRun } from "./bundle.js";
import { drawIcon } from "./icons.js";
import { categoryPlace, drawFinale, loadData } from "./landscape.js";
import { ACCENT, BACKGROUND, INK, MUTED, ease, font, mix, mixRect } from "./theme.js";
import { drawStreams, drawSubtitle, makeSurface, parcelZ, streamRanges } from "./viz.js";

// Laid out above the caption band (see main.js).
export const stage = true;

const BOTTOM = 870;
const CATEGORY = "Movies";
// The category that has no scene: it is shown beside the tag, on the mosaic.
const ALSO = "Stories";
const ALSO_GAP = 90;

// The icon: large beside the frame, then a tag in the corner.
const HERO = { x: 470, y: 380, size: 220 };
const TAG = { x: 88, y: 60, size: 56 };
// The frame of the stimulus (4:3): small on the right, then on the left beside the brain.
const ALONE = { x: 1010, y: 150, w: 680, h: 510 };
const BESIDE = { x: 110, y: 110, w: 613, h: 460 };
// The surface montage is 1.234 : 1.
const BRAIN = { x: 1010, y: 70, w: 680, h: 551 };
const STREAMS = { x: 110, y: 690, w: 1700, h: 170 };

// The mosaic: one band per set, {group of the shots, name, top, height of a row, tiles per
// row}. A tile keeps the shape of its clip, centred in its slot.
const GRID = { x: 260, w: 1600, gap: 14, labelX: 60 };
const BANDS = [
  { group: "friends", name: "Friends", y: 110, h: 191, columns: 6 },
  { group: "movie10", name: "movie10", y: 321, h: 164, columns: 4 },
  { group: "ood", name: "ood", y: 505, h: 143, columns: 6 },
];

export function anchor(config, word) {
  const a = config.anchors.find((e) => e.word === word);
  if (!a) throw new Error(`scene ${config.id}: no anchor "${word}" in the storyboard`);
  return a.t_s;
}
export const since = (tau, t0, length = 0.6) => ease((tau - t0) / length);

export function label(g, text, x, y, { size = 24, weight = 500, color = INK, align = "left", baseline = "alphabetic", alpha = 1 } = {}) {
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

// The mean fMRI hours per participant of a category (read from the tables, never typed), under
// its large name: the number at its value, and what it counts.
export function drawHours(g, hours, x, y, { alpha = 1 } = {}) {
  label(g, `${Math.round(hours)} h`, x, y, { size: 52, weight: 700, color: ACCENT, align: "center", alpha });
  label(g, "per participant, on average", x, y + 40, { size: 26, color: MUTED, align: "center", alpha });
}

// The tag of a category in the corner: its name, then its hours. Returns where it ends.
export function drawTag(g, name, hours, x, y, { alpha = 1, hoursAlpha = alpha } = {}) {
  const number = `${Math.round(hours)} h`;
  const rest = "per participant";
  const width = (text, size, weight) => { g.save(); g.font = font(size, weight); const w = g.measureText(text).width; g.restore(); return w; };
  const x1 = x + width(name, 30, 600) + 22;
  const x2 = x1 + width(number, 30, 700) + 10;
  label(g, name, x, y, { size: 30, weight: 600, baseline: "middle", alpha });
  label(g, number, x1, y, { size: 30, weight: 700, color: ACCENT, baseline: "middle", alpha: hoursAlpha });
  label(g, rest, x2, y, { size: 26, color: MUTED, baseline: "middle", alpha: hoursAlpha });
  return x2 + width(rest, 26, 500);
}

// The tag of the category with its hours, then the other category beside it: its icon, name
// and hours. Returns where the row ends.
function drawTotals(g, data, category, also, { tag = 0, totals = 0, other = 0 } = {}) {
  const end = drawTag(g, CATEGORY, data.categories[category].hours, TAG.x + TAG.size / 2 + 18, TAG.y, { alpha: tag, hoursAlpha: totals });
  const x = end + ALSO_GAP;
  const c = data.categories[also];
  if (other > 0) drawIcon(g, c.icon, x + TAG.size / 2, TAG.y, TAG.size, { alpha: other });
  return drawTag(g, c.name, c.hours, x + TAG.size + 18, TAG.y, { alpha: other });
}

// The slots of the mosaic, {shot id: rectangle}, and the bands with their shots.
function layout(shots) {
  const slots = {};
  let shift = 0;   // height added by the extra rows of the bands above
  const bands = BANDS.map((band) => {
    const ids = Object.keys(shots).filter((id) => shots[id].group === band.group);
    if (!ids.length) throw new Error(`the movies page needs shots of group "${band.group}"`);
    const slotW = (GRID.w - GRID.gap * (band.columns - 1)) / band.columns;
    const pitch = band.h + GRID.gap + 6;
    const top = band.y + shift;
    ids.forEach((id, k) => {
      const [w, h] = shots[id].display;
      const fit = Math.min(slotW / w, band.h / h);
      const x = GRID.x + (k % band.columns) * (slotW + GRID.gap);
      const y = top + Math.floor(k / band.columns) * pitch;
      slots[id] = { x: x + (slotW - w * fit) / 2, y: y + (band.h - h * fit) / 2, w: w * fit, h: h * fit };
    });
    shift += (Math.ceil(ids.length / band.columns) - 1) * pitch;
    return { ...band, top, ids };
  });
  const bottom = Math.max(...Object.values(slots).map((s) => s.y + s.h));
  if (bottom > BOTTOM) throw new Error(`the mosaic ends at ${Math.round(bottom)} px, below ${BOTTOM}`);
  return { slots, bands };
}

export async function load(config, canvas) {
  if (config.stage_height < BOTTOM) throw new Error(`the movies page draws down to ${BOTTOM} px, the stage ends at ${config.stage_height}`);
  const withBundle = Object.entries(config.shots).filter(([, s]) => s.bundle);
  if (withBundle.length !== 1) throw new Error(`scene ${config.id}: the movies page needs one shot with a bundle, it has ${withBundle.length}`);
  const [mainId, shot] = withBundle[0];
  const [data, run] = await Promise.all([loadData(config.tables), loadRun(shot.bundle, shot)]);

  const category = data.categories.findIndex((c) => c.name === CATEGORY);
  if (category < 0) throw new Error(`no category "${CATEGORY}" in the landscape`);
  const also = data.categories.findIndex((c) => c.name === ALSO);
  if (also < 0) throw new Error(`no category "${ALSO}" in the landscape`);
  const end = drawTotals(canvas.getContext("2d"), data, category, also);
  if (end > GRID.x + GRID.w) throw new Error(`text does not fit: the hours beside the tag end at ${Math.round(end)} px, ${GRID.x + GRID.w} allowed`);

  const lines = config.lines;
  if (lines.length < 3) throw new Error(`scene ${config.id}: the movies page is timed on three lines`);
  const beats = {
    movies: anchor(config, "movies"),
    friends: anchor(config, "Friends"),
    measures: lines[1].start_s,
    brain: anchor(config, "brain"),
    body: anchor(config, "heartbeat"),
    mosaic: lines[2].start_s,
    different: anchor(config, "different"),
  };

  // The tiles come one at a time: the sets like the stimulus shown up to the word that sets
  // the last one apart, then that last set over the rest of the scene.
  const { slots, bands } = layout(config.shots);
  const tiles = bands.flatMap((band) => band.ids.filter((id) => id !== mainId).map((id) => ({ id, band, shot: config.shots[id], slot: slots[id] })));
  const last = bands.at(-1);
  const spread = (list, t0, t1) => list.forEach((tile, k) => { tile.t = mix(t0, t1, list.length > 1 ? k / (list.length - 1) : 0); });
  spread(tiles.filter((t) => t.band !== last), beats.mosaic + 0.5, beats.different + 0.3);
  spread(tiles.filter((t) => t.band === last), beats.different + 0.5, config.duration_s - 1.0);
  for (const band of bands) band.t = Math.min(...tiles.filter((t) => t.band === band).map((t) => t.t));

  const t1 = shot.start_s + shot.duration_s;
  return {
    config, shot, run, data, category, also, beats, tiles, bands,
    slot: slots[mainId],
    g: canvas.getContext("2d"),
    surface: makeSurface(run.surfBg, run.surfLabels),
    ranges: run.physio ? streamRanges(run.physio, shot.start_s - 8, t1) : null,
  };
}

// Frame of a shot on frame i of the scene, or null before the shot starts (or when it has none).
export function clipFrame(config, shot, i) {
  const k = i - Math.round(shot.offset_s * config.fps);
  if (k < 0 || !shot.n_frames) return null;
  return `${shot.clip}${String(Math.min(k, shot.n_frames - 1) + 1).padStart(5, "0")}.jpg`;
}

export function picture(g, frame, rect, radius) {
  g.save();
  g.beginPath();
  g.roundRect(rect.x, rect.y, rect.w, rect.h, radius);
  g.clip();
  g.drawImage(frame, rect.x, rect.y, rect.w, rect.h);
  g.restore();
}

export async function draw(state, { i, tau }) {
  const { config, shot, g, run, surface, ranges, data, category, also, beats: b, tiles, bands, slot } = state;
  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, config.width, config.height);
  g.imageSmoothingQuality = "high";

  const leave = since(tau, 0.1, 0.6);           // the landscape goes
  const grow = since(tau, 0.3, 0.8);            // the icon grows beside the frame
  const play = since(tau, b.movies, 0.6);       // the stimulus appears
  const named = since(tau, b.friends, 0.5);
  const move = since(tau, b.measures, 0.8);     // the frame moves left, the icon becomes a tag
  const brain = since(tau, b.brain, 0.6);
  const body = since(tau, b.body, 0.6);
  const out = since(tau, b.mosaic, 0.5);        // the measures go
  const tile = since(tau, b.mosaic + 0.2, 0.8); // the frame becomes a tile

  // What is left of the landscape, and the icon that stays.
  drawFinale(g, data, { alpha: 1 - leave, skip: [category] });
  const place = categoryPlace(category);
  const at = (k) => mix(mix(place[k], HERO[k], grow), TAG[k], move);
  drawIcon(g, data.categories[category].icon, at("x"), at("y"), at("size"));
  // Its large name waits for the landscape to be gone, and goes before the frame moves over it.
  const clear = 1 - since(tau, b.measures, 0.3);
  label(g, CATEGORY, HERO.x, HERO.y + HERO.size / 2 + 76, { size: 60, weight: 700, align: "center", alpha: since(tau, 0.9, 0.4) * clear });
  // The tag. With the mosaic, which shows the whole category, its hours; then the stories.
  drawTotals(g, data, category, also, { tag: move, totals: since(tau, b.mosaic + 0.2, 0.5), other: since(tau, b.mosaic + 0.7, 0.5) });

  // The stimulus, with the sentence being said in it. Time on the bundle clock.
  const url = clipFrame(config, shot, i);
  const video = mixRect(mixRect(ALONE, BESIDE, move), slot, tile);
  if (url && play > 0) {
    const t = shot.start_s + Math.min(i - Math.round(shot.offset_s * config.fps), shot.n_frames - 1) / config.fps;
    const radius = mix(18, 8, tile);
    g.save();
    g.globalAlpha = play;
    g.translate(0, 30 * (1 - play));
    picture(g, await image(url), video, radius);
    g.beginPath();
    g.roundRect(video.x, video.y, video.w, video.h, radius);
    g.clip();
    g.globalAlpha = play * (1 - tile);
    drawSubtitle(g, video, run.tracks.speech, t);
    g.restore();
    const text = named * clear;
    label(g, "Friends", ALONE.x, ALONE.y + ALONE.h + 60, { size: 40, weight: 700, alpha: text });

    // The other measures of the run: the cortical surface, coloured by the activity of each
    // parcel, and the physiology streams.
    const surfaceAlpha = brain * (1 - out);
    if (surfaceAlpha > 0) {
      surface.paint(parcelZ(run.brain, t));
      g.save();
      g.globalAlpha = surfaceAlpha;
      g.drawImage(surface.canvas, BRAIN.x, BRAIN.y, BRAIN.w, BRAIN.h);
      g.restore();
      label(g, "Brain activity", BRAIN.x + BRAIN.w / 2, BRAIN.y + BRAIN.h + 34, { size: 26, color: MUTED, align: "center", alpha: surfaceAlpha });
    }
    const streamsAlpha = body * (1 - out);
    if (streamsAlpha > 0 && run.physio) {
      g.save();
      g.globalAlpha = streamsAlpha;
      g.translate(0, (1 - body) * 40);
      drawStreams(g, STREAMS, run.physio, ranges, t);
      g.restore();
    }
  }

  // The mosaic: the name of each set as its first tile comes, then its tiles.
  for (const band of bands) {
    const alpha = since(tau, band === bands[0] ? b.mosaic + 0.2 : band.t, 0.5);
    label(g, band.name, GRID.labelX, band.top + 40, { size: 32, weight: 700, alpha });
  }
  for (const item of tiles) {
    const alpha = since(tau, item.t, 0.35);
    const frame = alpha > 0 && clipFrame(config, item.shot, i);
    if (!frame) continue;
    // A tile lands a little small, then settles.
    const k = mix(0.88, 1, alpha);
    const s = item.slot;
    g.save();
    g.globalAlpha = alpha;
    picture(g, await image(frame), { x: s.x + s.w * (1 - k) / 2, y: s.y + s.h * (1 - k) / 2, w: s.w * k, h: s.h * k }, 8);
    g.restore();
  }
}
