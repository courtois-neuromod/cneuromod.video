// Scene "videogames", in the grammar of the scene "movies": an icon, the stimulus, then the
// other measures of the same run.
//
// First: the videogames icon comes large on the left, with its name and the hours of the
//        category, and lights up as the participants are said to play.
// Then:  the first game named comes large beside it. With the next name it moves into its
//        quadrant of a frame of four clips, and the three other games land in theirs, each
//        with its name.
// Last:  one clip moves to the left and the others go, the icon becomes a tag in the corner,
//        which keeps the hours.
//        That clip is a run of a dashboard bundle: the level being played and the game events
//        show on its picture, a controller lights the buttons held, the button presses scroll
//        below as a roll, and the cortical surface of the same run joins them.
//
// The shot with a bundle is the one that stays; the clips are laid out in the order of the
// storyboard and named by the `label` of their shot. Every beat is keyed to the narration (a
// line or an anchor of config), never to a typed time.
import { image, loadRun } from "./bundle.js";
import { drawIcon } from "./icons.js";
import { loadHours } from "./landscape.js";
import { anchor, clipFrame, drawHours, drawTag, label, picture, since } from "./movies.js";
import { BACKGROUND, MUTED, mix, mixRect } from "./theme.js";
import { drawGameOverlay, drawPad, drawRoll, gameTracks, makeSurface, parcelZ } from "./viz.js";

// Laid out above the caption band (see main.js).
export const stage = true;

const BOTTOM = 870;
const CATEGORY = "Videogames";
const ICON = "videogames";

// The icon: large beside the clips, then a tag in the corner (the places of the movies scene).
const HERO = { x: 470, y: 380, size: 220 };
const TAG = { x: 88, y: 60, size: 56 };
// The first clip, alone: its top left corner and height, fitted to its shape.
const BIG = { x: 760, y: 110, h: 620 };
const INTO = 0.7;   // seconds the first clip takes to move into its slot
// The four clips: two rows of two slots; a clip keeps its shape, centred in its slot.
const GRID = { x: 1000, y: 110, w: 390, h: 270, gapX: 50, gapY: 80, columns: 2 };
// The clip that stays: its top left corner and height, twice the size of the game's picture.
const STAY = { x: 110, y: 96, h: 448 };
const PAD = { x: 690, y: 175, w: 290, h: 290 };
// The surface montage is 1.234 : 1.
const BRAIN = { x: 1100, y: 70, w: 600, h: 486 };
const NAMES_Y = 592;
const ROLL = { x: 110, y: 626, w: 1700, h: 238 };

export async function load(config, canvas) {
  if (config.stage_height < BOTTOM) throw new Error(`the videogames page draws down to ${BOTTOM} px, the stage ends at ${config.stage_height}`);
  const ids = Object.keys(config.shots);
  const withBundle = ids.filter((id) => config.shots[id].bundle);
  if (withBundle.length !== 1) throw new Error(`scene ${config.id}: the videogames page needs one shot with a bundle, it has ${withBundle.length}`);
  if (ids.length > GRID.columns * 2) throw new Error(`scene ${config.id}: the videogames page has ${GRID.columns * 2} slots, the scene has ${ids.length} shots`);
  const mainId = withBundle[0];
  const shot = config.shots[mainId];
  const [run, hours] = await Promise.all([loadRun(shot.bundle, shot), loadHours(config.tables, CATEGORY)]);
  const game = gameTracks(run.trackList);
  if (!game.buttons.length) throw new Error(`scene ${config.id}: the run of shot ${mainId} has no button track`);

  const lines = config.lines;
  if (lines.length < 4) throw new Error(`scene ${config.id}: the videogames page is timed on four lines`);
  const beats = {
    play: anchor(config, "play"),
    first: anchor(config, "Shinobi"),
    others: anchor(config, "Mario"),
    stay: lines[2].start_s,
    buttons: anchor(config, "button"),
    brain: lines[3].start_s,
  };

  // The first clip comes large with the first game named, and moves into its slot with the
  // second name; the others land one after the other once it is there. A name comes when
  // its clip is in its slot.
  const tiles = ids.map((id, k) => {
    const s = config.shots[id];
    if (!s.label) throw new Error(`shot ${id} has no label`);
    const [w, h] = s.display;
    const fit = Math.min(GRID.w / w, GRID.h / h);
    const x = GRID.x + (k % GRID.columns) * (GRID.w + GRID.gapX);
    const y = GRID.y + Math.floor(k / GRID.columns) * (GRID.h + GRID.gapY);
    const t = k === 0 ? beats.first : beats.others + 0.5 + (k - 1) * 0.25;
    return {
      id, shot: s, t,
      named: k === 0 ? beats.others + INTO - 0.2 : t,
      slot: { x: x + (GRID.w - w * fit) / 2, y: y + (GRID.h - h * fit) / 2, w: w * fit, h: h * fit },
      name: { x: x + GRID.w / 2, y: y + GRID.h + 40 },
    };
  });
  const first = config.shots[ids[0]];
  const big = { x: BIG.x, y: BIG.y, w: (BIG.h * first.display[0]) / first.display[1], h: BIG.h };
  if (big.x + big.w > config.width - 60 || big.y + big.h > BOTTOM) throw new Error(`the clip of shot ${ids[0]} is too large for its first place`);
  if (ids[0] === mainId) throw new Error(`scene ${config.id}: the first shot is shown large, the shot with a bundle must come after it`);
  if (beats.others + INTO > beats.stay) throw new Error(`scene ${config.id}: no time for the first clip to reach its slot before line 3`);
  const [w, h] = shot.display;
  const stay = { x: STAY.x, y: STAY.y, w: (STAY.h * w) / h, h: STAY.h };
  if (stay.x + stay.w > PAD.x - 40) throw new Error(`the clip of shot ${mainId} is too wide for its place`);

  return {
    config, run, game, hours, beats, tiles, stay, big, mainId,
    g: canvas.getContext("2d"),
    surface: makeSurface(run.surfBg, run.surfLabels),
  };
}

export async function draw(state, { i, tau }) {
  const { config, g, run, game, hours, surface, beats: b, tiles, stay, big, mainId } = state;
  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, config.width, config.height);
  g.imageSmoothingQuality = "high";

  const come = since(tau, 0, 0.5);              // the icon comes
  const lit = since(tau, b.play, 0.3) * (1 - since(tau, b.play + 0.9, 0.6));
  const move = since(tau, b.stay, 0.8);         // one clip moves left, the icon becomes a tag
  const gone = since(tau, b.stay, 0.4);         // the other clips go
  const into = since(tau, b.others, INTO);      // the first clip moves into its slot
  const buttons = since(tau, b.buttons, 0.6);
  const brain = since(tau, b.brain, 0.6);

  const at = (k) => mix(HERO[k], TAG[k], move);
  drawIcon(g, ICON, at("x"), at("y"), at("size"), { alpha: come, flash: lit });
  // Its large name goes before the clip moves over it.
  label(g, CATEGORY, HERO.x, HERO.y + HERO.size / 2 + 76, { size: 60, weight: 700, align: "center", alpha: since(tau, 0.3, 0.4) * (1 - gone) });
  drawHours(g, hours, HERO.x, HERO.y + HERO.size / 2 + 146, { alpha: since(tau, 0.5, 0.4) * (1 - gone) });
  drawTag(g, CATEGORY, hours, TAG.x + TAG.size / 2 + 18, TAG.y, { alpha: move });

  for (const tile of tiles) {
    const main = tile.id === mainId;
    const alpha = since(tau, tile.t, 0.4) * (main ? 1 : 1 - gone);
    const frame = alpha > 0 && clipFrame(config, tile.shot, i);
    if (!frame) continue;
    // A clip lands a little small, then settles.
    const k = mix(0.9, 1, since(tau, tile.t, 0.4));
    const s = main ? mixRect(tile.slot, stay, move) : tile === tiles[0] ? mixRect(big, tile.slot, into) : tile.slot;
    const rect = { x: s.x + s.w * (1 - k) / 2, y: s.y + s.h * (1 - k) / 2, w: s.w * k, h: s.h * k };
    g.save();
    g.globalAlpha = alpha;
    picture(g, await image(frame), rect, 10);
    g.restore();
    label(g, tile.shot.label, tile.name.x, tile.name.y, { size: 28, weight: 600, align: "center", alpha: since(tau, tile.named, 0.4) * (1 - gone) });
    if (!main || move <= 0) continue;

    // The other measures of the run, at the time of the frame on the bundle clock: the game
    // events on the picture, the buttons held, and the cortical surface.
    const shot = tile.shot;
    const t = shot.start_s + Math.min(i - Math.round(shot.offset_s * config.fps), shot.n_frames - 1) / config.fps;
    g.save();
    g.globalAlpha = move;
    drawGameOverlay(g, rect, game, t);
    g.restore();
    label(g, shot.label, stay.x + stay.w / 2, NAMES_Y, { size: 26, color: MUTED, align: "center", alpha: since(tau, b.stay + 0.6, 0.4) });

    if (buttons > 0) {
      g.save();
      g.globalAlpha = buttons;
      drawPad(g, PAD, game, t);
      g.translate(0, (1 - buttons) * 40);
      drawRoll(g, ROLL, game, t);
      g.restore();
      label(g, "Controller (schematic)", PAD.x + PAD.w / 2, NAMES_Y, { size: 26, color: MUTED, align: "center", alpha: buttons });
    }
    if (brain > 0) {
      surface.paint(parcelZ(run.brain, t));
      g.save();
      g.globalAlpha = brain;
      g.drawImage(surface.canvas, BRAIN.x, BRAIN.y, BRAIN.w, BRAIN.h);
      g.restore();
      label(g, "Brain activity", BRAIN.x + BRAIN.w / 2, NAMES_Y, { size: 26, color: MUTED, align: "center", alpha: brain });
    }
  }
}
