import { Pet } from '@/types/pet';
import { petBounds, world } from '@/game/state';
import { Companion, messes } from './companion';

const POOP = ['...b...', '..bBb..', '.bBBBb.', 'bBBBBBb'];
const BARS: [keyof Pick<Companion, 'full' | 'happy' | 'energy' | 'clean'>, string][] = [
  ['full', '#ff9f43'], ['happy', '#ff0079'], ['energy', '#ffd400'], ['clean', '#4dd2ff'],
];

// Mess on the ground while it needs cleaning up, and its needs as small bars next to it on hover.
export function drawCompanionExtras(c: Companion, pet: Pet | null) {
  const { ctx, canvas } = world;
  const { width: w, height: h } = canvas;

  const u = 4;
  for (let i = 0; i < messes(c); i++) {
    const x = w * (0.15 + i * 0.35);
    POOP.forEach((row, y) => [...row].forEach((ch, col) => {
      if (ch === '.') return;
      ctx.fillStyle = ch === 'b' ? '#5d3a1a' : '#8d5a2b';
      ctx.fillRect(Math.round(x + col * u), h - 2 - (POOP.length - y) * u, u, u);
    }));
  }

  if (!pet?.hover) return;
  const b = petBounds(pet);
  const width = 48, bar = 7;
  const x = b.x + b.w + 8 + width > w ? b.x - 8 - width : b.x + b.w + 8;
  BARS.forEach(([key, color], i) => {
    const y = b.y + i * (bar + 3);
    ctx.fillStyle = '#1b1f2e';
    ctx.fillRect(x, y, width, bar);
    ctx.fillStyle = color;
    ctx.fillRect(x + 2, y + 2, Math.round((width - 4) * c[key] / 100), bar - 4);
  });
}
