import type { Theme } from '@/settings';
import { world, reduceMotion } from '@/game/state';

// Pixel-art props for the scenes, drawn behind the pets on the transparent desktop window.
// Sprites are small character grids, rendered once per size and flip, then just copied each frame.
const PALETTE: Record<string, string> = {
  G: '#2e7d32', g: '#66bb6a', B: '#8d5a2b', b: '#5d3a1a', W: '#ffffff', P: '#ff8fb8', p: '#e0568a',
  O: '#ff9f43', o: '#c2410c', Y: '#ffd400', y: '#c9a227', U: '#a259ff', M: '#9aa0ad', m: '#6b7280', K: '#1b1f2e', R: '#e5484d', C: '#4dd2ff',
};

const SPRITES: Record<string, string[]> = {
  palm: [
    '....gg.....gg....',
    '..ggGGg...gGGgg..',
    '.gGGGggg.gggGGGg.',
    'gGGg..ggGgg..gGGg',
    'GGg....gGg....gGG',
    'Gg.....gGg.....gG',
    '.......bBb.......',
    '........BB.......',
    '........BB.......',
    '.......BB........',
    '.......BB........',
    '.......BB........',
    '......BB.........',
    '......BB.........',
    '......BB.........',
    '.....BB..........',
    '.....BB..........',
    '.....BB..........',
    '.....BB..........',
    '....bBB..........',
    '....bBBb.........',
  ],
  shell: ['..PPP..', '.PWPWP.', 'PWPWPWP', 'pPpPpPp', '..ppp..'],
  starfish: ['...O...', '...O...', 'OOOOOOO', '.OOYOO.', '..OOO..', '.OO.OO.', '.O...O.'],
  coralA: [
    '..P......P.', '..P..P...P.', 'P.PP.P..PP.', 'PPPPPPP.PP.', '.PPPPPPPPPP', '..pPPPPPPp.',
    '...pPPPPp..', '....pPPp...', '....pPPp...', '....pPPp...',
  ],
  coralB: [
    '.O.O.O.O.O.', '.OOOOOOOOO.', 'OOYOOYOOYOO', '.OOOOOOOOO.', '..OOOOOOO..', '...OOOOO...',
    '....oOo....', '....oOo....', '....ooo....',
  ],
  acacia: [
    '....GGGGGGGGGGGG....',
    '..GGgGGGGgGGGGgGGG..',
    'GGGGGGgGGGGGgGGGGGGG',
    '.GGGGGGGGGGGGGGGGGG.',
    '....GG..BB..GGG.....',
    '........BB..........',
    '........BB..........',
    '.......BB...........',
    '.......BB...........',
    '.......BB...........',
    '......BBB...........',
    '......BBBB..........',
  ],
  grass: ['..g...g..', '.gG.g.Gg.', '.gG.gGGg.', 'gGGgGGGgG', 'GGGGGGGGG'],
  rock: ['..mmmm...', '.mMMMMm..', 'mMMMMMMm.', 'mMMMMMMMm', 'mmmmmmmmm'],
  pine: [
    '.....G.....', '....GWG....', '...GGGGG...', '....GGG....', '...GWGGG...', '..GGGGGGG..',
    '...GGGGG...', '..GWGGGGG..', '.GGGGGGGGG.', '....BBB....', '....BBB....',
  ],
  fern: [
    'g.........g', '.gg.....gg.', '..ggg.ggg..', 'G..ggGgg..G', '.GGgGGGgGG.', '..GGGGGGG..',
    '....GGG....', '.....G.....', '.....B.....',
  ],
  hay: ['.YYYYYYY.', 'YYYyYYYYY', 'yyyyyyyyy', 'YYYYYyYYY', 'YyYYYYYyY', 'yyyyyyyyy', '.YYYYYYY.'],
  fence: ['B....B....B', 'B....B....B', 'BBBBBBBBBBB', 'B....B....B', 'BBBBBBBBBBB', 'B....B....B', 'B....B....B'],
};

SPRITES.fronds = SPRITES.palm.slice(0, 7); // just the crown, for hanging over the notch
SPRITES.bush = ['..gGGgG...', '.gGGgGGgG.', 'gGgPGGgGGg', 'GGGGGGGGGG'];
SPRITES.parrot = ['..RRR...', '.RRRRR..', '.RKRRYY.', '.RRRRYy.', '.RRRR...', 'RCCRRR..', 'RCCCRR..', '.RCCR...', '..CC....', '..CC....'];

type Item = [sprite: string, at: number, size?: number, flip?: boolean]; // at: 0..1 across the screen

const LAYOUT: Partial<Record<Theme, Item[]>> = {
  beach: [['palm', 0.07], ['shell', 0.2], ['starfish', 0.31], ['palm', 0.5, 1, true], ['shell', 0.66], ['starfish', 0.78], ['palm', 0.93]],
  aquarium: [['coralA', 0.06, 2], ['coralB', 0.2, 2], ['coralA', 0.47], ['coralB', 0.68, 2, true], ['coralA', 0.84, 2, true], ['coralB', 0.96]],
  safari: [['acacia', 0.12, 2], ['grass', 0.27], ['rock', 0.4], ['grass', 0.55], ['acacia', 0.74, 2, true], ['rock', 0.88], ['grass', 0.96]],
  winter: [['pine', 0.06, 2], ['pine', 0.14], ['pine', 0.52, 2, true], ['pine', 0.6], ['pine', 0.94, 2]],
  farm: [['fence', 0.08, 2], ['fence', 0.18, 2], ['hay', 0.45, 2], ['hay', 0.52], ['fence', 0.84, 2], ['fence', 0.94, 2]],
  prehistoric: [['fern', 0.08, 2], ['rock', 0.25], ['fern', 0.45, 2, true], ['fern', 0.58], ['rock', 0.78], ['fern', 0.94, 2]],
};

// Strip along the bottom edge: sand, snow, ...
const GROUND: Partial<Record<Theme, [top: string, edge: string]>> = {
  beach: ['rgba(242,212,143,0.7)', 'rgba(217,181,106,0.8)'],
  aquarium: ['rgba(232,207,143,0.7)', 'rgba(205,176,108,0.8)'],
  winter: ['rgba(255,255,255,0.85)', 'rgba(140,165,210,0.95)'], // darker edge so snow shows on light desktops
};

export const rnd = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const unit = () => Math.max(3, Math.round(world.settings.displaySettings.petSizePixels / 16));

const cache = new Map<string, HTMLCanvasElement>();
export function render(name: string, size: number, flip: boolean): HTMLCanvasElement {
  const key = `${name}|${size}|${flip}`;
  let canvas = cache.get(key);
  if (canvas) return canvas;
  const rows = SPRITES[name];
  const cols = Math.max(...rows.map(r => r.length));
  canvas = document.createElement('canvas');
  canvas.width = cols * size;
  canvas.height = rows.length * size;
  const ctx = canvas.getContext('2d')!;
  rows.forEach((row, y) => [...row].forEach((ch, x) => {
    const color = PALETTE[ch];
    if (!color) return;
    ctx.fillStyle = color;
    ctx.fillRect((flip ? cols - 1 - x : x) * size, y * size, size, size);
  }));
  cache.set(key, canvas);
  return canvas;
}

export function drawDecor() {
  const { ctx, canvas } = world;
  const { width: w, height: h } = canvas;
  const theme = world.settings.sceneSettings.theme;
  const u = unit();

  const ground = GROUND[theme];
  if (ground) {
    ctx.fillStyle = ground[0];
    ctx.fillRect(0, h - 2 * u, w, 2 * u);
    ctx.fillStyle = ground[1];
    ctx.fillRect(0, h - 2 * u, w, Math.max(2, u / 2));
  }

  for (const [name, at, size = 1, flip = false] of LAYOUT[theme] ?? []) {
    const img = render(name, Math.round(u * size), flip);
    ctx.drawImage(img, Math.round(Math.min(Math.max(at * w - img.width / 2, 0), w - img.width)), h - img.height);
  }

  if (theme === 'aquarium') drawAquarium(u);
  if (theme === 'safari') drawVines(u);
  if (theme === 'winter') drawSnow(u);
}

// Bubbles drift up, seaweed sways.
function drawAquarium(u: number) {
  const { ctx, canvas, time } = world;
  const { width: w, height: h } = canvas;

  ctx.fillStyle = '#3fae5f';
  for (let k = 0; k < 7; k++) {
    const x = Math.round(w * (0.04 + k * 0.15 + rnd(k) * 0.05));
    const segments = 7 + Math.floor(rnd(k + 9) * 6);
    for (let s = 0; s < segments; s++) {
      ctx.fillRect(Math.round(x + Math.sin(time * 1.5 + k + s * 0.5) * u), h - (s + 1) * u * 1.5, u * 1.5, u * 1.5);
    }
  }

  for (let i = 0; i < 16; i++) {
    const speed = 25 + rnd(i) * 35;
    const y = h - ((time * speed + rnd(i + 40) * h) % (h + 20));
    const x = rnd(i + 80) * w + Math.sin(time * 2 + i) * 6;
    const size = Math.max(3, Math.round(u * (0.7 + rnd(i + 120) * 0.9)));
    ctx.fillStyle = 'rgba(216,243,255,0.55)';
    ctx.fillRect(Math.round(x), Math.round(y), size, size);
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, size / 3), Math.max(1, size / 3));
  }
}

// A vine hanging down from (x, y0) that sways, with a leaf every other segment.
export function drawVine(ctx: CanvasRenderingContext2D, time: number, x: number, y0: number, segments: number, u: number, dark = '#2e7d32', light = '#66bb6a') {
  for (let s = 0; s < segments; s++) {
    const sway = Math.sin(time * 1.2 + x * 0.05 + s * 0.4) * u * (0.3 + s * 0.12);
    const y = y0 + s * u * 2;
    ctx.fillStyle = dark;
    ctx.fillRect(Math.round(x + sway), y, u, u * 2);
    if (s % 2 === 1) {
      ctx.fillStyle = light;
      ctx.fillRect(Math.round(x + sway + (s % 4 === 1 ? -u * 1.5 : u)), y, u * 1.5, u);
    }
  }
}

// Jungle vines hanging from the top edge of the window.
function drawVines(u: number) {
  const { ctx, canvas, time } = world;
  for (let k = 0; k < 8; k++) {
    drawVine(ctx, time, canvas.width * (0.04 + k * 0.125 + rnd(k) * 0.05), 0, 4 + Math.floor(rnd(k + 5) * 6), u);
  }
}

// Winter weather: gentle snow that builds into a snowstorm and back, on a loop.
const SNOW_CYCLE = 70; // seconds: 40 calm, 6 building, 16 storm, 8 easing off
function stormLevel(time: number): number {
  const t = time % SNOW_CYCLE;
  if (t < 40) return 0;
  if (t < 46) return (t - 40) / 6;
  if (t < 62) return 1;
  return 1 - (t - 62) / 8;
}

function drawSnow(u: number) {
  if (reduceMotion()) return;
  const { ctx, canvas, time } = world;
  const { width: w, height: h } = canvas;
  const storm = stormLevel(time);
  const flakes = Math.round(50 + storm * 230);
  const fall = 35 + storm * 150;
  const wind = 12 - storm * 260; // the storm blows from the right

  if (storm > 0) {
    ctx.fillStyle = `rgba(220,230,255,${0.07 * storm})`;
    ctx.fillRect(0, 0, w, h);
  }
  // Two passes: a blue-grey outline first, so white flakes also show on a light desktop.
  for (const outline of [true, false]) {
    ctx.fillStyle = outline ? 'rgba(110,140,190,0.6)' : 'rgba(255,255,255,0.95)';
    for (let i = 0; i < flakes; i++) {
      const x = Math.round((((rnd(i) * w + time * wind * (0.6 + rnd(i + 7) * 0.8) + Math.sin(time * 1.5 + i) * 8) % w) + w) % w);
      const y = Math.round((rnd(i + 31) * h + time * fall * (0.6 + rnd(i + 55) * 0.8)) % (h + 10));
      const size = Math.max(2, Math.round(u * (0.4 + rnd(i + 90) * 0.6)));
      const length = Math.round(size * (1 + storm * 2)); // streaks in a storm
      if (outline) ctx.fillRect(x - 1, y - 1, length + 2, size + 2);
      else ctx.fillRect(x, y, length, size);
    }
  }
}
