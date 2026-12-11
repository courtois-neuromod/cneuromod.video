// Scene "hook": what the dataset is, in one line of four statements.
//
// Six viewers come in one after the other, one per participant, three on each side of the
// frame: the first with the first statement of the line, the last with its last statement, the
// others at even steps between the two, a row at a time from the top, left then right. A viewer is a clip of Friends that holds on one of its six main characters, with
// beside it the cortical surface of the participant watching that clip, coloured by the
// activity of that run. The statements of the line come between the two columns, one under the
// other, each as its first word is said: 6 people, 1 MRI scanner, 1–2 scans / week, 5+ years.
//
// A column is a `group` of shots (`left`, `right`), laid out from the top in the order of the
// storyboard. Every shot has its bundle: the run of the participant shown beside it. Every
// beat is keyed to the narration (a word of the line of config), never to a typed time.
import { image, loadRun } from "./bundle.js";
import { clipFrame, label, picture, since } from "./movies.js";
import { ACCENT, BACKGROUND, MUTED, font } from "./theme.js";
import { makeSurface, parcelZ } from "./viz.js";

// Laid out above the caption band (see main.js).
export const stage = true;

const BOTTOM = 870;
const CENTRE = { x: 960, y: 425 };

// The viewers: {group of the shots, left edge, side it comes from and where its clip is}. A
// row holds a clip at its own size and the surface montage (1.234 : 1) at the same height; the
// name of the participant is written under the brain.
const COLUMNS = [
  { group: "left", x: 60, side: -1 },
  { group: "right", x: 1860, side: 1 },
];
const ROW = { top: 40, pitch: 270, gap: 14, aspect: 1.234, labelY: 26, labelSize: 20, rows: 3 };
const ARRIVE = { length: 0.5, slide: 60 };

// The statements of the line: {number, what it counts, the word of the line it comes with}. A
// number appears at its value. The second and third come with the second word of their
// sentence: the voice timing starts a word that follows a pause too early.
const FACTS = [
  { n: "6", text: "people", word: "Six" },
  { n: "1", text: "MRI scanner", word: "MRI" },
  { n: "1–2", text: "scans / week", word: "or" },
  { n: "5+", text: "years", word: "For" },
];
const FACT = { size: 58, pitch: 104, w: 540 };

// Start of the first word `text` of line `n` (from 0).
export function wordStart(config, n, text) {
  const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  const found = config.lines[n].words.find((w) => norm(w.text) === norm(text));
  if (!found) throw new Error(`scene ${config.id}: no word "${text}" in line ${n + 1}`);
  return found.start_s;
}

export async function load(config, canvas) {
  if (config.stage_height < BOTTOM) throw new Error(`the hook page draws down to ${BOTTOM} px, the stage ends at ${config.stage_height}`);
  const g = canvas.getContext("2d");

  // The viewers, column by column.
  const placed = [];
  for (const column of COLUMNS) {
    const ids = Object.keys(config.shots).filter((id) => config.shots[id].group === column.group);
    if (ids.length !== ROW.rows) throw new Error(`the hook page needs ${ROW.rows} shots of group "${column.group}", it has ${ids.length}`);
    ids.forEach((id, row) => {
      const shot = config.shots[id];
      if (!shot.bundle) throw new Error(`scene ${config.id}: the shot ${id} has no bundle, the hook shows the brain of the person watching it`);
      const [w, h] = shot.display;
      const brainW = h * ROW.aspect;
      const y = ROW.top + row * ROW.pitch;
      // The clip on the outer side, the brain on the inner one.
      const clip = { x: column.side < 0 ? column.x : column.x - w, y, w, h };
      const brain = { x: column.side < 0 ? column.x + w + ROW.gap : column.x - w - ROW.gap - brainW, y, w: brainW, h };
      if (y + h + ROW.labelY + 8 > BOTTOM) throw new Error(`the viewer of ${id} ends below the stage of the hook`);
      placed.push({ id, shot, clip, brain, side: column.side, row });
    });
  }
  // They come in a row at a time, left then right, at even steps from the first statement of
  // the line to its last one.
  const first = wordStart(config, 0, FACTS[0].word);
  const last = wordStart(config, 0, FACTS[FACTS.length - 1].word);
  [...placed].sort((a, b) => a.row - b.row || a.side - b.side).forEach((v, k, all) => {
    v.t = first + ((last - first) * k) / (all.length - 1);
  });
  const subjects = placed.map((v) => v.shot.subject);
  if (new Set(subjects).size !== subjects.length) throw new Error(`scene ${config.id}: the viewers of the hook are of different people, it has ${subjects.join(", ")}`);
  const runs = await Promise.all(placed.map((v) => loadRun(v.shot.bundle, v.shot)));
  const viewers = placed.map((v, k) => ({ ...v, run: runs[k], surface: makeSurface(runs[k].surfBg, runs[k].surfLabels) }));

  // The room between the two columns.
  const inner = [Math.max(...viewers.filter((v) => v.side < 0).map((v) => v.brain.x + v.brain.w)), Math.min(...viewers.filter((v) => v.side > 0).map((v) => v.brain.x))];
  const room = (w, what) => {
    if (CENTRE.x - w / 2 < inner[0] + 30 || CENTRE.x + w / 2 > inner[1] - 30) throw new Error(`${what} of the hook overlap the viewers`);
  };
  room(FACT.w, "the statements");

  // The statements, each centred as a whole: the number, a space, what it counts.
  g.font = font(FACT.size, 700);
  const space = g.measureText(" ").width;
  const facts = FACTS.map((fact, k) => {
    const nW = g.measureText(fact.n).width;
    const w = nW + space + g.measureText(fact.text).width;
    if (w > FACT.w) throw new Error(`text does not fit: "${fact.n} ${fact.text}" is ${Math.round(w)} px wide, ${FACT.w} px allowed`);
    return { ...fact, x: CENTRE.x - w / 2, textX: CENTRE.x - w / 2 + nW + space, y: CENTRE.y + (k - (FACTS.length - 1) / 2) * FACT.pitch, t: wordStart(config, 0, fact.word) };
  });

  return { config, g, viewers, facts };
}

export async function draw(state, { i, tau }) {
  const { config, g, viewers, facts } = state;
  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, config.width, config.height);
  g.imageSmoothingQuality = "high";

  // The viewers: the clip and, on the clock of that clip, the brain of the person watching it.
  for (const v of viewers) {
    const come = since(tau, v.t, ARRIVE.length);
    if (come <= 0) continue;
    const dx = v.side * ARRIVE.slide * (1 - come);
    const frame = clipFrame(config, v.shot, i);
    if (frame) {
      g.save();
      g.globalAlpha = come;
      picture(g, await image(frame), { ...v.clip, x: v.clip.x + dx }, 8);
      g.restore();
    }
    const k = Math.max(0, Math.min(i - Math.round(v.shot.offset_s * config.fps), v.shot.n_frames - 1));
    v.surface.paint(parcelZ(v.run.brain, v.shot.start_s + k / config.fps));
    g.save();
    g.globalAlpha = come;
    g.drawImage(v.surface.canvas, v.brain.x + dx, v.brain.y, v.brain.w, v.brain.h);
    g.restore();
    label(g, v.shot.subject, v.brain.x + v.brain.w / 2 + dx, v.brain.y + v.brain.h + ROW.labelY, { size: ROW.labelSize, color: MUTED, align: "center", alpha: come });
  }

  // The statements.
  for (const fact of facts) {
    const alpha = since(tau, fact.t, 0.4);
    if (alpha <= 0) continue;
    const y = fact.y + 16 * (1 - alpha);
    label(g, fact.n, fact.x, y, { size: FACT.size, weight: 700, color: ACCENT, baseline: "middle", alpha });
    label(g, fact.text, fact.textX, y, { size: FACT.size, weight: 700, baseline: "middle", alpha });
  }
}
