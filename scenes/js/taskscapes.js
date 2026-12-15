// Scene "taskscapes", in the grammar of the scenes "movies", "videogames" and "localizers": the
// icon of the category, then real data of one of its datasets, CNeuroMod-THINGS.
//
// First: the picture the localizers scene ends on, the cortical surface of one participant
//        with the fLoc areas lit, and the taskscapes icon large on the left with its name
//        and the hours of the category.
// Then:  the icon becomes a tag in the corner, which keeps the hours, the surface moves to the left, and a wall of
//        object pictures fills the right: concepts of the task.
// Last:  the wall goes. One area at a time (AREAS), the area stays lit on the surface (the
//        others dim, a ring marks it), two of the pictures it responded to most come large,
//        then shrink into a pile of its top ten.
//
// The surface, the areas, the rankings and the wall are read from the THINGS page of the
// dashboard (things.dash, `config.maps.things`); the pictures of the piles are the ones that
// page shows for the same images, in a larger size (`config.assets.pictures`, written by
// `fetch-things-pictures`): a public-domain picture of the concept (THINGSplus) or an openly
// licensed picture close to the stimulus, drawn whole and credited under its pile. An image
// with no such picture is a card with its name, as on that page. The stimuli themselves are
// never shown, and the frame says so. Every beat is keyed to an anchor of the narration.
import { image } from "./bundle.js";
import { drawIcon } from "./icons.js";
import { loadHours } from "./landscape.js";
import { anchor, drawHours, drawTag, label, picture, since } from "./movies.js";
import { BACKGROUND, FAINT, INK, MUTED, font, mix, mixRect, wrapWords } from "./theme.js";
import { makeRoiSurface } from "./viz.js";

// Laid out above the caption band (see main.js).
export const stage = true;

const BOTTOM = 870;
const CATEGORY = "Taskscapes";
const ICON = "taskscapes";
const ENTRY = "sub-01";
const LAYER = "rois";
// The ranking of the page that is shown: the response averaged over the voxels of the area.
const RANKING = "mean";
// The areas that get a pile, in the order they are named: the name said, the anchors of the
// narration that bring the large pictures (`at`) and the pile (`pile`), and the two images of
// its top ten that come large (chosen by eye: the plainest face, the plainest body part).
const AREAS = [
  { roi: "FFA", name: "Face area", at: "face", pile: "images", large: ["woman_06s", "girl_01b"] },
  { roi: "EBA", name: "Body area", at: "body", pile: "more", large: ["hip_02s", "hip_01b"] },
];

// The icon: large on the left, then a tag in the corner (as in the movies scene).
const HERO = { x: 470, y: 380, size: 220 };
const TAG = { x: 88, y: 60, size: 56 };
// The surface montage: where the localizers scene leaves it, then on the left. Its width
// follows from the picture.
const CENTRE = { x: 770, y: 60, h: 720 };
const LEFT = { x: 70, y: 110, h: 660 };
// What fills the right: the wall of concepts, then one block per area.
const RIGHT = { x: 752, right: 1860, y: 100, bottom: 800 };
const WALL = { columns: 19, pitch: 57, tile: 53 };
// A block: the name of the area on the left, its pile on the right (rows of `columns` tiles,
// each a little tilted and off its place, by TILT and SHIFT in turn), the credits under it.
// The two large pictures come side by side over the place of the pile.
const BLOCKS = { y: 56, pitch: 376, x: 1010, columns: 5, tile: 160, step: 170, large: 330, gap: 24, credit: 358 };
const TILT = [-0.05, 0.03, -0.02, 0.05, -0.04, 0.04, -0.03, 0.02, -0.05, 0.03];
const SHIFT = [[3, -2], [-2, 3], [2, 2], [-3, -1], [1, 3], [-2, -3], [3, 1], [-1, 2], [2, -3], [-3, 2]];
const VIEWS = { columns: 2, rows: 3, min_px: 12 };
const RING = 24;
const HEADER_Y = 70;
const NOTE_Y = 842;
const NOTE = "Shown: openly licensed pictures close to the stimuli, not the stimuli";

async function json(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
  return r.json();
}

export async function load(config, canvas) {
  if (config.stage_height < BOTTOM) throw new Error(`the taskscapes page draws down to ${BOTTOM} px, the stage ends at ${config.stage_height}`);
  if (!config.maps.things) throw new Error(`scene ${config.id}: the taskscapes page needs the map "things"`);
  const data = `${config.maps.things}data/`;
  const dir = `${data}${ENTRY}/`;
  const [index, entry, hours] = await Promise.all([json(`${data}index.json`), json(`${dir}entry.json`), loadHours(config.tables, CATEGORY)]);
  const layer = entry.layers.find((l) => l.key === LAYER);
  if (!layer) throw new Error(`no layer "${LAYER}" in ${dir}entry.json`);
  const [bg, labels] = await Promise.all([image(`${dir}${entry.views.surface.bg_file}`), image(`${dir}${layer.files.surface}`)]);
  const surface = makeRoiSurface(bg, labels, layer.rois.map((roi) => roi.color));

  // The areas the pictures are ranked in are small: a ring marks each on every view of the
  // montage (three rows of two) where it shows, around the centre of its pixels there.
  const W = surface.width, H = surface.height;
  const reader = new OffscreenCanvas(W, H).getContext("2d", { willReadFrequently: true });
  reader.imageSmoothingEnabled = false;
  reader.drawImage(labels, 0, 0);
  const lab = reader.getImageData(0, 0, W, H).data;
  const sums = new Map();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const roi = (lab[(y * W + x) * 4] | (lab[(y * W + x) * 4 + 1] << 8)) - 1;
    if (roi < 0) continue;
    const key = `${roi}/${Math.floor((x * VIEWS.columns) / W)}/${Math.floor((y * VIEWS.rows) / H)}`;
    const e = sums.get(key) || sums.set(key, { roi, n: 0, x: 0, y: 0 }).get(key);
    e.n += 1; e.x += x; e.y += y;
  }
  const rings = [...sums.values()].filter((e) => e.n >= VIEWS.min_px).map((e) => ({ roi: e.roi, x: e.x / e.n / W, y: e.y / e.n / H }));

  // The pictures of the concepts of the wall, by name.
  const pictures = {};
  await Promise.all(index.concepts.map(async (concept) => { pictures[concept] = await image(`${data}concepts/${concept}.webp`); }));

  // One block per area: its top images in the order of the ranking, each with its picture.
  // The list of pictures was written from the same page: it must still agree with it.
  if (!config.assets.pictures) throw new Error(`scene ${config.id}: the taskscapes page needs the asset "pictures"`);
  const listed = await json(`${config.assets.pictures}pictures.json`);
  if (listed.entry !== ENTRY || listed.ranking !== RANKING) throw new Error(`pictures.json is for ${listed.entry}, ranking "${listed.ranking}": run fetch-things-pictures`);
  const g = canvas.getContext("2d");
  const pileW = (BLOCKS.columns - 1) * BLOCKS.step + BLOCKS.tile;
  const fit = (img, box) => {
    const k = Math.min(box.w / img.naturalWidth, box.h / img.naturalHeight);
    const w = img.naturalWidth * k, h = img.naturalHeight * k;
    return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
  };
  const blocks = await Promise.all(AREAS.map(async (area, n) => {
    const k = layer.rois.findIndex((roi) => roi.key === area.roi);
    if (k < 0) throw new Error(`no area ${area.roi} in the layer "${LAYER}"`);
    const top = entry.rankings[area.roi]?.[RANKING]?.top;
    const items = listed.areas[area.roi];
    if (!top || !items || top.length !== items.length || top.some((t, m) => t.image !== items[m].image)) {
      throw new Error(`pictures.json does not hold the ranking "${RANKING}" of ${area.roi} of the THINGS page: run fetch-things-pictures`);
    }
    if (items.length > TILT.length || items.length > BLOCKS.columns * 2) throw new Error(`${items.length} pictures do not fit in a pile`);
    const y = BLOCKS.y + n * BLOCKS.pitch;
    const large = area.large.map((name) => {
      const m = items.findIndex((item) => item.image === name);
      if (m < 0 || !items[m].file) throw new Error(`${name} is not a picture of the top images of ${area.roi}`);
      return m;
    });
    const largeW = large.length * BLOCKS.large + (large.length - 1) * BLOCKS.gap;
    const tiles = await Promise.all(items.map(async (item, m) => {
      const slot = {
        x: BLOCKS.x + (m % BLOCKS.columns) * BLOCKS.step + SHIFT[m][0],
        y: y + Math.floor(m / BLOCKS.columns) * BLOCKS.step + SHIFT[m][1],
        w: BLOCKS.tile, h: BLOCKS.tile,
      };
      if (!item.file) {
        // No picture: a card with the name of the category, on one or two lines.
        const name = item.category.replaceAll("_", " ");
        g.font = font(24, 600);
        const lines = wrapWords(g, name.split(" ").map((text) => ({ text })), BLOCKS.tile - 20);
        if (lines.length > 2) throw new Error(`text does not fit: the card "${name}"`);
        return { card: lines.map((line) => line.map((e) => e.word.text).join(" ")), rect: slot, tilt: TILT[m] };
      }
      const img = await image(`${config.assets.pictures}${item.file}`);
      const rect = fit(img, slot);
      const l = large.indexOf(m);
      const big = l < 0 ? null : fit(img, { x: BLOCKS.x + (pileW - largeW) / 2 + l * (BLOCKS.large + BLOCKS.gap), y: y + (2 * BLOCKS.step - BLOCKS.large) / 2, w: BLOCKS.large, h: BLOCKS.large });
      return { img, rect, big, order: l, tilt: TILT[m] };
    }));
    // The credits of the openly licensed pictures of the pile: author and licence.
    const open = [...new Map(items.filter((item) => item.credit).map((item) => [item.file, `${item.credit.author} (${item.credit.licence})`])).values()];
    const others = items.some((item) => item.file && !item.credit) ? "; others: THINGSplus (CC0)" : "";
    const credit = open.length ? `${open.join(", ")}${others}` : "Pictures: THINGSplus (CC0)";
    const roi = layer.rois[k];
    return { k, name: area.name, sub: `${roi.key}, top ${items.length} images`, color: roi.color, tiles, credit, y, t: anchor(config, area.at), pile: anchor(config, area.pile) };
  }));
  if (blocks.at(-1).y + BLOCKS.credit > RIGHT.bottom + 10) throw new Error(`${blocks.length} blocks do not fit above the note`);
  if (BLOCKS.x + pileW + 4 > RIGHT.right) throw new Error("the pile is too wide for its place");

  // The wall: every concept of the page, in the order of the data, centred in its place.
  const wallRows = Math.ceil(index.concepts.length / WALL.columns);
  const wall = {
    x: RIGHT.x + (RIGHT.right - RIGHT.x - ((WALL.columns - 1) * WALL.pitch + WALL.tile)) / 2,
    y: RIGHT.y + (RIGHT.bottom - RIGHT.y - ((wallRows - 1) * WALL.pitch + WALL.tile)) / 2,
    tiles: index.concepts.map((concept) => pictures[concept]),
  };
  if (wall.x < RIGHT.x || wall.y < RIGHT.y) throw new Error(`${index.concepts.length} concepts do not fit in the wall`);

  // The surface moves and the wall comes on the first line; each block on the line of its area.
  const beats = { move: anchor(config, "track"), wall: anchor(config, "thousands"), sort: blocks[0].t };
  if (blocks.some((block, n) => block.pile <= block.t || (n && block.t <= blocks[n - 1].pile))) throw new Error("the anchors of the areas are not in order");

  const place = (p) => ({ x: p.x, y: p.y, w: (p.h * surface.width) / surface.height, h: p.h });
  const brain = { centre: place(CENTRE), left: place(LEFT) };
  if (brain.left.x + brain.left.w > RIGHT.x - 20) throw new Error("the surface is too wide for its place");
  if (brain.left.y + brain.left.h + 50 > BOTTOM) throw new Error("the surface is too tall for the stage");

  // Text that is not measured when drawn: checked once here.
  const headers = { wall: "CNeuroMod-THINGS: pictures of objects" };
  g.font = font(26, 500);
  for (const text of [headers.wall, NOTE]) {
    if (g.measureText(text).width > RIGHT.right - RIGHT.x) throw new Error(`text does not fit: "${text}"`);
  }
  for (const block of blocks) {
    g.font = font(34, 600);
    if (RIGHT.x + 30 + g.measureText(block.name).width > BLOCKS.x - 16) throw new Error(`text does not fit: the name "${block.name}" runs into its pile`);
    g.font = font(22, 500);
    if (RIGHT.x + 30 + g.measureText(block.sub).width > BLOCKS.x - 16) throw new Error(`text does not fit: "${block.sub}" runs into its pile`);
    g.font = font(20, 500);
    if (g.measureText(block.credit).width > RIGHT.right - RIGHT.x) throw new Error(`text does not fit: "${block.credit}"`);
  }

  return { config, g, surface, blocks, rings, wall, hours, beats, brain, entry, headers, alpha: new Float32Array(layer.rois.length).fill(1) };
}

export async function draw(state, { tau }) {
  const { config, g, surface, blocks, rings, wall, hours, beats: b, brain, entry, headers, alpha } = state;
  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, config.width, config.height);
  g.imageSmoothingQuality = "high";

  const move = since(tau, b.move, 0.8);       // the surface moves left, the icon becomes a tag
  const sorted = since(tau, b.sort, 0.4);     // the wall goes, the areas dim

  const at = (k) => mix(HERO[k], TAG[k], move);
  drawIcon(g, ICON, at("x"), at("y"), at("size"), { alpha: since(tau, 0, 0.5) });
  label(g, CATEGORY, HERO.x, HERO.y + HERO.size / 2 + 76, { size: 60, weight: 700, align: "center", alpha: since(tau, 0.3, 0.4) * (1 - since(tau, b.move, 0.3)) });
  drawHours(g, hours, HERO.x, HERO.y + HERO.size / 2 + 146, { alpha: since(tau, 0.5, 0.4) * (1 - since(tau, b.move, 0.3)) });
  drawTag(g, CATEGORY, hours, TAG.x + TAG.size / 2 + 18, TAG.y, { alpha: move });

  // The surface: every area lit, then only those whose block has come.
  alpha.fill(1 - 0.8 * sorted);
  for (const block of blocks) alpha[block.k] = 1 - 0.8 * sorted * (1 - since(tau, block.t, 0.4));
  surface.paint(alpha);
  const where = mixRect(brain.centre, brain.left, move);
  g.drawImage(surface.canvas, where.x, where.y, where.w, where.h);
  // A ring around the area whose block is coming, which then stays, fainter.
  for (const ring of rings) {
    const block = blocks.find((e) => e.k === ring.roi);
    if (!block) continue;
    const a = since(tau, block.t, 0.4) * mix(1, 0.45, since(tau, block.pile + 0.9, 0.5));
    if (a <= 0) continue;
    g.save();
    g.globalAlpha = a;
    g.strokeStyle = block.color;
    g.lineWidth = 4;
    g.beginPath(); g.arc(where.x + ring.x * where.w, where.y + ring.y * where.h, RING, 0, 2 * Math.PI); g.stroke();
    g.restore();
  }
  label(g, `fLoc areas, ${entry.label}`, where.x + where.w / 2, where.y + where.h + 44, { size: 26, color: MUTED, align: "center" });

  // The wall of concepts: its pictures come one after the other, within a second.
  const shown = 1 - sorted;
  if (tau >= b.wall && shown > 0) {
    wall.tiles.forEach((tile, n) => {
      const a = since(tau, b.wall + n / wall.tiles.length, 0.3) * shown;
      if (a <= 0) return;
      g.save();
      g.globalAlpha = a;
      picture(g, tile, { x: wall.x + (n % WALL.columns) * WALL.pitch, y: wall.y + Math.floor(n / WALL.columns) * WALL.pitch, w: WALL.tile, h: WALL.tile }, 6);
      g.restore();
    });
  }
  label(g, headers.wall, RIGHT.x, HEADER_Y, { size: 26, color: MUTED, alpha: since(tau, b.wall, 0.4) * shown });
  label(g, NOTE, RIGHT.x, NOTE_Y, { size: 26, color: MUTED, alpha: since(tau, b.wall, 0.4) });

  // The blocks: the name of the area, two pictures large, then the pile they go into.
  for (const block of blocks) {
    const named = since(tau, block.t, 0.4);
    if (named <= 0) continue;
    const middle = block.y + BLOCKS.step - (BLOCKS.step - BLOCKS.tile) / 2;
    g.save();
    g.globalAlpha = named;
    g.fillStyle = block.color;
    g.beginPath(); g.arc(RIGHT.x + 10, middle - 16, 10, 0, 2 * Math.PI); g.fill();
    g.restore();
    label(g, block.name, RIGHT.x + 30, middle - 16, { size: 34, weight: 600, color: INK, baseline: "middle", alpha: named });
    label(g, block.sub, RIGHT.x + 30, middle + 24, { size: 22, color: MUTED, baseline: "middle", alpha: named });
    label(g, block.credit, RIGHT.x, block.y + BLOCKS.credit, { size: 20, color: MUTED, alpha: since(tau, block.pile + 0.4, 0.4) });

    const piled = since(tau, block.pile, 0.8);
    const tile = (e, rect, a, tilt) => {
      if (a <= 0) return;
      g.save();
      g.globalAlpha = a;
      g.translate(rect.x + rect.w / 2, rect.y + rect.h / 2);
      g.rotate(tilt);
      const r = { x: -rect.w / 2, y: -rect.h / 2, w: rect.w, h: rect.h };
      if (e.img) picture(g, e.img, r, 8);
      else {
        g.fillStyle = FAINT;
        g.beginPath(); g.roundRect(r.x, r.y, r.w, r.h, 8); g.fill();
        e.card.forEach((text, m) => label(g, text, 0, (m - (e.card.length - 1) / 2) * 30, { size: 24, weight: 600, color: MUTED, align: "center", baseline: "middle" }));
      }
      g.restore();
    };
    // The pile first, then the large pictures over it, on their way to their place in it.
    let later = 0;
    block.tiles.forEach((e) => { if (!e.big) tile(e, e.rect, since(tau, block.pile + 0.2 + 0.05 * later++, 0.4), e.tilt); });
    block.tiles.forEach((e) => { if (e.big) tile(e, mixRect(e.big, e.rect, piled), since(tau, block.t + 0.3 + 0.35 * e.order, 0.4), e.tilt * piled); });
  }
}
