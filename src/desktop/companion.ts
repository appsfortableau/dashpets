// The Tamagotchi side of the companion: a pet with needs that fall over real time. It never dies;
// neglect makes it sick, and long misery makes it run away for a while (see main.ts).
export type Companion = {
  typeKey: string,
  age: number, // seconds lived (scaled by the demo speed)
  full: number, happy: number, energy: number, clean: number, // 0..100, higher is better
  sick: boolean,
  sleeping: boolean,
  sickTimer: number, // seconds spent unwell
  neglect: number, // seconds spent miserable
  awayUntil: number, // epoch ms while it has run away, else 0
  lastSeen: number, // epoch ms, for catching up after the app was closed
}

export type Stage = 'egg' | 'baby' | 'teen' | 'adult';

export const HATCH_SECONDS = 120;
const DAY = 86_400;
const KEY = 'dashpets.companion';

export const newCompanion = (): Companion => ({
  typeKey: 'vizzy', age: 0, full: 70, happy: 80, energy: 90, clean: 100,
  sick: false, sleeping: false, sickTimer: 0, neglect: 0, awayUntil: 0, lastSeen: Date.now(),
});

export function loadCompanion(): Companion | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...newCompanion(), ...JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}

export function saveCompanion(c: Companion) {
  c.lastSeen = Date.now();
  localStorage.setItem(KEY, JSON.stringify(c));
}

const clamp = (v: number) => Math.min(100, Math.max(0, v));

export function stageOf(c: Companion): Stage {
  if (c.age < HATCH_SECONDS) return 'egg';
  if (c.age < DAY) return 'baby';
  if (c.age < 3 * DAY) return 'teen';
  return 'adult';
}

export const stageScale = (c: Companion) => ({ egg: 1, baby: 0.6, teen: 0.8, adult: 1 })[stageOf(c)];

// -1 (miserable) .. 1 (thriving); drives the pet's speed and rain cloud.
export function moodOf(c: Companion): number {
  const average = (c.full + c.happy + c.energy + c.clean) / 4;
  return Math.max(-1, Math.min(1, (average - 50) / 50 - (c.sick ? 0.3 : 0)));
}

// Advance the needs by `seconds`. Returns true when it has been miserable for long enough to run away.
export function tick(c: Companion, seconds: number): boolean {
  c.age += seconds;
  if (stageOf(c) === 'egg') return false; // eggs need nothing
  const h = seconds / 3600;
  if (c.sleeping) {
    c.energy += 30 * h;
    c.full -= 4 * h;
    c.clean -= 2 * h;
    if (c.energy >= 95) c.sleeping = false;
  } else {
    c.energy -= 8 * h;
    c.full -= 12.5 * h;
    c.clean -= 7 * h;
    c.happy -= (8 + (c.full < 25 ? 10 : 0) + (c.clean < 25 ? 6 : 0) + (c.sick ? 10 : 0)) * h;
    if (c.energy < 8) c.sleeping = true; // too tired to stay up
  }
  for (const k of ['full', 'happy', 'energy', 'clean'] as const) c[k] = clamp(c[k]);

  const unwell = c.full < 8 || c.clean < 8;
  c.sickTimer = unwell ? c.sickTimer + seconds : Math.max(0, c.sickTimer - seconds);
  if (!c.sick && c.sickTimer > 1800) c.sick = true;

  const miserable = c.full < 8 && c.happy < 8;
  c.neglect = miserable ? c.neglect + seconds : Math.max(0, c.neglect - seconds * 2);
  return c.neglect > 3 * 3600;
}

// After the app was closed: needs fall at half speed, for at most 8 hours.
export function catchUp(c: Companion, now: number, scale: number) {
  let left = Math.min(Math.max(0, now - c.lastSeen) / 1000, 8 * 3600) * 0.5 * scale;
  while (left > 0) {
    const step = Math.min(60, left);
    tick(c, step);
    left -= step;
  }
  c.neglect = 0; // never run away while the app wasn't even running
}

// ---------------------------------------------------------------- care actions; each returns a line for the pet to say

export function feed(c: Companion): string {
  if (c.full > 90) return "I'm stuffed! 🤢";
  c.full = clamp(c.full + 35);
  c.happy = clamp(c.happy + 5);
  c.clean = clamp(c.clean - 8);
  return 'Yum! 😋';
}

export function play(c: Companion): string {
  if (c.sleeping) return '💤';
  if (c.energy < 15) return 'Too tired to play… 😴';
  c.happy = clamp(c.happy + 25);
  c.energy = clamp(c.energy - 12);
  c.full = clamp(c.full - 6);
  return 'Yay, again! 🎉';
}

export function clean(c: Companion): string {
  const wasMessy = c.clean < 70;
  c.clean = 100;
  if (wasMessy) c.happy = clamp(c.happy + 4);
  return wasMessy ? 'Squeaky clean! ✨' : 'Already clean!';
}

export function medicine(c: Companion): string {
  if (!c.sick) return "I'm not sick!";
  c.sick = false;
  c.sickTimer = 0;
  c.happy = clamp(c.happy + 10);
  return 'Feeling better! 💖';
}

export const messes = (c: Companion) => (c.clean < 70 ? Math.ceil((70 - c.clean) / 25) : 0);

// What the companion says when it needs something, most urgent first.
export function needMessage(c: Companion): string | null {
  if (c.sleeping || stageOf(c) === 'egg') return null;
  if (c.sick) return "I don't feel well… 🤒";
  if (c.full < 25) return "I'm hungry! 🍖";
  if (c.clean < 25) return "It's messy here! 💩";
  if (c.energy < 20) return 'So sleepy… 💤';
  if (c.happy < 25) return 'Play with me? 🎾';
  return null;
}
