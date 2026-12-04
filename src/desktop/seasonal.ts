import type { PetType } from '@/types/pet';
import type { Theme } from '@/settings';
import { SCENE_LABELS, families, petTypes } from '@/petTypes';

// Seasonal pets exist only in the desktop app, so they are registered here at startup instead of in the
// shared petTypes (which would also add them to the Tableau extension's lists).
const walkSprites = { walk: ['walk1.png', 'walk2.png'], run: ['walk1.png', 'walk2.png'], sit: ['walk1.png'], sleep: ['sleep1.png'] };

// Sizes follow the sprite size (same pixel density as the other scene animals).
function seasonal(key: string, label: string, theme: Theme, width: number, height: number, extra: Partial<PetType> = {}, speed = 1): PetType {
  return {
    family: key, asset: key, label, canFly: false, themes: [theme], sprites: walkSprites,
    aspectRatio: { x: width / 130, y: height / 130 },
    personality: { speed, sleepiness: 0.4, playfulness: 0.6, sociability: 0.7 },
    ...extra,
  };
}

const types: Record<string, PetType> = {
  ghost: seasonal('ghost', 'Ghost', 'halloween', 85, 105, { canFly: true }, 0.8),
  bat: seasonal('bat', 'Bat', 'halloween', 115, 70, { canFly: true }, 1.3),
  pumpkin: seasonal('pumpkin', 'Pumpkin', 'halloween', 90, 100),
  reindeer: seasonal('reindeer', 'Reindeer', 'christmas', 170, 120, {}, 1.1),
  snowman: seasonal('snowman', 'Snowman', 'christmas', 75, 110, {}, 0.6),
  bunny: seasonal('bunny', 'Bunny', 'easter', 140, 100, {}, 1.2),
  chick: seasonal('chick', 'Chick', 'easter', 70, 70, {}, 1),
};

Object.assign(petTypes, types);
for (const key of Object.keys(types)) families[key] = { label: types[key].label, variants: [key] };
Object.assign(SCENE_LABELS, { halloween: 'Halloween', christmas: 'Christmas', easter: 'Easter' });

// Easter Sunday (Meeus/Jones/Butcher algorithm).
function easter(year: number): Date {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

// The scene that fits today's date, or null outside the seasons.
export function seasonFor(date = new Date()): 'halloween' | 'christmas' | 'easter' | null {
  const month = date.getMonth() + 1, day = date.getDate();
  if ((month === 10 && day >= 15) || (month === 11 && day === 1)) return 'halloween';
  if ((month === 12 && day >= 1) || (month === 1 && day <= 6)) return 'christmas';
  const days = Math.abs(date.getTime() - easter(date.getFullYear()).getTime()) / 86_400_000;
  return days <= 14 ? 'easter' : null;
}
