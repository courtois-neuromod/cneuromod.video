// Scenes "encoding" and "omni": one diagram in two states, after two slides of the lab's roadmap.
// The stimulus, the brain and the streams of the diagram are recordings: the one shot of the
// scene, with its run of a dashboard bundle. What has no data is drawn, and its name says so
// with "(schematic)": the network, what it predicts, and the gaze.
//
// encoding: third scene of the video, with a clip of Friends. The brain of the person watching
//           it and the activity measured are there from the start; then an artificial network,
//           which predicts that activity; then the stimulus, which feeds both. Last, what the
//           voice calls a special kind of data: one
//           person, many hours, many kinds of experience (the icons of the landscape scene,
//           which comes next).
// omni:     after the scenes that show the data, with a run of Super Mario Bros. The same
//           diagram, with the streams recorded from the same person one under the other: brain
//           activity, gaze, body, actions. The actions loop back to the stimulus, and one
//           model predicts every stream.
//
// The rows of recordings share one clock: the present is at their right end and a second is as
// wide in each. Every beat is keyed to a word of the narration (config.anchors), never to a
// typed time.
import { image, loadRun } from "./bundle.js";
import { drawIcon } from "./icons.js";
import { CATEGORIES } from "./landscape.js";
import { anchor, clipFrame, label, picture, since } from "./movies.js";
import { ACCENT, BACKGROUND, FAINT, INK, MUTED, ease, font, mix } from "./theme.js";
import {
  activeParcels, drawGameOverlay, drawParcelTraces, drawRoll, drawStreams, drawSubtitle, gameTracks,
  makeSurface, parcelZ, streamRanges,
} from "./viz.js";

// Laid out above the caption band (see main.js).
export const stage = true;

const BOTTOM = 870;
const BLUE = "#6aa9ff";
const RED = "#e5736a";
const GREEN = "#7fd18b";
const VIOLET = "#b79cf2";

// The stimulus: the clip at its own size, centred in this column.
const CLIP = { x: 70, w: 480, cy: 440 };
const NET = { x: 720, y: 110, w: 460, h: 230 };
// The surface montage is 1.234 : 1.
const BRAIN = { x: 720, y: 420, w: 460, h: 373 };
const ROWS = { x: 1330, w: 480 };
const PRED_Y = NET.y + NET.h / 2;
const BRAIN_Y = BRAIN.y + BRAIN.h / 2;
// encoding: what the network predicts, level with it, and what is measured, level with the brain.
const PREDICTED = { y: PRED_Y - 60, h: 120 };
const MEASURED = { y: BRAIN_Y - 75, h: 150 };
// omni: the streams, from the top: [top, height].
const STREAMS = [[270, 110], [394, 84], [492, 122], [628, 218]];
// Inside a row: the name on top, the traces below. The traces of a row with names of its own
// (the streams of the body, the keys of the buttons) start NAMES px further right.
const ROW = { pad: 16, head: 42, foot: 10, names: 150 };
// Seconds of the past a row with names shows; a row without shows more, at the same scale.
const WINDOW_S = 8;
const PARCELS = 3;
// omni: how long after the last word said the model is renamed, so that it follows the loop.
const AFTER_LOOP = 0.6;
// The streams of the body that the narration names: the pulse and the breathing.
const BODY = ["PPG", "RSP"];
const TYPE = 26;   // the smallest type of the page

// A bump that rises and falls after t0: 0 -> 1 -> 0 over `length`.
const pulse = (tau, t0, length = 0.9) => {
  const x = (tau - t0) / length;
  return x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x) ** 2;
};

// A line of text, centred unless said otherwise; with `maxW`, an error when it is wider.
function text(g, string, x, y, { size = 28, weight = 600, color = INK, align = "center", alpha = 1, maxW = 0 } = {}) {
  if (maxW) {
    g.save();
    g.font = font(size, weight);
    const w = g.measureText(string).width;
    g.restore();
    if (w > maxW) throw new Error(`text does not fit: "${string}" is ${Math.round(w)} px wide, ${Math.round(maxW)} px allowed`);
  }
  label(g, string, x, y, { size, weight, color, align, alpha });
}

// --- What is drawn, not recorded: fixed made-up curves, a pure function of position -------------
const predWave = (u) => 0.5 * Math.sin(u * 5.1) + 0.3 * Math.sin(u * 11.7 + 1) + 0.12 * Math.sin(u * 17 + 0.5);
const gazeWave = (u) => [0.5, -0.6, 0.1, 0.7, -0.3, -0.7, 0.4, 0.0, 0.6, -0.5][Math.floor(u * 1.6 + 100) % 10];

// A made-up curve over `rect`, sliding to the left by `slid` px.
function trace(g, rect, wave, { color, slid = 0, reveal = 1, width = 3, alpha = 1 }) {
  if (reveal <= 0 || alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.lineWidth = width;
  g.lineJoin = "round";
  g.beginPath();
  const n = Math.round(rect.w * reveal / 3);
  for (let k = 0; k <= n; k++) {
    const x = rect.x + k * 3;
    const y = rect.y + rect.h / 2 - wave((k * 3 + slid) / 120) * rect.h * 0.42;
    if (k) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.stroke();
  g.restore();
}

// --- Parts ---------------------------------------------------------------------------------------
function arrow(g, points, { color = MUTED, reveal = 1, alpha = 1, width = 4, head = 16 }) {
  if (reveal <= 0 || alpha <= 0) return;
  // Length of each segment, to draw the first `reveal` of the path.
  const lengths = points.slice(1).map((p, k) => Math.hypot(p[0] - points[k][0], p[1] - points[k][1]));
  let left = lengths.reduce((s, l) => s + l, 0) * reveal;
  g.save();
  g.globalAlpha *= alpha;
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = width;
  g.lineJoin = "round";
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(points[0][0], points[0][1]);
  let tip = points[0];
  let from = points[0];
  for (let k = 0; k < lengths.length && left > 0; k++) {
    const f = Math.min(1, left / lengths[k]);
    from = points[k];
    tip = [mix(points[k][0], points[k + 1][0], f), mix(points[k][1], points[k + 1][1], f)];
    g.lineTo(tip[0], tip[1]);
    left -= lengths[k];
  }
  g.stroke();
  if (reveal >= 1) {
    const angle = Math.atan2(tip[1] - from[1], tip[0] - from[0]);
    g.beginPath();
    g.moveTo(tip[0] + head * 0.6 * Math.cos(angle), tip[1] + head * 0.6 * Math.sin(angle));
    g.lineTo(tip[0] - head * Math.cos(angle - 0.45), tip[1] - head * Math.sin(angle - 0.45));
    g.lineTo(tip[0] - head * Math.cos(angle + 0.45), tip[1] - head * Math.sin(angle + 0.45));
    g.closePath();
    g.fill();
  }
  g.restore();
}

function box(g, r, { stroke = FAINT, fill = "#12151c", alpha = 1, glow = 0, radius = 22 }) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  g.beginPath();
  g.roundRect(r.x, r.y, r.w, r.h, radius);
  g.fillStyle = fill;
  g.fill();
  g.lineWidth = 2 + 4 * glow;
  g.strokeStyle = glow > 0 ? ACCENT : stroke;
  g.globalAlpha *= glow > 0 ? 0.4 + 0.6 * glow : 1;
  g.stroke();
  g.restore();
}

// An accent outline around a recording, as it is named.
function ring(g, r, glow, radius) {
  if (glow <= 0) return;
  g.save();
  g.globalAlpha *= glow;
  g.strokeStyle = ACCENT;
  g.lineWidth = 2 + 4 * glow;
  g.beginPath();
  g.roundRect(r.x, r.y, r.w, r.h, radius);
  g.stroke();
  g.restore();
}

// The stimulus: the frame of the clip, under its name.
function stimulus(g, state, frame, { alpha, glow }) {
  if (alpha <= 0) return;
  const { clip } = state;
  g.save();
  g.globalAlpha *= alpha;
  text(g, "Stimulus", clip.x + clip.w / 2, clip.y - 22);
  picture(g, frame, clip, 12);
  ring(g, clip, glow, 12);
  g.restore();
}

// The network: layers of nodes with links between neighbouring layers.
const LAYERS = [4, 6, 6, 4];
function network(g, { alpha, glow, name }) {
  if (alpha <= 0) return;
  g.save();
  g.globalAlpha *= alpha;
  text(g, `${name} (schematic)`, NET.x + NET.w / 2, NET.y - 22);
  box(g, NET, { glow });
  const at = (l, k) => [NET.x + 80 + l * (NET.w - 160) / (LAYERS.length - 1),
    NET.y + NET.h / 2 + (k - (LAYERS[l] - 1) / 2) * 34];
  g.strokeStyle = "rgba(138, 144, 156, 0.35)";
  g.lineWidth = 1.5;
  for (let l = 0; l + 1 < LAYERS.length; l++) {
    for (let a = 0; a < LAYERS[l]; a++) {
      for (let b = 0; b < LAYERS[l + 1]; b++) {
        g.beginPath(); g.moveTo(...at(l, a)); g.lineTo(...at(l + 1, b)); g.stroke();
      }
    }
  }
  g.fillStyle = ACCENT;
  LAYERS.forEach((n, l) => {
    for (let k = 0; k < n; k++) { g.beginPath(); g.arc(...at(l, k), 9, 0, 2 * Math.PI); g.fill(); }
  });
  g.restore();
}

// The person: the cortical surface, coloured by the activity of the run at stimulus time t.
function person(g, state, t, { alpha, glow, name }) {
  if (alpha <= 0) return;
  state.surface.paint(parcelZ(state.run.brain, t));
  g.save();
  g.globalAlpha *= alpha;
  g.drawImage(state.surface.canvas, BRAIN.x, BRAIN.y, BRAIN.w, BRAIN.h);
  ring(g, { x: BRAIN.x - 14, y: BRAIN.y - 14, w: BRAIN.w + 28, h: BRAIN.h + 28 }, glow, 22);
  text(g, name, BRAIN.x + BRAIN.w / 2, BRAIN.y + BRAIN.h + 44);
  g.restore();
}

// A row of the right column: its box and its name. `content(inner)` draws in what is left.
function row(g, { y, h }, { alpha, glow = 0, name }, content) {
  if (alpha <= 0) return;
  const r = { x: ROWS.x, y, w: ROWS.w, h };
  g.save();
  g.globalAlpha *= alpha;
  box(g, r, { glow, radius: 16 });
  text(g, name, r.x + ROW.pad, r.y + 32, { size: TYPE, color: MUTED, align: "left", maxW: r.w - 2 * ROW.pad });
  content({ x: r.x + ROW.pad, y: r.y + ROW.head, w: r.w - 2 * ROW.pad, h: h - ROW.head - ROW.foot });
  g.restore();
}

// Seconds of the past that a trace as wide as `inner` shows, at the scale of a row with names.
const windowOf = (inner) => (WINDOW_S * (inner.w - 12)) / (inner.w - 12 - ROW.names);
// How far a made-up curve has slid at tau, at that same scale.
const slidAt = (inner, tau) => (tau * (inner.w - 12 - ROW.names)) / WINDOW_S;

function measured(g, state, t, inner) {
  drawParcelTraces(g, inner, state.run.brain, state.parcels, t, { window_s: windowOf(inner) });
}

// --- The two states ------------------------------------------------------------------------------
export async function load(config, canvas) {
  if (!["encoding", "omni"].includes(config.id)) throw new Error(`the schematic page draws "encoding" and "omni", not "${config.id}"`);
  if (config.stage_height < BOTTOM) throw new Error(`the schematic page draws down to ${BOTTOM} px, the stage ends at ${config.stage_height}`);
  const shots = Object.values(config.shots);
  if (shots.length !== 1 || !shots[0].bundle) throw new Error(`scene ${config.id}: the schematic page needs one shot, with a bundle`);
  const shot = shots[0];
  if (!shot.label) throw new Error(`scene ${config.id}: its shot has no label`);
  const [w, h] = shot.display;
  if (w > CLIP.w) throw new Error(`scene ${config.id}: the clip is ${w} px wide, its column is ${CLIP.w}`);
  const clip = { x: CLIP.x + (CLIP.w - w) / 2, y: CLIP.cy - h / 2, w, h };
  if (clip.y < 100) throw new Error(`scene ${config.id}: the clip is too tall for its column`);

  const run = await loadRun(shot.bundle, shot);
  const t1 = shot.start_s + shot.duration_s;
  const inner = { w: ROWS.w - 2 * ROW.pad };
  const state = {
    config, shot, run, clip,
    g: canvas.getContext("2d"),
    surface: makeSurface(run.surfBg, run.surfLabels),
    // The parcels drawn as traces: the most active ones over what the row shows of the shot.
    parcels: activeParcels(run.brain, shot.start_s - windowOf(inner), t1, PARCELS),
  };

  if (config.id === "encoding") {
    // The icons of the kinds of experience, under the clip, and their name under them.
    const size = 76;
    state.icons = CATEGORIES.map(([, , icon], k, all) => ({
      icon, size, x: CLIP.x + size / 2 + (k * (CLIP.w - size)) / (all.length - 1), y: clip.y + clip.h + 80,
    }));
    state.kindsY = clip.y + clip.h + 170;
    if (state.kindsY > BOTTOM - 10) throw new Error(`scene ${config.id}: no room under the clip for the kinds of experience`);
    state.beats = {
      network: anchor(config, "network"), predict: anchor(config, "predict"), sees: anchor(config, "sees"),
      one: config.lines.at(-1).start_s, hours: anchor(config, "special"), kinds: anchor(config, "data"),
    };
    return state;
  }

  // omni: the streams of the body and the buttons of the run.
  if (!run.physio || BODY.some((c) => !run.physio.channels[c])) throw new Error(`scene ${config.id}: the run has no ${BODY.join(" or ")}`);
  state.ranges = streamRanges(run.physio, shot.start_s - WINDOW_S, t1);
  // Only the buttons pressed in what the row shows of the shot, so each has room for its name.
  const game = gameTracks(run.trackList);
  const pressed = game.buttons.filter((b) => b.events.some((e) => e.onset_s < t1 && e.onset_s + e.duration_s > shot.start_s - WINDOW_S));
  if (!pressed.length) throw new Error(`scene ${config.id}: no button is pressed in the shot`);
  const lane = (STREAMS[3][1] - ROW.head - ROW.foot) / pressed.length;
  if (lane * 0.78 < TYPE + 4) throw new Error(`scene ${config.id}: ${pressed.length} buttons are pressed in the shot, too many for the actions row`);
  state.game = { ...game, buttons: pressed };
  state.beats = {
    stimulus: anchor(config, "stimulus"), brain: anchor(config, "brain"), gaze: anchor(config, "gaze"),
    body: anchor(config, "body"), actions: anchor(config, "actions"), change: anchor(config, "change"),
    // The model is renamed once the loop of the actions is drawn, in the silence that ends
    // the scene: after the last word said.
    omni: anchor(config, "screen") + AFTER_LOOP,
  };
  return state;
}

export async function draw(state, { i, tau }) {
  const { config, g, shot } = state;
  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, config.width, config.height);
  g.imageSmoothingQuality = "high";
  // Time of the frame on the bundle clock, which is the clock of the stimulus.
  const k = Math.max(0, Math.min(i - Math.round(shot.offset_s * config.fps), shot.n_frames - 1));
  const t = shot.start_s + k / config.fps;
  const frame = await image(clipFrame(config, shot, i));
  if (config.id === "encoding") drawEncoding(state, tau, t, frame); else drawOmni(state, tau, t, frame);
}

// What the recordings are, in the corner.
function source(g, state, alpha) {
  text(g, `Recording: ${state.shot.label} · ${state.shot.subject}`, 1860, 56, { size: TYPE, weight: 500, color: MUTED, align: "right", alpha });
}

function drawEncoding(state, tau, t, frame) {
  const { g, beats: b, clip, run } = state;
  const stimOut = [clip.x + clip.w + 14, CLIP.cy];
  const mid = ROWS.x + ROWS.w / 2;

  // The person and the measured activity are there from the first frame.
  const open = 1;
  const one = since(tau, b.one);
  source(g, state, open);
  person(g, state, t, { alpha: open, glow: pulse(tau, b.one, 1.4), name: one > 0.5 ? "One person" : "Brain" });
  arrow(g, [[BRAIN.x + BRAIN.w + 12, BRAIN_Y], [ROWS.x - 18, BRAIN_Y]], { reveal: open, color: BLUE });
  // Many hours: more rows of recordings pile up behind the first one.
  const hours = since(tau, b.hours, 1.2);
  for (let k = 5; k >= 1; k--) {
    const a = ease(hours * 5 - (k - 1));
    if (a <= 0) continue;
    box(g, { x: ROWS.x + k * 12, y: MEASURED.y + k * 14, w: ROWS.w, h: MEASURED.h }, { alpha: a * (1 - k * 0.13), radius: 16 });
  }
  row(g, MEASURED, { alpha: open, name: "Measured activity (fMRI)" }, (inner) => measured(g, state, t, inner));
  text(g, "Many hours", mid + 30, MEASURED.y + MEASURED.h + 120, { alpha: hours, color: ACCENT });

  // The network, then its prediction next to the measurement.
  const net = since(tau, b.network);
  network(g, { alpha: net, glow: pulse(tau, b.network), name: "Artificial neural network" });
  const pred = since(tau, b.predict, 1.0);
  arrow(g, [[NET.x + NET.w + 14, PRED_Y], [ROWS.x - 18, PRED_Y]], { reveal: since(tau, b.predict, 0.4), color: ACCENT });
  row(g, PREDICTED, { alpha: Math.min(1, pred * 3), name: "Predicted activity (schematic)" },
    (inner) => trace(g, inner, predWave, { color: ACCENT, slid: slidAt(inner, tau), reveal: pred }));
  const match = since(tau, b.predict + 1.0);
  arrow(g, [[mid, PREDICTED.y + PREDICTED.h + 16], [mid, MEASURED.y - 16]], { reveal: match, color: MUTED });
  text(g, "predicts", mid + 24, (PREDICTED.y + PREDICTED.h + MEASURED.y) / 2 + 10, { alpha: match, align: "left", color: MUTED, weight: 500 });

  // The stimulus feeds both: the clip, with the sentence being said in it.
  const stim = since(tau, b.sees);
  stimulus(g, state, frame, { alpha: stim, glow: pulse(tau, b.sees) });
  // The sentence waits for the clip to be there.
  const said = since(tau, b.sees + 0.6);
  if (said > 0) {
    g.save();
    g.globalAlpha = said;
    g.beginPath();
    g.roundRect(clip.x, clip.y, clip.w, clip.h, 12);
    g.clip();
    drawSubtitle(g, clip, run.tracks.speech, t, { size: TYPE });
    g.restore();
  }
  arrow(g, [stimOut, [NET.x - 18, PRED_Y]], { reveal: since(tau, b.sees + 0.2), color: MUTED });
  arrow(g, [stimOut, [BRAIN.x - 18, BRAIN_Y]], { reveal: since(tau, b.sees + 0.2), color: MUTED });
  // Many kinds of experience: the categories the next scene introduces.
  state.icons.forEach(({ icon, x, y, size }, k) => drawIcon(g, icon, x, y, size, { alpha: since(tau, b.kinds + k * 0.25, 0.4) }));
  text(g, "Many kinds", clip.x + clip.w / 2, state.kindsY, { alpha: since(tau, b.kinds, 0.4), color: ACCENT });
}

function drawOmni(state, tau, t, frame) {
  const { g, beats: b, clip, run, game, ranges } = state;
  const stimOut = [clip.x + clip.w + 14, CLIP.cy];
  const mid = ROWS.x + ROWS.w / 2;
  const rows = STREAMS.map(([y, h]) => ({ y, h }));
  const top = rows[0].y;
  const bottom = rows[3].y + rows[3].h;

  // The diagram of the encoding scene comes back, with a game in it.
  g.save();
  g.globalAlpha = since(tau, 0, 0.6);
  source(g, state, 1);
  stimulus(g, state, frame, { alpha: 1, glow: pulse(tau, b.stimulus) });
  drawGameOverlay(g, clip, game, t, { size: TYPE, radius: 12 });
  const omni = since(tau, b.omni);
  network(g, { alpha: 1, glow: pulse(tau, b.omni, 1.4), name: omni > 0.5 ? "Omnimodal model" : "Artificial neural network" });
  person(g, state, t, { alpha: 1, glow: pulse(tau, b.brain), name: "One person" });
  arrow(g, [stimOut, [NET.x - 18, PRED_Y]], { color: MUTED });
  arrow(g, [stimOut, [BRAIN.x - 18, BRAIN_Y]], { color: MUTED });

  // The streams recorded from that person, each as it is named.
  const streams = [
    { name: "Brain activity (fMRI)", color: BLUE, at: b.brain, shown: 1,
      content: (inner) => measured(g, state, t, inner) },
    { name: "Gaze (schematic)", color: VIOLET, at: b.gaze,
      content: (inner) => trace(g, { ...inner, w: inner.w - 12 }, gazeWave, { color: VIOLET, slid: slidAt(inner, tau) }) },
    { name: "Body", color: RED, at: b.body,
      content: (inner) => drawStreams(g, inner, run.physio, ranges, t, { window_s: WINDOW_S, labelWidth: ROW.names, channels: BODY }) },
    { name: "Actions: button presses", color: GREEN, at: b.actions,
      content: (inner) => drawRoll(g, inner, game, t, { window_s: WINDOW_S, labelWidth: ROW.names, keyWidth: ROW.names - 14, events: false, keySize: TYPE }) },
  ];
  streams.forEach((s, k) => {
    const shown = s.shown ?? since(tau, s.at);
    arrow(g, [[BRAIN.x + BRAIN.w + 12, BRAIN_Y], [ROWS.x - 18, rows[k].y + rows[k].h / 2]], { reveal: shown, color: s.color, width: 3, head: 13 });
    row(g, rows[k], { alpha: shown, glow: pulse(tau, s.at), name: s.name }, s.content);
  });

  // In a game, the actions change the stimulus: the loop.
  const loop = since(tau, b.change, 1.2);
  arrow(g, [[mid, bottom + 6], [mid, 864], [34, 864], [34, CLIP.cy], [clip.x - 12, CLIP.cy]], { reveal: loop, color: GREEN });
  text(g, "actions change the stimulus", clip.x + clip.w / 2, 846, { alpha: since(tau, b.change + 0.8), color: GREEN, size: TYPE, weight: 500, maxW: clip.w });

  // One model predicts every stream.
  const bx = ROWS.x + ROWS.w + 18;
  arrow(g, [[NET.x + NET.w + 14, PRED_Y], [bx + 46, PRED_Y], [bx + 46, (top + bottom) / 2], [bx + 20, (top + bottom) / 2]], { reveal: omni, color: ACCENT });
  if (omni > 0) {
    g.save();
    g.globalAlpha *= omni;
    g.strokeStyle = ACCENT;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(bx, top); g.lineTo(bx + 14, top);
    g.lineTo(bx + 14, bottom); g.lineTo(bx, bottom);
    g.stroke();
    g.restore();
  }
  text(g, "predicts", bx + 32, PRED_Y - 18, { alpha: omni, color: ACCENT, weight: 500, align: "right" });
  g.restore();
}
