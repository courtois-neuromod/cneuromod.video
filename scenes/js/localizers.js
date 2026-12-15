// Scene "localizers", in the grammar of the scenes "movies" and "videogames": the icon of the
// category, then real data of one of its datasets.
//
// First: the localizers icon comes large on the left, with its name and the hours of the
//        category.
// Then:  as the maps are named, the cortical surface of one participant comes beside it
//        (lateral, medial and ventral views), and the areas found by the fLoc localizer light
//        up on it one category at a time (faces, places, bodies), each with its names, as the
//        narration names the category.
//
// The surface, the areas, their names and colours are read from the fLoc page of the dashboard
// (floc.dash, `config.maps.floc`). Every beat is keyed to an anchor of the narration.
import { image } from "./bundle.js";
import { drawIcon } from "./icons.js";
import { loadHours } from "./landscape.js";
import { anchor, drawHours, label, since } from "./movies.js";
import { BACKGROUND, MUTED, font } from "./theme.js";
import { makeRoiSurface } from "./viz.js";

// Laid out above the caption band (see main.js).
export const stage = true;

const BOTTOM = 870;
const CATEGORY = "Localizers";
const ICON = "localizers";
const ENTRY = "sub-01";
const LAYER = "task";
// What the page calls the categories of areas of the fLoc data.
const GROUPS = { face: "Faces", scene: "Places", body: "Bodies" };

// The icon, at the place it has in the movies and videogames scenes.
const HERO = { x: 470, y: 380, size: 220 };
// The surface montage, three rows of two views; its width follows from the picture.
const BRAIN = { x: 770, y: 60, h: 720 };
const LEGEND = { x: 1500, right: 1860, y: 250, pitch: 160 };

export async function load(config, canvas) {
  if (config.stage_height < BOTTOM) throw new Error(`the localizers page draws down to ${BOTTOM} px, the stage ends at ${config.stage_height}`);
  if (!config.maps.floc) throw new Error(`scene ${config.id}: the localizers page needs the map "floc"`);
  const dir = `${config.maps.floc}data/${ENTRY}/`;
  const r = await fetch(`${dir}entry.json`);
  if (!r.ok) throw new Error(`${dir}entry.json: HTTP ${r.status}`);
  const entry = await r.json();
  const layer = entry.layers.find((l) => l.key === LAYER);
  if (!layer) throw new Error(`no layer "${LAYER}" in ${dir}entry.json`);
  const [bg, labels, hours] = await Promise.all([image(`${dir}${entry.views.surface.bg_file}`), image(`${dir}${layer.files.surface}`), loadHours(config.tables, CATEGORY)]);
  const surface = makeRoiSurface(bg, labels, layer.rois.map((roi) => roi.color));

  // The categories of areas, in the order of the data, each with its areas.
  const groups = [];
  layer.rois.forEach((roi, k) => {
    if (!GROUPS[roi.category]) throw new Error(`no name for the category "${roi.category}" of ${roi.name}`);
    let group = groups.find((e) => e.category === roi.category);
    if (!group) groups.push(group = { category: roi.category, name: GROUPS[roi.category], rois: [] });
    group.rois.push({ k, name: roi.name, color: roi.color });
  });

  // The surface comes with the maps; each category lights up as it is named (its name on
  // the frame, in lowercase, is an anchor of the narration).
  const beats = { brain: anchor(config, "maps") };
  groups.forEach((group, n) => {
    group.t = anchor(config, group.name.toLowerCase());
    group.y = LEGEND.y + n * LEGEND.pitch;
  });

  const brain = { x: BRAIN.x, y: BRAIN.y, w: (BRAIN.h * surface.width) / surface.height, h: BRAIN.h };
  if (brain.x + brain.w > LEGEND.x - 40) throw new Error("the surface is too wide for its place");
  if (brain.y + brain.h + 50 > BOTTOM) throw new Error("the surface is too tall for the stage");

  // The names of the areas of a group on one row, each after a dot of its colour.
  const g = canvas.getContext("2d");
  g.font = font(30, 600);
  for (const group of groups) {
    let x = LEGEND.x;
    for (const roi of group.rois) {
      roi.x = x;
      x += 30 + g.measureText(roi.name).width + 28;
    }
    if (x - 28 > LEGEND.right) throw new Error(`text does not fit: the areas of "${group.name}" end at ${Math.round(x - 28)} px, ${LEGEND.right} allowed`);
  }

  return { config, g, surface, groups, hours, beats, brain, entry, alpha: new Float32Array(layer.rois.length) };
}

export async function draw(state, { tau }) {
  const { config, g, surface, groups, hours, beats: b, brain, entry, alpha } = state;
  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, config.width, config.height);
  g.imageSmoothingQuality = "high";

  const come = since(tau, 0, 0.5);
  drawIcon(g, ICON, HERO.x, HERO.y, HERO.size, { alpha: come });
  label(g, CATEGORY, HERO.x, HERO.y + HERO.size / 2 + 76, { size: 60, weight: 700, align: "center", alpha: since(tau, 0.3, 0.4) });
  drawHours(g, hours, HERO.x, HERO.y + HERO.size / 2 + 146, { alpha: since(tau, 0.5, 0.4) });

  const show = since(tau, b.brain, 0.6);
  if (show <= 0) return;
  for (const group of groups) for (const roi of group.rois) alpha[roi.k] = since(tau, group.t, 0.4);
  surface.paint(alpha);
  g.save();
  g.globalAlpha = show;
  g.translate(0, 30 * (1 - show));
  g.drawImage(surface.canvas, brain.x, brain.y, brain.w, brain.h);
  g.restore();
  label(g, `fLoc localizer, ${entry.label}`, brain.x + brain.w / 2, brain.y + brain.h + 44, { size: 26, color: MUTED, align: "center", alpha: show });

  for (const group of groups) {
    const a = since(tau, group.t, 0.4);
    label(g, group.name, LEGEND.x, group.y, { size: 38, weight: 700, alpha: a });
    for (const roi of group.rois) {
      g.save();
      g.globalAlpha = a;
      g.fillStyle = roi.color;
      g.beginPath(); g.arc(roi.x + 10, group.y + 46, 10, 0, 2 * Math.PI); g.fill();
      g.restore();
      label(g, roi.name, roi.x + 30, group.y + 57, { size: 30, weight: 600, alpha: a });
    }
  }
}
