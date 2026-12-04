// Opt-in worldwide counters. Sends only how many pets are on screen and how often
// people played (treats, balls, pets, tricks, hatches). No names, values or workbook info.
import { world } from './game/state';

type Play = 'treat' | 'ball' | 'pet' | 'trick' | 'hatch';
type Stats = { playing: number, viewers: number, today: Record<Play, number> };

const URL: string | undefined = import.meta.env.VITE_COMMUNITY_URL;
const id = crypto.randomUUID(); // per page load, never stored
const counts: Partial<Record<Play, number>> = {};
const fmt = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
let live = false;

const on = () => !!URL && world.settings.behaviorSettings.enableCommunity;

export function count(play: Play) {
  if (on()) counts[play] = (counts[play] ?? 0) + 1;
}

// Call after settings load: starts or stops the badge right away.
export function syncCommunity() {
  if (on() === live) return;
  live = on();
  if (live) beat(); else badge().hidden = true;
}

setInterval(() => live && beat(), 30_000);

async function beat() {
  const sent = { ...counts };
  for (const k in counts) delete counts[k as Play];
  try {
    const res = await fetch(`${URL}/beat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, pets: world.pets.length, counts: sent }),
    });
    if (!res.ok) throw new Error(String(res.status));
    show(await res.json());
  } catch {
    badge().hidden = true; // offline or blocked: stay quiet, drop the counts
  }
}

function show({ playing, viewers, today }: Stats) {
  if (!live) return;
  const el = badge();
  el.textContent = `🌍 ${fmt.format(playing)} pets playing · ${fmt.format(today.treat)} treats today`;
  el.title = `Worldwide right now: ${viewers} dashboards. Today: ${today.treat} treats, ${today.ball} balls, ${today.pet} pets, ${today.trick} tricks, ${today.hatch} eggs hatched.`;
  el.hidden = false;
}

const badge = () => document.getElementById('community')!;
