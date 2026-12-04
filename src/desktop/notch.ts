// Decorations around the MacBook notch. This window sits above the menu bar (Rust raises it) and
// is always click-through. It stays hidden on Macs without a notch and in scenes without props.
import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { getCurrentWindow } from '@tauri-apps/api/window';
import type { Theme } from '@/settings';
import { drawVine, render, rnd } from './decor';
import { DesktopSettings, SETTINGS_EVENT, SETTINGS_REQUEST_EVENT } from './settings';

type Notch = { side: number, width: number, height: number, hang: number };

const U = 5; // one sprite pixel
const SCENES: Theme[] = ['safari', 'beach', 'aquarium', 'winter', 'halloween', 'christmas', 'easter'];

const win = getCurrentWindow();
const canvas = document.getElementById('notchCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

let scene: Theme = 'plain';
let enabled = true;
let shown = false;

async function main() {
  const notch = await invoke<Notch | null>('notch_info');
  if (!notch) return; // no notch on this screen
  canvas.width = notch.width + 2 * notch.side;
  canvas.height = notch.height + notch.hang;
  ctx.imageSmoothingEnabled = false;

  await listen<DesktopSettings>(SETTINGS_EVENT, e => {
    scene = e.payload.scene;
    enabled = e.payload.decor;
  });
  void emit(SETTINGS_REQUEST_EVENT);

  const frame = (now: number) => {
    const visible = enabled && SCENES.includes(scene);
    if (visible !== shown) {
      shown = visible;
      void (visible ? win.show() : win.hide());
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (visible) draw(notch, now / 1000);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

function sprite(name: string, cx: number, bottom: number, flip = false, size = U) {
  const img = render(name, size, flip);
  ctx.drawImage(img, Math.round(cx - img.width / 2), Math.round(bottom - img.height));
}

// x0..x1 is the notch itself (invisible hardware), 0..height the menu bar, below it the desktop.
function draw({ side, width, height, hang }: Notch, time: number) {
  const x0 = side, x1 = side + width;
  switch (scene) {
    case 'safari': {
      for (const x of [x0 - 14, x0 - 52, x1 + 14, x1 + 52]) drawVine(ctx, time, x, 0, 4 + Math.floor(rnd(x) * 6), U);
      sprite('bush', x0 - 25, height + 2 * U);
      sprite('bush', x1 + 25, height + 2 * U, true);
      // A parrot on a perch hanging from the right corner.
      const perchX = x1 + 60, perchY = height + 7 * U;
      ctx.fillStyle = '#2e7d32';
      ctx.fillRect(perchX + 2, 0, 2, perchY);
      ctx.fillRect(perchX + 13 * U - 4, 0, 2, perchY);
      ctx.fillStyle = '#8d5a2b';
      ctx.fillRect(perchX, perchY, 13 * U, U);
      sprite('parrot', perchX + 5 * U, perchY, true);
      break;
    }
    case 'beach':
      sprite('fronds', x0 - 30, height + 3 * U);
      sprite('fronds', x1 + 30, height + 3 * U, true);
      sprite('shell', x1 + 105, height + 3 * U);
      sprite('starfish', x0 - 100, height + 4 * U);
      break;
    case 'aquarium': {
      for (const x of [x0 - 22, x1 + 22]) drawVine(ctx, time, x, 0, 5, U, '#3fae5f', '#7ee0a0');
      for (let i = 0; i < 12; i++) {
        const left = i % 2 === 0;
        const x = (left ? x0 - 70 + rnd(i) * 60 : x1 + 10 + rnd(i) * 60) + Math.sin(time * 2 + i) * 5;
        const y = (height + hang) - ((time * (20 + rnd(i + 9) * 30) + rnd(i + 20) * (height + hang)) % (height + hang + 10));
        const size = Math.max(3, Math.round(U * (0.6 + rnd(i + 40))));
        ctx.fillStyle = 'rgba(216,243,255,0.6)';
        ctx.fillRect(Math.round(x), Math.round(y), size, size);
      }
      break;
    }
    case 'halloween':
      for (const [x, phase] of [[x0 - 40, 0], [x1 + 40, 2]] as const) { // spiders hang from the menu bar
        const length = height + 25 + Math.sin(time * 1.3 + phase) * 8;
        ctx.strokeStyle = 'rgba(110,110,135,0.9)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, length);
        ctx.stroke();
        ctx.fillStyle = '#1b1f2e';
        ctx.fillRect(Math.round(x - U), Math.round(length), U * 2, U * 1.5);
        ctx.fillRect(Math.round(x - U * 2), Math.round(length + 2), U * 4, 2);
      }
      sprite('pumpkinProp', x0 - 70, height + 4 * U);
      sprite('grave', x1 + 70, height + 3 * U);
      break;
    case 'christmas': {
      const colors = ['#ff4d4d', '#ffd400', '#4dd2ff', '#7cdb3c', '#ff7eb6'];
      for (let i = 0; i < 16; i++) { // bulbs along the bottom of the menu bar either side of the notch
        const x = i < 8 ? x0 - 12 - i * 16 : x1 + 12 + (i - 8) * 16;
        const on = (Math.floor(time * 1.5) + i) % 3 !== 0;
        ctx.fillStyle = on ? colors[i % colors.length] : 'rgba(60,60,70,0.7)';
        ctx.fillRect(Math.round(x), Math.round(height - 4 + Math.sin(i * 1.7) * 2), U, U * 1.4);
      }
      sprite('presentR', x0 - 30, height + 4 * U);
      sprite('presentB', x1 + 30, height + 4 * U);
      break;
    }
    case 'easter':
      sprite('eggA', x0 - 25, height + 4 * U);
      sprite('tulip', x0 - 60, height + 5 * U);
      sprite('eggB', x1 + 25, height + 4 * U);
      sprite('tulip', x1 + 60, height + 5 * U);
      break;
    case 'winter':
      // Outlined so the white shows on a light menu bar too.
      ctx.fillStyle = '#7f9fcf';
      ctx.fillRect(x0 - 91, height - 4, 92, 6);
      ctx.fillRect(x1 - 1, height - 4, 92, 6);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x0 - 90, height - 3, 90, 4);
      ctx.fillRect(x1, height - 3, 90, 4);
      for (const outline of [true, false]) {
        for (let i = 0; i < 24; i++) {
          const x = i < 12 ? x0 - 88 + i * 7 : x1 + 4 + (i - 12) * 7;
          const length = 8 + rnd(i) * 22;
          const grow = outline ? 1 : 0;
          ctx.fillStyle = outline ? '#7f9fcf' : '#e6f4ff';
          ctx.fillRect(x - grow, height + 1, 4 + 2 * grow, length * 0.6 + grow);
          ctx.fillRect(x + 1 - grow, height + 1 + length * 0.6, 2 + 2 * grow, length * 0.4 + grow);
        }
      }
      break;
  }
}

void main();
