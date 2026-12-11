// Scene "placeholder": stands for a scene whose picture is not built yet. It shows the title of
// the scene, the description of the picture to come, the caption being said (filled word by word
// as it is spoken) and a bar with the time of every anchor, so the timing of the narration can be
// watched before the picture exists.
import { ACCENT, BACKGROUND, FAINT, INK, MUTED, drawParagraph, font, lineAt, wrapWords } from "./theme.js";

export async function load(config, canvas) {
  return { config, g: canvas.getContext("2d") };
}

export async function draw(state, { tau }) {
  const { config, g } = state;
  const W = config.width;
  const H = config.height;
  g.fillStyle = BACKGROUND;
  g.fillRect(0, 0, W, H);

  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  g.font = font(28, 600);
  g.fillStyle = ACCENT;
  g.fillText("PLACEHOLDER", 160, 170);
  g.font = font(84, 700);
  g.fillStyle = INK;
  g.fillText(config.title, 160, 280);
  drawParagraph(g, config.picture, { x: 160, y: 330, w: 1500, h: 330 }, { size: 38, color: MUTED });

  // Caption: words said are bright, the word being said fills from the left.
  const line = lineAt(config.lines, tau);
  if (line) {
    const size = 52;
    g.font = font(size, 600);
    const space = g.measureText(" ").width;
    const rows = wrapWords(g, line.words, 1600);
    if (rows.length > 3) throw new Error(`caption does not fit in three rows: "${line.text}"`);
    rows.forEach((row, k) => {
      let x = 160;
      const y = 780 + k * size * 1.35;
      for (const { word, w } of row) {
        const length = word.end_s - word.start_s;
        const said = length > 0 ? Math.min(1, Math.max(0, (tau - word.start_s) / length)) : (tau >= word.start_s ? 1 : 0);
        g.fillStyle = "rgba(232, 235, 240, 0.35)";
        g.fillText(word.text, x, y);
        if (said > 0) {
          g.save();
          g.beginPath();
          g.rect(x, y - size * 1.1, w * said, size * 1.5);
          g.clip();
          g.fillStyle = INK;
          g.fillText(word.text, x, y);
          g.restore();
        }
        x += w + space;
      }
    });
  }

  // Time bar with a tick per anchor; an anchor lights up once it is said.
  const bar = { x: 160, y: 1000, w: 1600 };
  g.fillStyle = FAINT;
  g.fillRect(bar.x, bar.y, bar.w, 4);
  g.fillStyle = MUTED;
  g.fillRect(bar.x, bar.y, bar.w * Math.min(1, tau / config.duration_s), 4);
  for (const anchor of config.anchors) {
    g.fillStyle = tau >= anchor.t_s ? ACCENT : FAINT;
    g.fillRect(bar.x + bar.w * (anchor.t_s / config.duration_s) - 2, bar.y - 12, 4, 28);
  }
}
