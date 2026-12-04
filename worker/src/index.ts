// DashPets worldwide counters. Viewers who opted in send anonymous play counts;
// nothing about the dashboard, workbook or user ever reaches this Worker.
import { DurableObject } from 'cloudflare:workers';

export const EVENTS = ['treat', 'ball', 'pet', 'trick', 'hatch'] as const;
type Counts = Record<(typeof EVENTS)[number], number>;

const ORIGINS = ['https://dashpets.infotopics.com', 'http://localhost:8080'];
const ACTIVE_MS = 90_000; // a viewer counts as playing for 90 s after its last beat
const MAX_PER_BEAT = 200; // per event per beat; the client beats every 30 s
const MAX_PETS = 500;

// Only known events, whole numbers, clamped. Anything else is dropped.
export function clean(body: unknown): { id: string; pets: number; counts: Counts } | null {
  if (!body || typeof body !== 'object') return null;
  const b = body as Record<string, unknown>;
  if (typeof b.id !== 'string' || !/^[a-z0-9-]{8,40}$/.test(b.id)) return null;
  const clamp = (v: unknown, max: number) => Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v as number))) : 0;
  const raw = (b.counts && typeof b.counts === 'object' ? b.counts : {}) as Record<string, unknown>;
  const counts = Object.fromEntries(EVENTS.map(e => [e, clamp(raw[e], MAX_PER_BEAT)])) as Counts;
  return { id: b.id, pets: clamp(b.pets, MAX_PETS), counts };
}

export class Counter extends DurableObject {
  // In memory only: rebuilt within 90 s if the object restarts.
  active = new Map<string, { pets: number; at: number }>();

  async beat(id: string, pets: number, counts: Counts) {
    const now = Date.now();
    this.active.set(id, { pets, at: now });
    for (const [k, v] of this.active) if (now - v.at > ACTIVE_MS) this.active.delete(k);

    const day = new Date(now).toISOString().slice(0, 10);
    const total = (await this.ctx.storage.get<Counts>('total')) ?? zero();
    let today = (await this.ctx.storage.get<Counts & { day: string }>('today')) ?? { ...zero(), day };
    if (today.day !== day) today = { ...zero(), day };
    for (const e of EVENTS) { total[e] += counts[e]; today[e] += counts[e]; }
    await this.ctx.storage.put({ total, today });

    let playing = 0;
    for (const v of this.active.values()) playing += v.pets;
    const { day: _, ...todayCounts } = today;
    return { playing, viewers: this.active.size, today: todayCounts, total };
  }
}

const zero = (): Counts => Object.fromEntries(EVENTS.map(e => [e, 0])) as Counts;

export default {
  async fetch(req: Request, env: { COUNTER: DurableObjectNamespace<Counter> }) {
    const origin = req.headers.get('Origin') ?? '';
    const cors: Record<string, string> = ORIGINS.includes(origin)
      ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' }
      : {};
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (req.method !== 'POST' || new URL(req.url).pathname !== '/beat') return new Response('Not found', { status: 404 });
    if (!cors['Access-Control-Allow-Origin']) return new Response('Forbidden', { status: 403 });

    const body = clean(await req.json().catch(() => null));
    if (!body) return new Response('Bad request', { status: 400, headers: cors });

    // ponytail: one global object handles every beat (~1k req/s ceiling); shard by region if DashPets ever gets that big.
    const stub = env.COUNTER.get(env.COUNTER.idFromName('world'));
    const stats = await stub.beat(body.id, body.pets, body.counts);
    return Response.json(stats, { headers: { ...cors, 'Cache-Control': 'no-store' } });
  },
};
