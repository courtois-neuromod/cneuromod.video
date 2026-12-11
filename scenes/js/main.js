// Entry point of the scene page. The renderer (analysis/render.py) calls
// `loadScene(config)` once, then `renderFrame(i)` for every frame and takes a
// screenshot after each: a frame is a pure function of its index, never of
// the wall clock.
//
// The bottom of the frame, under config.stage_height, is the caption band: the line being said
// is burned in there on every frame. A page that exports `stage = true` is laid out above the
// band. Any other page was laid out for the whole frame: it is drawn on a canvas of its own
// and shown scaled down to fit above the band, until its layout is redone. The placeholder
// card shows its own caption and gets no band; nor does a scene with no line, whose page has
// the whole frame.
import * as algonauts from "./algonauts.js";
import { drawCaptions } from "./captions.js";
import * as credits from "./credits.js";
import * as hook from "./hook.js";
import * as landscape from "./landscape.js";
import * as localizers from "./localizers.js";
import * as movies from "./movies.js";
import * as placeholder from "./placeholder.js";
import * as schematic from "./schematic.js";
import * as takeaway from "./takeaway.js";
import * as taskscapes from "./taskscapes.js";
import * as title from "./title.js";
import * as videogames from "./videogames.js";
import { BACKGROUND } from "./theme.js";

const PAGES = { algonauts, credits, hook, landscape, localizers, movies, placeholder, schematic, takeaway, taskscapes, title, videogames };

let page = null;
let scene = null;
let state = null;
let own = null;   // the canvas of a page laid out for the whole frame, or null

window.loadScene = async (config) => {
  page = PAGES[config.page];
  if (!page) throw new Error(`unknown scene page: ${config.page}`);
  scene = config;
  const canvas = document.getElementById("stage");
  canvas.width = config.width;
  canvas.height = config.height;
  await document.fonts.load('600 40px "Inter"');
  own = null;
  if (page !== placeholder && !page.stage && config.stage_height < config.height) {
    own = document.createElement("canvas");
    own.width = config.width;
    own.height = config.height;
  }
  state = await page.load(config, own || canvas);
};

window.renderFrame = async (i) => {
  // tau: seconds since the start of the scene.
  const tau = i / scene.fps;
  await page.draw(state, { i, tau });
  if (page === placeholder || !scene.lines.length) return;
  const g = document.getElementById("stage").getContext("2d");
  if (own) {
    const k = scene.stage_height / scene.height;
    g.fillStyle = BACKGROUND;
    g.fillRect(0, 0, scene.width, scene.height);
    g.drawImage(own, (scene.width * (1 - k)) / 2, 0, scene.width * k, scene.stage_height);
  }
  drawCaptions(g, scene, tau);
};
