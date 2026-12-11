// What every scene shares: colours, type, easing, and text that is measured before it is drawn.

export const BACKGROUND = "#0b0d12";
export const INK = "#e8ebf0";
export const MUTED = "#8a909c";
export const FAINT = "#2a2f3a";
export const ACCENT = "#f2b84b";

export const font = (size, weight = 500) => `${weight} ${size}px "Inter"`;

// Smooth step from 0 to 1.
export const ease = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
// 0 before a, 1 after b, eased between.
export const ramp = ([a, b], tau) => ease((tau - a) / (b - a));
export const mix = (a, b, k) => a + (b - a) * k;
export const mixRect = (a, b, k) => ({ x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), w: mix(a.w, b.w, k), h: mix(a.h, b.h, k) });

// Greedy wrap of `words` ([{text, ...}]) into lines no wider than maxW, with the current font of
// g. Returns [[{word, w}]]. A single word wider than maxW is an error: the frame would clip it.
export function wrapWords(g, words, maxW) {
  const space = g.measureText(" ").width;
  const lines = [[]];
  let lineW = 0;
  for (const word of words) {
    const w = g.measureText(word.text).width;
    if (w > maxW) throw new Error(`text does not fit: "${word.text}" is ${Math.round(w)} px wide, ${Math.round(maxW)} px allowed`);
    if (lines.at(-1).length && lineW + space + w > maxW) { lines.push([]); lineW = 0; }
    lineW += (lines.at(-1).length ? space : 0) + w;
    lines.at(-1).push({ word, w });
  }
  return lines;
}

// Draw `text` wrapped in the box {x, y, w, h} (y is the top), left aligned; throws when the
// wrapped text is taller than the box. Returns the height used.
export function drawParagraph(g, text, box, { size, weight = 500, color = INK, lineHeight = 1.35 }) {
  g.save();
  g.font = font(size, weight);
  g.fillStyle = color;
  g.textAlign = "left";
  g.textBaseline = "alphabetic";
  const lines = wrapWords(g, text.split(/\s+/).filter(Boolean).map((t) => ({ text: t })), box.w);
  const used = lines.length * size * lineHeight;
  if (box.h && used > box.h) throw new Error(`text does not fit: ${lines.length} lines of ${size} px in ${Math.round(box.h)} px: "${text}"`);
  lines.forEach((line, k) => {
    g.fillText(line.map((e) => e.word.text).join(" "), box.x, box.y + size + k * size * lineHeight);
  });
  g.restore();
  return used;
}

// The narration line being said at tau (seconds since the start of the scene), or null. A line
// stays up through the pause that follows it.
export function lineAt(lines, tau) {
  return lines.find((l) => tau >= l.start_s && tau < l.end_s + l.pause_after_s) || null;
}
