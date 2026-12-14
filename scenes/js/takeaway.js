// Scene "takeaway": the last spoken card. Three rows, one under the other, each with a part
// of the narration: the data are open, where they are hosted and for whom, and the address.
//
// The two logos come from the asset `art` (written by `fetch-title-art`). The words on the
// frame are those of the narration, in short; every row comes with an anchor of the narration
// (config.anchors), never at a typed time.
import { image } from "./bundle.js";
import { anchor, label, since } from "./movies.js";
import { ACCENT, BACKGROUND, INK, MUTED, font } from "./theme.js";

// Laid out above the caption band (see main.js).
export const stage = true;

const BOTTOM = 850;
// Row 1: the data are open.
const OPEN = { y: 150, size: 84, text: "Open data", subY: 212, subSize: 38, sub: "5 of the 6 participants" };
// Row 2: the host. Its logo, and beside it its name, the address of its portal and who the
// data are for; the logo and the text are centred as a whole.
const HOST = {
  file: "logo_conp_white.png", y: 290, h: 220, gap: 56,
  name: { text: "Canadian Open Neuroscience Platform", y: 352, size: 46 },
  address: { text: "portal.conp.ca", y: 414, size: 38 },
  purpose: { text: "A resource for the global neuroAI community", y: 482, size: 34 },
};
// Row 3: the address of the project beside its logo, centred as a whole.
const SITE = { file: "logo_neuromod_white.svg", h: 110, gap: 60, y: 610, text: "cneuromod.ca", size: 120 };

async function logo(base, file, h) {
  const img = await image(`${base}${file}`);
  return { img, w: (img.naturalWidth * h) / img.naturalHeight, h };
}

export async function load(config, canvas) {
  if (config.stage_height < BOTTOM) throw new Error(`the takeaway page draws down to ${BOTTOM} px, the stage ends at ${config.stage_height}`);
  if (!config.assets.art) throw new Error("the takeaway page needs the asset `art`");
  const g = canvas.getContext("2d");
  const conp = await logo(config.assets.art, HOST.file, HOST.h);
  const neuromod = await logo(config.assets.art, SITE.file, SITE.h);

  const margin = 120;
  g.font = font(HOST.name.size, 600);
  const nameW = g.measureText(HOST.name.text).width;
  g.font = font(HOST.purpose.size, 500);
  const hostW = conp.w + HOST.gap + Math.max(nameW, g.measureText(HOST.purpose.text).width);
  g.font = font(SITE.size, 700);
  const siteW = neuromod.w + SITE.gap + g.measureText(SITE.text).width;
  for (const [what, w] of [["host", hostW], ["address", siteW]]) {
    if (w > config.width - 2 * margin) throw new Error(`text does not fit: the ${what} row of the takeaway page is ${Math.round(w)} px wide`);
  }
  const t = {
    open: anchor(config, "Five"), host: anchor(config, "Canadian"),
    purpose: anchor(config, "resource"), site: anchor(config, "cneuromod.ca"),
  };
  return { config, g, conp, neuromod, hostX: (config.width - hostW) / 2, siteX: (config.width - siteW) / 2, t };
}

export async function draw(state, { tau }) {
  const { config, g, conp, neuromod, hostX, siteX, t } = state;
  const W = config.width;
  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, W, config.height);
  g.imageSmoothingQuality = "high";

  const open = since(tau, t.open, 0.5);
  label(g, OPEN.text, W / 2, OPEN.y + 14 * (1 - open), { size: OPEN.size, weight: 700, align: "center", alpha: open });
  label(g, OPEN.sub, W / 2, OPEN.subY, { size: OPEN.subSize, color: MUTED, align: "center", alpha: since(tau, t.open + 0.3, 0.5) });

  const host = since(tau, t.host, 0.5);
  if (host > 0) {
    g.save();
    g.globalAlpha = host;
    g.drawImage(conp.img, hostX, HOST.y, conp.w, conp.h);
    g.restore();
  }
  const textX = hostX + conp.w + HOST.gap;
  label(g, HOST.name.text, textX, HOST.name.y, { size: HOST.name.size, weight: 600, alpha: host });
  label(g, HOST.address.text, textX, HOST.address.y, { size: HOST.address.size, weight: 600, color: ACCENT, alpha: since(tau, t.host + 0.3, 0.5) });
  label(g, HOST.purpose.text, textX, HOST.purpose.y, { size: HOST.purpose.size, color: INK, alpha: since(tau, t.purpose, 0.5) });

  const site = since(tau, t.site, 0.5);
  if (site > 0) {
    g.save();
    g.globalAlpha = site;
    g.drawImage(neuromod.img, siteX, SITE.y + (SITE.size * 0.8 - neuromod.h) / 2 + 12, neuromod.w, neuromod.h);
    g.restore();
  }
  label(g, SITE.text, siteX + neuromod.w + SITE.gap, SITE.y + SITE.size * 0.8 + 14 * (1 - site), { size: SITE.size, weight: 700, alpha: site });
}
