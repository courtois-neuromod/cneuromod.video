// Line icons of the categories of stimuli, drawn in a square of side `size` centred on (x, y).
// They are plain pictograms (a clapperboard, a book, a gamepad, a board of tasks, a target), not
// pictures of any stimulus.
import { ACCENT, FAINT, INK } from "./theme.js";

// Each icon is drawn in a box from -50 to 50, with the current stroke and fill styles.
const ICONS = {
  movies(g) {
    // Clapperboard: the slate, and the striped arm lifted above it.
    g.beginPath(); g.roundRect(-32, -6, 64, 38, 5); g.stroke();
    g.save();
    g.translate(-32, -10);
    g.rotate(-0.24);
    g.beginPath(); g.roundRect(0, -12, 66, 12, 3); g.stroke();
    for (const x of [14, 30, 46]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 8, -12); g.stroke(); }
    g.restore();
  },
  stories(g) {
    // Open book.
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, -20);
      g.bezierCurveTo(s * 12, -29, s * 26, -29, s * 36, -25);
      g.lineTo(s * 36, 23);
      g.bezierCurveTo(s * 26, 19, s * 12, 19, 0, 28);
      g.stroke();
    }
    g.beginPath(); g.moveTo(0, -20); g.lineTo(0, 28); g.stroke();
  },
  videogames(g) {
    // Gamepad: a cross on the left, two buttons on the right.
    g.beginPath(); g.roundRect(-38, -20, 76, 40, 20); g.stroke();
    g.beginPath(); g.moveTo(-26, 0); g.lineTo(-10, 0); g.moveTo(-18, -8); g.lineTo(-18, 8); g.stroke();
    g.beginPath(); g.arc(12, 6, 4.5, 0, 2 * Math.PI); g.fill();
    g.beginPath(); g.arc(24, -6, 4.5, 0, 2 * Math.PI); g.fill();
  },
  taskscapes(g) {
    // A board of tasks: four tiles, one of them filled.
    for (const [x, y, full] of [[-30, -30, false], [4, -30, true], [-30, 4, false], [4, 4, false]]) {
      g.beginPath(); g.roundRect(x, y, 26, 26, 5);
      if (full) g.fill();
      g.stroke();
    }
  },
  localizers(g) {
    // Target.
    g.beginPath(); g.arc(0, 0, 24, 0, 2 * Math.PI); g.stroke();
    g.beginPath(); g.arc(0, 0, 6, 0, 2 * Math.PI); g.fill();
    g.beginPath();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { g.moveTo(dx * 16, dy * 16); g.lineTo(dx * 34, dy * 34); }
    g.stroke();
  },
};

// The icon `name` on its rounded tile. `flash` (0..1) turns it to the accent colour.
export function drawIcon(g, name, x, y, size, { alpha = 1, flash = 0 } = {}) {
  if (alpha <= 0) return;
  if (!ICONS[name]) throw new Error(`no icon named "${name}"`);
  g.save();
  g.globalAlpha *= alpha;
  g.fillStyle = FAINT;
  g.beginPath(); g.roundRect(x - size / 2, y - size / 2, size, size, size * 0.2); g.fill();
  g.translate(x, y);
  g.scale(size / 110, size / 110);
  g.lineWidth = 4.5;
  g.lineJoin = "round";
  g.lineCap = "round";
  for (const [color, a] of [[INK, 1], [ACCENT, flash]]) {
    if (a <= 0) continue;
    g.save();
    g.globalAlpha *= a;
    g.strokeStyle = color;
    g.fillStyle = color;
    ICONS[name](g);
    g.restore();
  }
  g.restore();
}
