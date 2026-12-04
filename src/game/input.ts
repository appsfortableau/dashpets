import { Pet, Vec2 } from '@/types/pet';
import { clamp } from '@/utils/primitives';
import { world } from './state';
import { petPetted } from './pets';

export type PointerSample = { p: Vec2, t: number };

// How fast the pointer was moving when released, for tossing pets and the ball.
export function releaseVelocity(history: PointerSample[]): Vec2 {
  const now = performance.now();
  const recent = history.filter(h => now - h.t < 100);
  if (recent.length < 2) return { x: 0, y: 0 };
  const a = recent[0], b = recent[recent.length - 1];
  const t = Math.max(0.016, (b.t - a.t) / 1000);
  const clampV = (v: number) => clamp(v, -2500, 2500);
  return { x: clampV((b.p.x - a.p.x) / t), y: clampV((b.p.y - a.p.y) / t) };
}

// Petting: rub the pointer back and forth over a pet.
export function detectStroke(pet: Pet, p: Vec2) {
  const s = pet.stroke;
  const dx = p.x - s.lastX;
  s.lastX = p.x;
  if (Math.abs(dx) < 2) return;
  const dir = Math.sign(dx);
  if (world.time - s.t > 1.5) {
    s.changes = 0;
    s.t = world.time;
  }
  if (s.dir !== 0 && dir !== s.dir) s.changes++;
  s.dir = dir;
  if (s.changes >= 4) {
    s.changes = 0;
    s.t = world.time;
    petPetted(pet);
  }
}
