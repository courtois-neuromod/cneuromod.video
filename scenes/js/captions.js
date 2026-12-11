// Captions, burned into every frame: the line being said, in the band kept for it under the
// stage (config.stage_height to the bottom of the frame). The words already said are bright and
// the word being said fills from the left, so the video can be followed with the sound off.
import { BACKGROUND, INK, font, lineAt, wrapWords } from "./theme.js";

const SIZE = 40;
const ROW = SIZE * 1.4;
const MAX_ROWS = 2;
const MARGIN = 160;

export function drawCaptions(g, config, tau) {
  const top = config.stage_height;
  const height = config.height - top;
  if (height <= 0) return;
  g.save();
  g.fillStyle = BACKGROUND;
  g.fillRect(0, top, config.width, height);
  const line = lineAt(config.lines, tau);
  if (line) {
    g.font = font(SIZE, 600);
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    const space = g.measureText(" ").width;
    const rows = wrapWords(g, line.words, config.width - 2 * MARGIN);
    if (rows.length > MAX_ROWS) throw new Error(`caption does not fit in ${MAX_ROWS} rows: "${line.text}"`);
    rows.forEach((row, k) => {
      const width = row.reduce((sum, e) => sum + e.w, 0) + space * (row.length - 1);
      let x = (config.width - width) / 2;
      const y = top + (height - rows.length * ROW) / 2 + k * ROW + SIZE;
      for (const { word, w } of row) {
        const length = word.end_s - word.start_s;
        const said = length > 0 ? Math.min(1, Math.max(0, (tau - word.start_s) / length)) : (tau >= word.start_s ? 1 : 0);
        g.fillStyle = "rgba(232, 235, 240, 0.4)";
        g.fillText(word.text, x, y);
        if (said > 0) {
          g.save();
          g.beginPath();
          g.rect(x, y - SIZE * 1.1, w * said, SIZE * 1.5);
          g.clip();
          g.fillStyle = INK;
          g.fillText(word.text, x, y);
          g.restore();
        }
        x += w + space;
      }
    });
  }
  g.restore();
}
