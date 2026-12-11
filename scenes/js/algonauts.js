// Scene "algonauts": two cards, one per edition of the Algonauts challenge, each filled with
// what that edition is run on.
//
// First: the card of the first edition comes with the movies icon and, while the first line
//        says what the challenge is, the logo of the Algonauts Project over those words in
//        short. The logo comes from the asset `art` (written by `fetch-title-art`).
// Then:  with the second line the logo and the words go and its clips land one at a time, set by set,
//        until its year is said. The year appears as it is said.
// Last:  with the last line that card dims, an arrow grows from it and the card of the next
//        edition comes with the videogames icon and the address of the challenge. Its year
//        appears as it is said, and one character per game hops in from the right edge of the
//        frame to its place, one after the other.
//
// The first card is a `group` of shots: the shots of group `CARDS[0].group`, in the order of
// the storyboard; those that share a `label` are one set, shown under that name. The second
// card has one place per sprite of the scene (`config.sprites`), each under its `label`.
// Every beat is keyed to the narration (a line or an anchor of config), never to a typed time.
import { image } from "./bundle.js";
import { drawIcon } from "./icons.js";
import { anchor, clipFrame, label, picture, since } from "./movies.js";
import { ACCENT, BACKGROUND, FAINT, INK, MUTED, font, mix } from "./theme.js";

// Laid out above the caption band (see main.js).
export const stage = true;

const BOTTOM = 870;
const NAME = "Algonauts";

// The cards: {group of the shots, year (an anchor of the narration), icon, name of the
// category, left edge}, and for a card that is not one set per row: the sets per row and the
// height its clips are held to. A card with a `url` shows it at its foot. Between the cards,
// the arrow.
const URL = { size: 30, h: 56 };
const CARD = { y: 60, w: 780, h: 760, pad: 39, radius: 28 };
const CARDS = [
  { group: "2025", icon: "movies", category: "Movies", x: 110 },
  { group: "2027", icon: "videogames", category: "Videogames", x: 1030, columns: 2, clipH: 216, url: "algonautsproject.com/2027" },
];
// What the challenge is, in the first card while the first line says it: the logo of the
// challenge, and under it the words. The two are centred as a whole under the header.
const WHAT = { text: "Brain encoding challenge", size: 44 };
const LOGO = { file: "logo_algonauts.png", h: 400, gap: 44 };
// A character comes from off the right edge to its place in HOP.s seconds, in hops of these
// heights; HOP.gap is left between the last landing and the end of the last line.
const HOP = { s: 1.2, heights: [150, 95, 45], gap: 0.1 };
const ARROW = { x0: 915, x1: 1005, y: CARD.y + CARD.h / 2, head: 18 };
// Inside a card: the header (icon, name and year, category), then the sets of clips.
const HEAD = { icon: 84, title: 52, category: 28, h: 150 };
const SETS = { gap: 15, label: 30, labelSize: 24, between: 16 };
const DIM = 0.45;   // what is left of the first card when the second one comes

// The sets of a card: its items (`{id: {label, display}}`, shots or places) by `label`, each
// set under its name, its items fitted to equal slots (never enlarged, and no taller than the
// `clipH` of the card). The sets fill rows of `columns` sets (default: one a row). Returns
// {sets: [{name, x, y}], slots: {id: rect}}, centred in the height left under the header and
// above the address.
function layout(card, shots) {
  const ids = Object.keys(shots);
  if (!ids.length) throw new Error(`the algonauts page has nothing to show in card "${card.group}"`);
  for (const id of ids) if (!shots[id].label) throw new Error(`${id} has no label`);
  const names = [...new Set(ids.map((id) => shots[id].label))];
  const inner = { x: card.x + CARD.pad, w: CARD.w - 2 * CARD.pad };
  const top = CARD.y + HEAD.h;
  const room = CARD.y + CARD.h - CARD.pad - top - (card.url ? URL.h : 0);
  const columns = card.columns || 1;
  const setW = (inner.w - SETS.gap * (columns - 1)) / columns;

  const slots = {};
  const sets = [];
  let y = 0;
  let bottom = 0;
  names.forEach((name, n) => {
    if (n && n % columns === 0) y = bottom + SETS.between;
    const x = inner.x + (n % columns) * (setW + SETS.gap);
    const members = ids.filter((id) => shots[id].label === name);
    const slotW = (setW - SETS.gap * (members.length - 1)) / members.length;
    const sizes = members.map((id) => {
      const [w, h] = shots[id].display;
      const fit = Math.min(1, slotW / w, (card.clipH || h) / h);
      return { id, w: w * fit, h: h * fit };
    });
    const h = Math.max(...sizes.map((e) => e.h));
    sets.push({ name, x, y });
    sizes.forEach((e, k) => {
      // A clip alone in its set stands under the name; several share the width.
      slots[e.id] = { x: x + k * (slotW + SETS.gap) + (members.length > 1 ? (slotW - e.w) / 2 : 0), y: y + SETS.label + (h - e.h) / 2, w: e.w, h: e.h };
    });
    bottom = Math.max(bottom, y + SETS.label + h);
  });
  if (bottom > room) throw new Error(`the clips of card ${card.group} are ${Math.round(bottom)} px tall, the card has ${Math.round(room)}`);
  const shift = top + (room - bottom) / 2;
  for (const set of sets) set.y += shift;
  for (const slot of Object.values(slots)) slot.y += shift;
  return { ids, sets, slots, inner };
}

// A sprite fitted in `place` (centred, standing on its bottom edge), without the transparent
// margin of its picture: a canvas of the size it is drawn at, and where it stands. Pixel art
// is enlarged without smoothing.
async function fitSprite(url, place) {
  const img = await image(url);
  const whole = new OffscreenCanvas(img.naturalWidth, img.naturalHeight);
  const wg = whole.getContext("2d");
  wg.drawImage(img, 0, 0);
  const { data, width, height } = wg.getImageData(0, 0, whole.width, whole.height);
  let x0 = width, y0 = height, x1 = -1, y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[4 * (y * width + x) + 3] < 16) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  if (x1 < 0) throw new Error(`${url}: the picture is empty`);
  const w = x1 - x0 + 1;
  const h = y1 - y0 + 1;
  const k = Math.min(place.w / w, place.h / h);
  const canvas = new OffscreenCanvas(Math.round(w * k), Math.round(h * k));
  const g = canvas.getContext("2d");
  g.imageSmoothingEnabled = k < 1;
  g.imageSmoothingQuality = "high";
  g.drawImage(whole, x0, y0, w, h, 0, 0, canvas.width, canvas.height);
  return { canvas, x: place.x + (place.w - canvas.width) / 2, y: place.y + place.h - canvas.height };
}

export async function load(config, canvas) {
  if (config.stage_height < BOTTOM) throw new Error(`the algonauts page draws down to ${BOTTOM} px, the stage ends at ${config.stage_height}`);
  const lines = config.lines;
  if (lines.length < 3) throw new Error(`scene ${config.id}: the algonauts page is timed on three lines`);
  // The first line says what the challenge is, the one before last fills the first card, the
  // last line brings the second card.
  const first = lines[lines.length - 2];
  const second = lines[lines.length - 1];
  const g = canvas.getContext("2d");

  // Each card shows its year as it is said. The clips of the first land one at a time from
  // the start of its line to its year; the characters of the second set off one at a time
  // from its year, the last one in time to land before the end of the line.
  const spans = [
    [first.start_s + 0.2, anchor(config, CARDS[0].group)],
    [anchor(config, CARDS[1].group), second.end_s - HOP.gap - HOP.s],
  ];
  // What fills each card: the shots of its group, or a place per sprite.
  const place = CARDS[1].clipH;
  const items = [
    Object.fromEntries(Object.entries(config.shots).filter(([, s]) => String(s.group) === CARDS[0].group)),
    Object.fromEntries(Object.entries(config.sprites).map(([id, s]) => [id, { label: s.label, display: [place, place] }])),
  ];
  const cards = await Promise.all(CARDS.map(async (card, k) => {
    const { ids, sets, slots, inner } = layout(card, items[k]);
    const [t0, t1] = spans[k];
    if (t1 <= t0) throw new Error(`scene ${config.id}: no time to fill card ${card.group}`);
    const tiles = await Promise.all(ids.map(async (id, n) => ({
      id, shot: items[k][id], slot: slots[id],
      sprite: k === 1 ? await fitSprite(config.sprites[id].url, slots[id]) : null,
      t: mix(t0, t1, ids.length > 1 ? n / (ids.length - 1) : 0),
    })));
    for (const set of sets) set.t = Math.min(...tiles.filter((t) => t.shot.label === set.name).map((t) => t.t));
    // The header must fit beside the icon.
    g.font = font(HEAD.title, 700);
    const nameW = g.measureText(`${NAME} `).width;
    const titleW = nameW + g.measureText(card.group).width;
    const textX = inner.x + HEAD.icon + 24;
    if (card.url) {
      g.font = font(URL.size, 600);
      if (g.measureText(card.url).width > inner.w) throw new Error(`text does not fit: "${card.url}" at the foot of a card`);
    }
    if (textX + titleW > inner.x + inner.w) throw new Error(`text does not fit: "${NAME} ${card.group}" in the header of a card`);
    return { ...card, sets, tiles, inner, textX, yearX: textX + nameW, come: k === 0 ? 0 : second.start_s, year: anchor(config, card.group) };
  }));
  g.font = font(WHAT.size, 600);
  if (g.measureText(WHAT.text).width > cards[0].inner.w) throw new Error(`text does not fit: "${WHAT.text}" in a card`);
  if (!config.assets.art) throw new Error("the algonauts page needs the asset `art`");
  const img = await image(`${config.assets.art}${LOGO.file}`);
  const logo = { img, w: (img.naturalWidth * LOGO.h) / img.naturalHeight, h: LOGO.h };
  const room = CARD.h - HEAD.h - CARD.pad;
  const tall = logo.h + LOGO.gap + WHAT.size;
  if (logo.w > cards[0].inner.w || tall > room) throw new Error(`the logo of the challenge does not fit in a card`);
  logo.x = CARDS[0].x + (CARD.w - logo.w) / 2;
  logo.y = CARD.y + HEAD.h + (room - tall) / 2;

  return { config, g, cards, logo, clips: first.start_s, next: second.start_s };
}

export async function draw(state, { i, tau }) {
  const { config, g, cards, logo, clips, next } = state;
  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, config.width, config.height);
  g.imageSmoothingQuality = "high";

  const moved = since(tau, next, 0.6);

  for (const [k, card] of cards.entries()) {
    const come = since(tau, card.come, 0.5);
    if (come <= 0) continue;
    g.save();
    g.globalAlpha = come * (k === 0 ? mix(1, DIM, moved) : 1);
    g.translate(0, 24 * (1 - come));

    // The card.
    g.beginPath();
    g.roundRect(card.x, CARD.y, CARD.w, CARD.h, CARD.radius);
    g.save();
    g.globalAlpha *= 0.3;
    g.fillStyle = FAINT;
    g.fill();
    g.restore();
    g.strokeStyle = FAINT;
    g.lineWidth = 2;
    g.stroke();

    // Its header: the icon, the name of the challenge with its year, the category of stimuli.
    const top = CARD.y + CARD.pad;
    drawIcon(g, card.icon, card.inner.x + HEAD.icon / 2, top + HEAD.icon / 2, HEAD.icon);
    label(g, NAME, card.textX, top + 44, { size: HEAD.title, weight: 700 });
    label(g, card.group, card.yearX, top + 44, { size: HEAD.title, weight: 700, color: ACCENT, alpha: since(tau, card.year, 0.3) });
    label(g, card.category, card.textX, top + 82, { size: HEAD.category, color: MUTED });

    if (card.url) label(g, card.url, card.inner.x, CARD.y + CARD.h - CARD.pad - 6, { size: URL.size, weight: 600 });
    // The logo of the challenge, there with the card, and what the challenge is, until the
    // clips come.
    if (k === 0) {
      const gone = 1 - since(tau, clips - 0.3, 0.4);
      if (gone > 0) {
        g.save();
        g.globalAlpha *= gone;
        g.drawImage(logo.img, logo.x, logo.y, logo.w, logo.h);
        g.restore();
      }
      label(g, WHAT.text, card.x + CARD.w / 2, logo.y + logo.h + LOGO.gap + WHAT.size / 2, {
        size: WHAT.size, weight: 600, align: "center", baseline: "middle",
        alpha: since(tau, 0.4, 0.5) * gone,
      });
    }

    // Its clips, set by set: the name of a set comes with its first clip.
    for (const set of card.sets) {
      label(g, set.name, set.x, set.y + SETS.labelSize - 3, { size: SETS.labelSize, weight: 600, color: MUTED, alpha: since(tau, set.t, 0.4) });
    }
    for (const tile of card.tiles) {
      if (tile.sprite) continue;
      const alpha = since(tau, tile.t, 0.35);
      const frame = alpha > 0 && clipFrame(config, tile.shot, i);
      if (!frame) continue;
      // A clip lands a little small, then settles.
      const s = tile.slot;
      const z = mix(0.88, 1, alpha);
      g.save();
      g.globalAlpha *= alpha;
      picture(g, await image(frame), { x: s.x + s.w * (1 - z) / 2, y: s.y + s.h * (1 - z) / 2, w: s.w * z, h: s.h * z }, 8);
      g.restore();
    }
    g.restore();
  }

  // The characters of the second card, over everything: each crosses from off the right edge
  // of the frame to its place at a steady pace, in hops that get lower.
  for (const { sprite, t } of cards[1].tiles) {
    const p = (tau - t) / HOP.s;
    if (p <= 0) continue;
    const q = Math.min(1, p);
    const n = Math.min(HOP.heights.length - 1, Math.floor(q * HOP.heights.length));
    const up = HOP.heights[n] * Math.abs(Math.sin(Math.PI * q * HOP.heights.length));
    g.drawImage(sprite.canvas, Math.round(mix(config.width + 20, sprite.x, q)), Math.round(sprite.y - up));
  }

  // The arrow from one edition to the next grows with the last line.
  if (moved > 0) {
    const x = mix(ARROW.x0, ARROW.x1, moved);
    g.save();
    g.globalAlpha = moved;
    g.strokeStyle = INK;
    g.lineWidth = 5;
    g.lineCap = "round";
    g.lineJoin = "round";
    g.beginPath();
    g.moveTo(ARROW.x0, ARROW.y);
    g.lineTo(x, ARROW.y);
    g.moveTo(x - ARROW.head, ARROW.y - ARROW.head);
    g.lineTo(x, ARROW.y);
    g.lineTo(x - ARROW.head, ARROW.y + ARROW.head);
    g.stroke();
    g.restore();
  }
}
