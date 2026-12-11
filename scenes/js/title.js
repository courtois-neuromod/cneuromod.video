// Scene "title": the title card. The NeuroMod mark in relief on the right, as a backdrop, and
// on the left the NeuroMod logo, the title of the paper and the address of its preprint.
//
// Nothing is typed in but the layout: the title and the DOI are read from the asset `paper`
// (`{title, doi}`, written by `fetch-authors` from the paper), the two pictures from the asset
// `art` (written by `fetch-title-art`). The title is cut at its colon: what comes before is the
// headline, what comes after is set under it, smaller.
//
// The backdrop and the logo come with the first word of the line, then the headline, the rest
// of the title and the address, each with a word of the line, never at a typed time.
import { image } from "./bundle.js";
import { wordStart } from "./hook.js";
import { label, since } from "./movies.js";
import { BACKGROUND, INK, MUTED, drawParagraph, font } from "./theme.js";

// Laid out above the caption band (see main.js).
export const stage = true;

const BOTTOM = 880;
// The backdrop: the picture enlarged `scale` times with the centre of its mark, at `mark` of
// its width and height, put at {x, y}. It is shown through a round window, full inside `clear`
// pixels of that centre and gone at `gone`, and fades out over the last `foot` pixels of the
// stage, so that no edge of the picture shows.
const BACKDROP = { file: "background.png", scale: 1.5, mark: [0.66, 0.51], x: 1400, y: 440, clear: 380, gone: 820, foot: 140 };
// The column of text: the logo, the headline at the largest of `size` that fits, the rest of
// the title in the box under it, the address.
const COLUMN = { x: 140, w: 800 };
const LOGO = { file: "logo_neuromod_white.svg", y: 170, h: 120 };
const HEAD = { y: 430, size: [56, 72] };
const REST = { y: 468, h: 160, size: 36 };
const ADDRESS = { y: 700, size: 26 };
// The word of the line each part comes with.
const WORDS = { logo: "This", head: "Courtois", rest: "NeuroMod", address: "dataset" };

export async function load(config, canvas) {
  if (config.stage_height < BOTTOM) throw new Error(`the title page draws down to ${BOTTOM} px, the stage ends at ${config.stage_height}`);
  if (!config.assets.paper || !config.assets.art) throw new Error("the title page needs the assets `paper` and `art`");
  const g = canvas.getContext("2d");
  const r = await fetch(config.assets.paper);
  if (!r.ok) throw new Error(`${config.assets.paper}: HTTP ${r.status}`);
  const paper = await r.json();
  if (!paper.title || !paper.doi) throw new Error(`${config.assets.paper} has no title or no doi: run fetch-authors`);
  const cut = paper.title.indexOf(": ");
  const head = cut < 0 ? paper.title : paper.title.slice(0, cut);
  const rest = cut < 0 ? "" : paper.title.slice(cut + 2);

  // The largest size at which the headline fits the column.
  const [smallest, largest] = HEAD.size;
  g.font = font(largest, 700);
  const size = Math.floor(Math.min(largest, (largest * COLUMN.w) / g.measureText(head).width));
  if (size < smallest) throw new Error(`text does not fit: "${head}" at ${size} px, ${smallest} px is the smallest allowed`);

  const logoImg = await image(`${config.assets.art}${LOGO.file}`);
  const logo = { img: logoImg, w: (logoImg.naturalWidth * LOGO.h) / logoImg.naturalHeight, h: LOGO.h };
  if (logo.w > COLUMN.w) throw new Error(`the logo of the title page is ${Math.round(logo.w)} px wide, ${COLUMN.w} px allowed`);

  // The backdrop, drawn once through its window.
  const picture = await image(`${config.assets.art}${BACKDROP.file}`);
  const backdrop = document.createElement("canvas");
  backdrop.width = config.width;
  backdrop.height = BOTTOM;
  const b = backdrop.getContext("2d");
  b.imageSmoothingQuality = "high";
  const w = picture.naturalWidth * BACKDROP.scale;
  const h = picture.naturalHeight * BACKDROP.scale;
  b.drawImage(picture, BACKDROP.x - w * BACKDROP.mark[0], BACKDROP.y - h * BACKDROP.mark[1], w, h);
  b.globalCompositeOperation = "destination-in";
  const round = b.createRadialGradient(BACKDROP.x, BACKDROP.y, BACKDROP.clear, BACKDROP.x, BACKDROP.y, BACKDROP.gone);
  const foot = b.createLinearGradient(0, BOTTOM - BACKDROP.foot, 0, BOTTOM);
  for (const fade of [round, foot]) {
    // An eased fall, so that the window has no visible rim.
    for (let k = 0; k <= 8; k++) fade.addColorStop(k / 8, `rgba(0, 0, 0, ${1 - (k / 8) ** 2 * (3 - (2 * k) / 8)})`);
    b.fillStyle = fade;
    b.fillRect(0, 0, backdrop.width, backdrop.height);
  }

  const t = Object.fromEntries(Object.entries(WORDS).map(([part, word]) => [part, wordStart(config, 0, word)]));
  return { config, g, backdrop, logo, head, rest, size, address: `Preprint on bioRxiv · doi.org/${paper.doi}`, t };
}

export async function draw(state, { tau }) {
  const { config, g, backdrop, logo, head, rest, size, address, t } = state;
  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, config.width, config.height);
  g.imageSmoothingQuality = "high";

  const open = since(tau, t.logo, 0.5);
  if (open > 0) {
    g.save();
    g.globalAlpha = open;
    g.drawImage(backdrop, 0, 0);
    g.drawImage(logo.img, COLUMN.x, LOGO.y, logo.w, logo.h);
    g.restore();
  }

  const headIn = since(tau, t.head, 0.4);
  label(g, head, COLUMN.x, HEAD.y + 14 * (1 - headIn), { size, weight: 700, alpha: headIn });

  const restIn = since(tau, t.rest, 0.4);
  if (rest && restIn > 0) {
    g.save();
    g.globalAlpha = restIn;
    drawParagraph(g, rest, { x: COLUMN.x, y: REST.y, w: COLUMN.w, h: REST.h }, { size: REST.size, color: INK });
    g.restore();
  }

  label(g, address, COLUMN.x, ADDRESS.y, { size: ADDRESS.size, color: MUTED, alpha: since(tau, t.address, 0.4) });
}
