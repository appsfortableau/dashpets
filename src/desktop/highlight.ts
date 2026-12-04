import { Pet } from '@/types/pet';
import { petBounds, world } from '@/game/state';

// Marks the pet you are playing: pulsing corner brackets, a bobbing arrow and a label.
// Turns grey and asks for a click when the window has lost the keyboard.
export function drawPlayerHighlight(pet: Pet, focused: boolean) {
  const { ctx, time } = world;
  const b = petBounds(pet);
  const color = focused ? '#ff0079' : '#9aa0ad';
  const pulse = focused ? 0.65 + 0.35 * Math.sin(time * 6) : 0.8;
  const pad = 6 + (focused ? Math.sin(time * 6) : 0);
  const arm = Math.max(8, Math.min(b.w, b.h) * 0.25);
  const t = 3;

  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = color;
  const [left, right, top, bottom] = [b.x - pad, b.x + b.w + pad, b.y - pad, b.y + b.h + pad];
  for (const [x, y, dx, dy] of [[left, top, 1, 1], [right, top, -1, 1], [left, bottom, 1, -1], [right, bottom, -1, -1]]) {
    ctx.fillRect(dx > 0 ? x : x - arm, dy > 0 ? y : y - t, arm, t); // horizontal arm
    ctx.fillRect(dx > 0 ? x : x - t, dy > 0 ? y : y - arm, t, arm); // vertical arm
  }
  ctx.restore();

  // A pixel arrow pointing down at the pet, bobbing, with the label above it.
  const cx = pet.position.x;
  const bob = Math.round(Math.sin(time * 5) * 2);
  const arrowBottom = b.y - pad - 3 + bob;
  const rows = [7, 5, 3, 1];
  for (const shadow of [true, false]) {
    ctx.fillStyle = shadow ? '#1b1f2e' : color;
    rows.forEach((n, i) => ctx.fillRect(cx - (n * 3) / 2 + (shadow ? 2 : 0), arrowBottom - (rows.length - i) * 3 + (shadow ? 2 : 0), n * 3, 3));
  }
  ctx.font = '10px Monocraft';
  ctx.textAlign = 'center';
  const label = focused ? 'YOU' : 'CLICK ME TO PLAY';
  const y = arrowBottom - rows.length * 3 - 5;
  ctx.fillStyle = '#1b1f2e';
  ctx.fillText(label, cx + 1, y + 1);
  ctx.fillStyle = color;
  ctx.fillText(label, cx, y);
  ctx.textAlign = 'left';
}
