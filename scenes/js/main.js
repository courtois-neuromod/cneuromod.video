// Entry point of the scene page. The renderer (analysis/render.py) calls
// `loadShot(config)` once, then `renderFrame(i)` for every frame and takes a
// screenshot after each: a frame is a pure function of its index, never of
// the wall clock.
import * as dashboard from "./dashboard.js";

const SCENES = { dashboard };

let scene = null;
let shot = null;
let state = null;

window.loadShot = async (config) => {
  scene = SCENES[config.scene];
  if (!scene) throw new Error(`unknown scene: ${config.scene}`);
  shot = config;
  const canvas = document.getElementById("stage");
  canvas.width = config.width;
  canvas.height = config.height;
  await document.fonts.load('600 40px "Inter"');
  state = await scene.load(config, canvas);
};

window.renderFrame = async (i) => {
  // tau: seconds since the start of the shot; t: time on the bundle clock.
  const tau = i / shot.fps;
  await scene.draw(state, { i, tau, t: shot.start_s + tau });
};
