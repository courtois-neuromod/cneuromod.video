// Scene "dashboard": a stylized dashboard with no borders and no controls. It opens on the
// stimulus alone, then the cortical surface joins it, then the physiology streams.
import { image, loadRun } from "./bundle.js";
import { MUTED, drawStreams, drawSubtitle, makeSurface, parcelZ, streamRanges } from "./viz.js";

const BACKGROUND = "#0b0d12";

// Seconds since the start of the shot at which each move starts and ends.
const BRAIN_IN = [2.5, 3.5];
const STREAMS_IN = [6.5, 7.5];

// Layouts on a 1920 x 1080 stage; rectangles are {x, y, w, h}. The surface montage is 1.234 : 1.
const SOLO = { video: { x: 240, y: 0, w: 1440, h: 1080 }, radius: 0 };
const PAIR = {
  video: { x: 80, y: 230, w: 827, h: 620 }, radius: 18,
  brain: { x: 975, y: 179, w: 890, h: 722 },
};
const FULL = {
  video: { x: 110, y: 60, w: 760, h: 570 }, radius: 18,
  brain: { x: 1030, y: 45, w: 740, h: 600 },
  streams: { x: 110, y: 720, w: 1700, h: 310 },
};

const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
const ramp = ([a, b], tau) => ease((tau - a) / (b - a));
const mix = (a, b, k) => a + (b - a) * k;
const mixRect = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), w: mix(a.w, b.w, k), h: mix(a.h, b.h, k) });

export async function load(config, canvas) {
  const run = await loadRun(config.bundle, config);
  const t1 = config.start_s + config.duration_s;
  return {
    config,
    g: canvas.getContext("2d"),
    run,
    surface: makeSurface(run.surfBg, run.surfLabels),
    ranges: run.physio ? streamRanges(run.physio, config.start_s - 8, t1) : null,
  };
}

export async function draw(state, { i, tau, t }) {
  const { config, g, run, surface, ranges } = state;
  const frame = await image(`${config.clip}${String(i + 1).padStart(5, "0")}.jpg`);
  const a = ramp(BRAIN_IN, tau);   // 0: stimulus alone, 1: stimulus and brain
  const b = ramp(STREAMS_IN, tau); // 1: with the streams

  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, config.width, config.height);
  g.imageSmoothingQuality = "high";

  // Stimulus, with the sentence being said.
  const video = mixRect(mixRect(SOLO.video, PAIR.video, a), FULL.video, b);
  const radius = mix(SOLO.radius, PAIR.radius, a);
  g.save();
  g.beginPath();
  g.roundRect(video.x, video.y, video.w, video.h, radius);
  g.clip();
  g.drawImage(frame, video.x, video.y, video.w, video.h);
  drawSubtitle(g, video, run.tracks.speech, t);
  g.restore();

  // Cortical surface, coloured by the activity of each parcel.
  if (a > 0) {
    const brain = mixRect(PAIR.brain, FULL.brain, b);
    surface.paint(parcelZ(run.brain, t));
    g.save();
    g.globalAlpha = a;
    g.drawImage(surface.canvas, brain.x, brain.y, brain.w, brain.h);
    g.font = '500 26px "Inter"';
    g.textAlign = "center";
    g.fillStyle = MUTED;
    g.fillText("Brain activity", brain.x + brain.w / 2, brain.y + brain.h + 34);
    g.restore();
  }

  // Physiology streams.
  if (b > 0 && run.physio) {
    g.save();
    g.globalAlpha = b;
    g.translate(0, (1 - b) * 40);
    drawStreams(g, FULL.streams, run.physio, ranges, t);
    g.restore();
  }
}
