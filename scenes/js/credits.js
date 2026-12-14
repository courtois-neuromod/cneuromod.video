// Scene "credits": the silent card that ends the video. The NeuroMod logo and the address, the
// authors of the paper in its order, the funders and the logos of the two institutions.
//
// Nothing is typed in but the layout and the line about the funders: the authors are read from
// the asset `authors` (`{authors: [name]}`, written by `fetch-authors` from the paper), the
// logos from the asset `logos` (the content of the cneuromod.ca site), and the credit of the
// music, at the foot, from `config.music_credit` (`music.credit` in invoke.yaml). The authors fill
// COLUMNS columns, each read from the top, at the largest size at which every name fits.
//
// The scene has no line, so no caption band: the page draws on the whole frame (see main.js).
// Everything comes together over the first FADE seconds and then holds.
import { image } from "./bundle.js";
import { label, since } from "./movies.js";
import { BACKGROUND, INK, MUTED, font } from "./theme.js";

// The page has the whole frame, as its scene has no caption (see main.js).
export const stage = true;

const FADE = 0.8;
const URL = "cneuromod.ca";
const FUNDER = "Funded by the Courtois Foundation, with support from IVADO and NSERC";
// The logos, under the asset `logos`: [file, height drawn].
const NEUROMOD = ["collaborators/collaborators/logo_neuromod_white.png", 96];
const INSTITUTIONS = [["about/about/logo_udem_white.png", 104], ["about/about/logo_ciusss_white.png", 104]];

const HEAD = { logoY: 64, urlY: 236, urlSize: 52 };
// The authors: the box of their columns, and the sizes their names may take.
const AUTHORS = { x: 190, y: 300, w: 1540, h: 470, columns: 4, gap: 40, size: [22, 32] };
const FOOT = { textY: 846, textSize: 30, logoY: 884, gap: 90, creditY: 1036, creditSize: 22 };

async function logo(base, [file, h]) {
  const img = await image(`${base}${file}`);
  return { img, w: (img.naturalWidth * h) / img.naturalHeight, h };
}

export async function load(config, canvas) {
  if (config.lines.length) throw new Error(`scene ${config.id}: the credits page uses the whole frame, its scene must have no line`);
  if (!config.assets.authors || !config.assets.logos) throw new Error("the credits page needs the assets `authors` and `logos`");
  const g = canvas.getContext("2d");
  const r = await fetch(config.assets.authors);
  if (!r.ok) throw new Error(`${config.assets.authors}: HTTP ${r.status}`);
  const names = (await r.json()).authors;
  if (!names.length) throw new Error("the credits page has no author to show");

  // The largest size at which the widest name fits its column and the rows fit the box.
  const rows = Math.ceil(names.length / AUTHORS.columns);
  const columnW = (AUTHORS.w - AUTHORS.gap * (AUTHORS.columns - 1)) / AUTHORS.columns;
  const [smallest, largest] = AUTHORS.size;
  g.font = font(largest, 500);
  const widest = Math.max(...names.map((name) => g.measureText(name).width));
  const size = Math.floor(Math.min(largest, (largest * columnW) / widest, AUTHORS.h / rows / 1.5));
  if (size < smallest) throw new Error(`text does not fit: ${names.length} authors at ${size} px, ${smallest} px is the smallest allowed`);
  const pitch = AUTHORS.h / rows;
  // Each column is as wide as its widest name, and the columns are centred as a whole.
  g.font = font(size, 500);
  const widths = Array.from({ length: AUTHORS.columns }, (_, c) =>
    Math.max(0, ...names.slice(c * rows, (c + 1) * rows).map((name) => g.measureText(name).width)));
  const used = widths.filter((w) => w > 0);
  const gap = Math.min(110, (AUTHORS.w - used.reduce((a, b) => a + b, 0)) / Math.max(1, used.length - 1));
  let x = (config.width - used.reduce((a, b) => a + b, 0) - gap * (used.length - 1)) / 2;
  const authors = [];
  widths.forEach((w, c) => {
    names.slice(c * rows, (c + 1) * rows).forEach((name, k) => authors.push({ name, x, y: AUTHORS.y + (k + 0.5) * pitch }));
    x += w + gap;
  });

  const base = config.assets.logos;
  const neuromod = await logo(base, NEUROMOD);
  const institutions = await Promise.all(INSTITUTIONS.map((entry) => logo(base, entry)));
  const bottom = FOOT.logoY + Math.max(...institutions.map((l) => l.h));
  if (config.music_credit && bottom > FOOT.creditY - FOOT.creditSize - 12)
    throw new Error(`the logos of the credits page reach ${bottom} px, over the credit of the music`);
  if (bottom > config.height - 40) throw new Error(`the credits page draws down to ${bottom} px, the frame is ${config.height} px tall`);
  return { config, g, authors, size, neuromod, institutions };
}

export async function draw(state, { tau }) {
  const { config, g, authors, size, neuromod, institutions } = state;
  const W = config.width;
  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, W, config.height);
  g.imageSmoothingQuality = "high";
  const alpha = since(tau, 0, FADE);
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha = alpha;

  g.drawImage(neuromod.img, (W - neuromod.w) / 2, HEAD.logoY, neuromod.w, neuromod.h);
  label(g, URL, W / 2, HEAD.urlY, { size: HEAD.urlSize, weight: 700, align: "center" });

  for (const a of authors) label(g, a.name, a.x, a.y, { size, color: INK, baseline: "middle" });

  label(g, FUNDER, W / 2, FOOT.textY, { size: FOOT.textSize, weight: 600, color: MUTED, align: "center" });
  let x = (W - institutions.reduce((sum, l) => sum + l.w, 0) - FOOT.gap * (institutions.length - 1)) / 2;
  for (const l of institutions) {
    g.drawImage(l.img, x, FOOT.logoY, l.w, l.h);
    x += l.w + FOOT.gap;
  }
  if (config.music_credit) {
    label(g, config.music_credit, W / 2, FOOT.creditY, { size: FOOT.creditSize, color: MUTED, align: "center" });
  }
  g.restore();
}
