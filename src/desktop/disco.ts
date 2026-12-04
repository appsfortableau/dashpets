import { world, reduceMotion } from '@/game/state';
import { currentBeat } from './music';

// Monster infuse mode: a pixel-art disco ball with light beams, coloured pulses on the beat and
// twinkling sparkles. The window is your real desktop, so everything stays translucent and the pulse
// lands on every second beat (under 3 flashes a second, the photosensitivity guideline).
const BEAMS = 6;
const SPARKLES = 28;
const GRID = 16; // the ball is a 16x16 grid of mirror tiles
const R = GRID / 2;

// Which grid cells belong to the ball, and which ring around it is the outline.
const inBall = (x: number, y: number) => Math.hypot(x - (R - 0.5), y - (R - 0.5)) <= R;
const onOutline = (x: number, y: number) => !inBall(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => inBall(x + dx, y + dy));

let lastDrawn = -Infinity;
let startedAt = 0;

export function drawDisco() {
  if (reduceMotion()) return;
  const { ctx, canvas, time } = world;
  const { width: w, height: h } = canvas;
  const hue = (time * 90) % 360;

  // The ball drops in from above when the mode starts.
  if (time - lastDrawn > 0.5) startedAt = time;
  lastDrawn = time;
  const drop = 1 - (1 - Math.min(1, (time - startedAt) / 1.2)) ** 3;

  const cell = Math.max(4, Math.round(world.settings.displaySettings.petSizePixels / 14));
  const size = GRID * cell;
  const cx = w / 2;
  const top = -size + (cell * 8 + size) * drop + Math.sin(time * 2) * cell * 0.5;
  const cy = top + size / 2;

  const phase = (time / Math.max(currentBeat() * 2, 0.4)) % 1; // never faster than 2.5 pulses a second
  ctx.fillStyle = `hsla(${hue}, 100%, 60%, ${0.14 * (1 - phase) ** 2})`;
  ctx.fillRect(0, 0, w, h);

  // Beams fan out from the ball and slowly turn.
  const reach = Math.hypot(w, h);
  for (let i = 0; i < BEAMS; i++) {
    const angle = time * 0.6 + (i * Math.PI * 2) / BEAMS;
    const spread = 0.1 + 0.04 * Math.sin(time * 2 + i);
    ctx.fillStyle = `hsla(${(hue + i * 60) % 360}, 100%, 65%, 0.09)`;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle - spread) * reach, cy + Math.sin(angle - spread) * reach);
    ctx.lineTo(cx + Math.cos(angle + spread) * reach, cy + Math.sin(angle + spread) * reach);
    ctx.fill();
  }

  drawBall(cx - size / 2, top, cell, time, hue);
  ctx.fillStyle = '#cfd6e6';
  ctx.fillRect(cx - 1, 0, 2, Math.max(0, top)); // the string

  for (let i = 0; i < SPARKLES; i++) {
    const twinkle = Math.sin(time * 3 + i * 2.3);
    if (twinkle < 0.4) continue;
    ctx.fillStyle = `hsla(${(hue + i * 37) % 360}, 100%, 75%, ${twinkle - 0.2})`;
    const px = 3 + (i % 3) * 2;
    ctx.fillRect(((i * 7919) % 1000) / 1000 * w, ((i * 104729) % 1000) / 1000 * h, px, px);
  }
}

// Mirror tiles scroll around the ball as it turns; a few flash in colour.
function drawBall(x0: number, y0: number, cell: number, time: number, hue: number) {
  const { ctx } = world;
  const turn = time * 1.2;
  for (let y = 0; y < GRID; y++) {
    for (let x = 0; x < GRID; x++) {
      if (onOutline(x, y)) {
        ctx.fillStyle = '#1b1f2e';
      } else if (inBall(x, y)) {
        const dx = x - (R - 0.5), dy = y - (R - 0.5);
        const rowRadius = Math.sqrt(Math.max(1e-6, R * R - dy * dy));
        const lon = Math.asin(Math.max(-1, Math.min(1, dx / rowRadius)));
        const col = Math.floor((lon + turn) / (Math.PI / 6));
        const checker = (((col + y) % 2) + 2) % 2;
        const glint = (((col * 7 + y * 13 + Math.floor(time * 6)) % 11) + 11) % 11 === 0;
        if (glint) ctx.fillStyle = `hsl(${(hue + col * 40) % 360}, 100%, 72%)`;
        else if (dx + dy < -R * 0.7) ctx.fillStyle = checker ? '#c9d3e6' : '#f4f7ff'; // lit side
        else if (dx + dy > R * 0.7) ctx.fillStyle = checker ? '#5d6b82' : '#7a88a3'; // shadow side
        else ctx.fillStyle = checker ? '#8793ad' : '#c9d3e6';
      } else continue;
      ctx.fillRect(x0 + x * cell, y0 + y * cell, cell, cell);
    }
  }
}
