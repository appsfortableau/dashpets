// Desktop pets: a transparent, click-through window. Rust polls the global cursor and emits "cursor";
// we hit-test the pets and only catch the mouse while it is over one.
import '../styles/app.css';
import '@/utils/primitives';
import { invoke } from '@tauri-apps/api/core';
import { emit, listen } from '@tauri-apps/api/event';
import { defaultWindowIcon } from '@tauri-apps/api/app';
import { TrayIcon } from '@tauri-apps/api/tray';
import { Window, getCurrentWindow } from '@tauri-apps/api/window';
import { Egg, families, petTypes } from '@/petTypes';
import { PetState, PetType, Pet, Vec2 } from '@/types/pet';
import { world, hitTest, groundY, freeRoam, rand, dist } from '@/game/state';
import { updatePets, updateBall, updateTreats, onBallThrown, dropTreat, goIdle, setState, emote, doTrick, takeControl, releaseControl } from '@/game/pets';
import { detectStroke, releaseVelocity, PointerSample } from '@/game/input';
import { drawFrame } from '@/game/draw';
import { spawn, updateParticles, play } from '@/game/effects';
import { buildMenu, buildOfferMenu, CompanionMenu } from './menu';
import { REMINDERS, categoryOf, pickQuip } from './clippy';
import * as pal from './companion';
import { Companion, HATCH_SECONDS, catchUp, loadCompanion, messes, moodOf, needMessage, newCompanion, saveCompanion, stageOf, stageScale, tick } from './companion';
import { drawCompanionExtras } from './companion-hud';
import { CHAT_STATE_EVENT, CHAT_TARGET_EVENT, ChatState, DesktopSettings, SETTINGS_EVENT, SETTINGS_PATCH_EVENT, SETTINGS_REQUEST_EVENT, loadSettings, saveSettings } from './settings';
import { voiceOf } from './voices';
import { drawDecor } from './decor';
import { drawDisco } from './disco';
import { drawPlayerHighlight } from './highlight';
import './seasonal'; // registers the seasonal pets before anything reads the pet types
import { seasonFor } from './seasonal';
import { resolveTypeKey, scenarios } from './scenarios';
import { resumeMusic, setMusicTempo, setMusicTrack, setMusicVolume, startMusic, stopMusic } from './music';

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
world.canvas = canvas;
world.ctx = canvas.getContext('2d')!;
world.transparent = true;
world.settings.sceneSettings.dayNight = true; // pets get sleepy at night (the tint is skipped on the desktop)
world.backdrop = () => { if (settings.decor) drawDecor(); };
world.settings.sceneSettings.theme = 'plain';

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  world.ctx.imageSmoothingEnabled = false;
}
resize();
window.addEventListener('resize', resize);

// ---------------------------------------------------------------- pets

const imageCache: Record<string, HTMLImageElement> = {};
function loadImage(asset: string, src: string) {
  const path = `assets/${asset}/${src}`;
  return (imageCache[path] ??= Object.assign(new Image(), { src: path }));
}

let petCounter = 0;
let companion: Companion | null = null; // the Tamagotchi's needs, when companion mode is on
let companionPet: Pet | null = null;
let companionReady = false; // set once startup is done

function loadSprites(type: PetType) {
  return Object.fromEntries(
    Object.entries(type.sprites).map(([state, list]) => [state, list.map(src => loadImage(type.asset, src))])
  ) as Record<PetState, HTMLImageElement[]>;
}
function createPet(typeKey: string): Pet {
  const type = petTypes[typeKey] ?? Egg;
  const images = loadSprites(type);
  const pet = {
    key: `${typeKey}#${++petCounter}`, label: type.label, tupleId: 0, dataPoint: {}, group: '',
    typeKey, type, images, currentImage: images.walk[0],
    position: { x: rand(60, canvas.width - 60), y: 0 }, velocity: { x: 0, y: 0 },
    dimensions: { x: 0, y: 0 },
    facing: Math.random() < 0.5 ? 1 : -1, wanderAngle: rand(0, Math.PI * 2),
    state: 'walk', stateTime: 0, stateDuration: rand(1, 4), intent: 'idle', goal: null,
    animationFrame: 0, animationTimer: 0, bobPhase: rand(0, 10),
    hover: false, selected: false, eggCompletion: 1, sizeScalar: 0.5, mood: 0,
    dragged: false, airborne: false, fallVelocity: { x: 0, y: 0 }, tilt: 0, squash: 0, trick: null,
    carryingBall: false, lastGreet: world.time + rand(0, 15), stroke: { lastX: 0, dir: 0, changes: 0, t: 0 },
    tooltip: '', tooltipTimer: 0, tooltipCooldown: rand(3, 15), emote: null,
  } as Pet;
  sizePet(pet);
  // Swimmers and followers use the whole screen; everyone else stands on the ground line.
  pet.position.y = (freeRoam() || pet.type.canFly) && !pet.type.floor ? rand(pet.dimensions.y + 10, canvas.height) : groundY();
  return pet;
}

function sizePet(pet: Pet) {
  const size = settings.petSize * (pet === companionPet && companion ? stageScale(companion) : 1); // the companion grows up
  pet.dimensions = { x: size * pet.type.aspectRatio.x, y: size * pet.type.aspectRatio.y };
}

function saveRoster() {
  updateSettings({ roster: world.pets.filter(p => p !== companionPet).map(p => p.typeKey) });
}

function addPet(family: string) {
  const variants = families[family].variants;
  const pet = createPet(variants[Math.floor(Math.random() * variants.length)]);
  world.pets.push(pet);
  spawn('dust', pet.position.x, pet.position.y, 8);
  play('poof');
  saveRoster();
}

function applyScenario(requested: string) {
  const id = requested === 'seasonal' ? seasonFor() ?? 'classic' : requested; // by today's date
  const scenario = scenarios.find(s => s.id === id);
  if (!scenario) return;
  const typeKeys = scenario.pets(world.pets.filter(p => p !== companionPet).map(p => p.typeKey)).map(resolveTypeKey);
  for (const pet of world.pets) spawn('dust', pet.position.x, pet.position.y - pet.dimensions.y / 2, 8);
  dragging = null;
  stopPlay();
  world.settings.sceneSettings.theme = scenario.theme;
  world.pets = [...typeKeys.map(createPet), ...(companionPet && world.pets.includes(companionPet) ? [companionPet] : [])]; // the companion stays
  for (const pet of world.pets) spawn('dust', pet.position.x, pet.position.y - pet.dimensions.y / 2, 8);
  updateSettings({ roster: typeKeys, scene: scenario.theme });
  play('jingle');
}

function removePet(pet: Pet) {
  spawn('dust', pet.position.x, pet.position.y - pet.dimensions.y / 2, 10);
  play('poof');
  if (pet === player) stopPlay();
  world.pets = world.pets.filter(p => p !== pet);
  saveRoster();
}

// ---------------------------------------------------------------- settings

// Discode mode (the `monster` setting): energy x10 plus the disco. A checkbox in the settings window and in the menu.
const MONSTER_ENERGY = 10;
let monsterShown = false;

let settings = loadSettings();

// The one way to change settings: merge, save, apply, and tell the other windows and the tray.
function updateSettings(patch: Partial<DesktopSettings>) {
  settings = { ...settings, ...patch };
  saveSettings(settings);
  applySettings();
  void emit(SETTINGS_EVENT, settings);
  void refreshTray();
}

function applySettings() {
  world.settings.behaviorSettings.energy = settings.energy * (settings.monster ? MONSTER_ENERGY : 1);
  world.settings.behaviorSettings.enableSound = settings.sound;
  world.settings.displaySettings.enableTooltips = settings.tooltips;
  world.settings.displaySettings.petSizePixels = settings.petSize;
  world.pets.forEach(sizePet);
  if (companionReady) syncCompanionMode();
  if (settings.monster && !monsterShown) {
    world.pets.forEach(pet => emote(pet, '⚡'));
    play('disco');
  }
  monsterShown = settings.monster;

  setMusicTrack(settings.track);
  setMusicVolume(settings.musicVolume);
  setMusicTempo(settings.monster ? 1.5 : 1); // Discode mode speeds the music up too
  if (settings.music) startMusic(); else stopMusic();
}
applySettings();
listen<Partial<DesktopSettings>>(SETTINGS_PATCH_EVENT, e => updateSettings(e.payload));
listen(SETTINGS_REQUEST_EVENT, () => void emit(SETTINGS_EVENT, settings));
world.settings.sceneSettings.theme = settings.scene;
world.pets = settings.roster.map(createPet);

// ---------------------------------------------------------------- modes

let paused = false;
let following = false;
// Followers and the player use the whole screen height; otherwise pets stand on the ground line.
const roaming = () => following || player !== null;
function syncRoam() {
  const was = world.settings.displaySettings.enableYAxis;
  world.settings.displaySettings.enableYAxis = roaming();
  if (was && !roaming()) {
    for (const pet of world.pets) if (pet.intent !== 'player') pet.airborne = true; // fall back to the ground line
  }
}

function setFollowing(on: boolean) {
  following = on;
  if (!on) for (const pet of world.pets) if (pet.intent === 'follow') goIdle(pet, 'walk');
  syncRoam();
}

// ---------------------------------------------------------------- game mode

let player: Pet | null = null;
let focused = true; // does the window have the keyboard?

function clearControls() {
  Object.assign(world.controls, { left: false, right: false, up: false, down: false, run: false });
}

function startPlay(pet: Pet) {
  if (player) releaseControl(player);
  player = pet;
  world.playerKey = pet.key;
  takeControl(pet);
  clearControls();
  syncRoam();
  focused = true;
  void win.setFocus(); // the window is click-through and has no Dock icon, so ask for the keyboard
  window.focus();
}

function stopPlay() {
  if (!player) return;
  releaseControl(player);
  player = null;
  world.playerKey = null;
  clearControls();
  syncRoam();
}

const SOUNDS: Record<string, string> = { dog: 'Woof!', cat: 'Meow!', vizzy: 'Vizzy!', fish: 'Blub!', rat: 'Squeak!', guineapig: 'Wheek!', shark: '...' };
const DIRECTIONS: Record<string, 'left' | 'right' | 'up' | 'down'> = {
  ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right', ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down',
};

window.addEventListener('keydown', e => {
  if (!player) return;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  world.controls.run = e.shiftKey;
  if (key === 'Escape') {
    stopPlay();
    void refreshTray();
  } else if (DIRECTIONS[key]) {
    world.controls[DIRECTIONS[key]] = true;
  } else if (key === ' ' && !e.repeat) {
    if (!player.trick) player.trick = { kind: 'jump', t: 0 };
    play('boing');
  } else if (key === 't' && !e.repeat) {
    doTrick(player);
  } else if (key === 'b' && !e.repeat) {
    player.tooltip = SOUNDS[player.type.family] ?? 'Hi!';
    play(voiceOf(player.type.family));
    player.tooltipTimer = 0;
    player.tooltipCooldown = 1.5;
    emote(player, '💬');
  } else {
    return;
  }
  e.preventDefault();
});
window.addEventListener('keyup', e => {
  const dir = DIRECTIONS[e.key.length === 1 ? e.key.toLowerCase() : e.key];
  if (dir) world.controls[dir] = false;
  world.controls.run = e.shiftKey;
});
window.addEventListener('blur', () => {
  focused = false;
  clearControls(); // keys released while we weren't looking would stay stuck
});
window.addEventListener('focus', () => (focused = true));

// ---------------------------------------------------------------- menu + tray

async function openChat(pet: Pet, context?: string) {
  const win = await Window.getByLabel('chat');
  await win?.show();
  await win?.setFocus();
  void emit(CHAT_TARGET_EVENT, { key: pet.key, label: pet.label, species: pet.type.label, context });
}

// The chat window tells us when "its" pet is thinking or has answered, so the pet reacts on screen.
listen<ChatState>(CHAT_STATE_EVENT, ({ payload }) => {
  const pet = world.pets.find(p => p.key === payload.key);
  if (!pet) return;
  if (payload.state === 'thinking') {
    emote(pet, '💭');
    return;
  }
  const firstSentence = (payload.text ?? '').split(/(?<=[.!?])\s/)[0];
  Object.assign(pet, { tooltip: firstSentence.slice(0, 80), tooltipTimer: 0, tooltipCooldown: 5 });
  emote(pet, '💬');
  play('ping');
});

async function openSettings() {
  const win = await Window.getByLabel('settings');
  await win?.show();
  await win?.setFocus();
}

const menuActions = (pet?: Pet) => ({
  clippy: settings.clippy,
  toggleClippy: () => updateSettings({ clippy: !settings.clippy }),
  companion: pet && pet === companionPet && companion && stageOf(companion) !== 'egg' ? companionMenu(companion, pet) : undefined,
  companionMode: settings.companionMode,
  toggleCompanionMode: () => updateSettings({ companionMode: !settings.companionMode }),
  chat: pet ? { label: pet.label, enabled: settings.aiEnabled, run: () => (settings.aiEnabled ? void openChat(pet) : void openSettings()) } : undefined,
  treat: () => giveTreat(pet),
  ball: () => throwBall(pet),
  add: addPet,
  scenario: applyScenario,
  remove: pet && pet !== companionPet ? { label: pet.label, run: () => removePet(pet) } : undefined,
  following,
  toggleFollow: () => { setFollowing(!following); void refreshTray(); },
  music: settings.music,
  track: settings.track,
  setTrack: (track: string) => {
    updateSettings({ track, music: true });
  },
  toggleMusic: () => {
    updateSettings({ music: !settings.music });
  },
  decor: settings.decor,
  toggleDecor: () => updateSettings({ decor: !settings.decor }),
  monster: settings.monster,
  toggleMonster: () => {
    updateSettings({ monster: !settings.monster });
  },
  playing: player !== null,
  play: pet && pet !== player ? { label: pet.label, run: () => startPlay(pet) } : undefined,
  stopPlay: player ? () => { stopPlay(); void refreshTray(); } : undefined,
  paused,
  togglePause: () => { paused = !paused; void refreshTray(); },
  openSettings,
  quit: () => void invoke('quit'),
});

let tray: TrayIcon | null = null;
async function refreshTray() {
  await tray?.setMenu(await buildMenu(menuActions()));
}
(async () => {
  tray = await TrayIcon.new({
    icon: (await defaultWindowIcon()) ?? undefined,
    tooltip: 'DashPets',
    menu: await buildMenu(menuActions()),
    showMenuOnLeftClick: true,
  });
})();

canvas.addEventListener('contextmenu', async e => {
  e.preventDefault();
  const pet = hitTest({ x: e.clientX, y: e.clientY }) ?? undefined;
  await (await buildMenu(menuActions(pet))).popup();
});

// ---------------------------------------------------------------- click-through + drag

const win = getCurrentWindow();
let ignoring = true;
let dragging: Pet | null = null;
function setIgnore(ignore: boolean) {
  if (ignore === ignoring) return;
  ignoring = ignore;
  win.setIgnoreCursorEvents(ignore);
}

listen<Vec2>('cursor', ({ payload: p }) => {
  if (!world.pointer || dist(p, world.pointer) > 2) lastActivity = performance.now();
  world.pointer = p;
  if (press) return; // keep the mouse while a pet is pressed or held
  const pet = hitTest(p);
  world.pets.forEach(x => (x.hover = x === pet));
  setIgnore(!pet);
});

// A press becomes a drag once the pointer moves; without moving it is a click (a poke).
type Press = { pet: Pet, start: Vec2, history: PointerSample[] };
let press: Press | null = null;
const at = (e: MouseEvent): Vec2 => ({ x: e.clientX, y: e.clientY });

canvas.addEventListener('pointerdown', e => {
  resumeMusic();
  if (e.button !== 0) return;
  const pet = hitTest(at(e));
  if (!pet) return;
  press = { pet, start: at(e), history: [{ p: at(e), t: performance.now() }] };
  if (pet === player) void win.setFocus(); // clicking your pet takes the keyboard back
  canvas.setPointerCapture(e.pointerId);
});

canvas.addEventListener('pointermove', e => {
  const p = at(e);
  if (!press) {
    const pet = hitTest(p);
    if (pet) detectStroke(pet, p); // rubbing back and forth pets it
    return;
  }
  press.history.push({ p, t: performance.now() });
  if (press.history.length > 20) press.history.shift();
  if (!dragging && dist(p, press.start) > 6) {
    dragging = press.pet;
    dragging.dragged = true;
    dragging.carryingBall = false;
    if (dragging !== player) dragging.intent = 'idle';
    emote(dragging, '😲');
  }
  if (dragging) dragging.position = { x: p.x, y: p.y + dragging.dimensions.y * 0.85 }; // held by the scruff
});

canvas.addEventListener('pointerup', () => {
  if (!press) return;
  const { pet, history } = press;
  press = null;
  if (dragging) {
    dragging.dragged = false;
    dragging.airborne = true; // tossed, then falls back down
    dragging.fallVelocity = releaseVelocity(history);
    dragging.fallVelocity.y = Math.min(dragging.fallVelocity.y, 0) * 0.3;
    dragging.fallVelocity.x *= 0.3;
    dragging = null;
  } else {
    poke(pet);
  }
});

canvas.addEventListener('dblclick', e => {
  const pet = hitTest(at(e));
  if (pet) {
    doTrick(pet);
    play('whoosh');
  }
});

function poke(pet: Pet) {
  if (offer && offer.pet === pet && Date.now() < offer.until) { // it just offered help: this click is the answer
    void showOffer(offer);
    return;
  }
  if (pet.state === 'sleep') goIdle(pet, 'sit', 2);
  pet.squash = 0.6;
  emote(pet, '❗');
  play('poke');
}

// ---------------------------------------------------------------- treats and ball
// The window ignores the mouse over empty desktop, so these come from the menu instead.

function giveTreat(pet?: Pet) {
  const spot = pet
    ? { x: pet.position.x + pet.facing * pet.dimensions.x, y: pet.position.y - pet.dimensions.y * 1.5 }
    : { x: rand(80, canvas.width - 80), y: 60 };
  dropTreat(spot);
  play('plop');
}

function throwBall(pet?: Pet) {
  const dir = Math.random() < 0.5 ? -1 : 1;
  world.pets.forEach(p => (p.carryingBall = false));
  world.ball = pet
    ? { position: { x: pet.position.x, y: pet.position.y - pet.dimensions.y }, velocity: { x: dir * rand(350, 700), y: -rand(500, 800) }, frozen: false }
    : { position: { x: rand(80, canvas.width - 80), y: 60 }, velocity: { x: dir * rand(350, 700), y: 0 }, frozen: false };
  ballRest = 0;
  play('throw');
  onBallThrown(); // the nearest pets run after it, and the one that catches it brings it to your cursor
}

// ---------------------------------------------------------------- idle: pets nap when you are away

let lastActivity = performance.now();
let asleep = false;
let ballRest = 0;

function sleepAll() {
  asleep = true;
  for (const pet of world.pets) {
    if (pet.eggCompletion < 1 || pet === player) continue;
    goIdle(pet, 'sleep', 3600);
    emote(pet, '💤');
  }
}

function wakeAll() {
  asleep = false;
  for (const pet of world.pets) {
    if (pet.state !== 'sleep') continue;
    goIdle(pet, 'sit', 2);
    emote(pet, '🥱');
  }
  play('wake');
  const greeter = world.pets[Math.floor(Math.random() * world.pets.length)];
  if (greeter) Object.assign(greeter, { tooltip: 'Welcome back!', tooltipTimer: 0, tooltipCooldown: 3 });
}

// ---------------------------------------------------------------- Clippy: tips and reminders
// A pet comments on the app in front (only its name is known) and sends gentle reminders.

type Offer = { pet: Pet, app: string, until: number };
let offer: Offer | null = null;
let lastApp = '';
let lastSpokeAt = 0;
let lastQuipAt = 0;
const categoryQuipAt = new Map<string, number>();
const reminderAt = new Map<string, number>(REMINDERS.map(r => [r.id, Date.now()]));

// The companion speaks when there is one; otherwise any awake pet.
function speaker(): Pet | null {
  const awake = (p: Pet) => p.eggCompletion >= 1 && p.intent !== 'leave' && p.state !== 'sleep';
  if (companionPet && world.pets.includes(companionPet) && awake(companionPet)) return companionPet;
  const pets = world.pets.filter(awake);
  return pets.length ? pets[Math.floor(Math.random() * pets.length)] : null;
}

function tell(pet: Pet, text: string, offerFor?: string) {
  Object.assign(pet, { tooltip: text, tooltipTimer: 0, tooltipCooldown: 8 });
  emote(pet, '💡');
  lastSpokeAt = Date.now();
  if (offerFor) offer = { pet, app: offerFor, until: Date.now() + 20_000 };
}

async function showOffer(o: Offer) {
  offer = null;
  const menu = await buildOfferMenu({
    app: o.app,
    chatReady: settings.aiEnabled,
    chat: () => (settings.aiEnabled
      ? void openChat(o.pet, `The user is currently using ${o.app}. You just offered to help them with it.`)
      : void openSettings()),
    mute: () => updateSettings({ clippyMuted: [...settings.clippyMuted, o.app] }),
  });
  await menu.popup();
}

async function clippyTick() {
  if (!settings.clippy || paused || asleep || performance.now() - lastActivity > 60_000) return; // only while you are at it
  const now = Date.now();
  const app = await invoke<string | null>('frontmost_app').catch(() => null);
  const category = app ? categoryOf(app) : null;
  if (category === 'call' || now - lastSpokeAt < 10_000) return; // never interrupt a call or talk over ourselves

  if (settings.clippyReminders) {
    const due = REMINDERS.find(r => now - (reminderAt.get(r.id) ?? now) >= r.everyMinutes * 60_000);
    const pet = due && speaker();
    if (due && pet) {
      reminderAt.set(due.id, now);
      tell(pet, due.text);
      return;
    }
  }

  if (!app || app === lastApp) return;
  lastApp = app;
  if (!category || settings.clippyMuted.includes(app)) return;
  if (now - lastQuipAt < 4 * 60_000 || now - (categoryQuipAt.get(category) ?? 0) < 15 * 60_000) return;
  const pet = speaker();
  const quip = pickQuip(category);
  if (!pet || !quip) return;
  lastQuipAt = now;
  categoryQuipAt.set(category, now);
  tell(pet, quip.text, quip.offer ? app : undefined);
}
setInterval(() => void clippyTick(), 4000);

// ---------------------------------------------------------------- companion (Tamagotchi)

const AWAY_MS = 20 * 60 * 1000;
let companionClock = 0; // seconds since the last needs tick
let companionSaveClock = 0;
let companionSpeechClock = 20;

const say = (pet: Pet, text: string) => Object.assign(pet, { tooltip: text, tooltipTimer: 0, tooltipCooldown: 4 });

function morphPet(pet: Pet, typeKey: string) {
  const type = petTypes[typeKey] ?? Egg;
  const images = loadSprites(type);
  Object.assign(pet, { typeKey, type, images, currentImage: images.walk[0], animationFrame: 0 });
}

// Keep the pet in step with the needs: hatching, growing, mood and sleep.
function applyCompanion(pet: Pet, c: Companion) {
  if (stageOf(c) === 'egg') {
    pet.eggCompletion = Math.min(0.99, c.age / HATCH_SECONDS);
  } else {
    if (pet.eggCompletion < 1) {
      pet.eggCompletion = 1;
      morphPet(pet, c.typeKey);
      spawn('confetti', pet.position.x, pet.position.y - pet.dimensions.y, 30);
      emote(pet, '🐣');
      play('hatch');
      say(pet, 'Hello world!');
      pet.squash = 1;
      goIdle(pet, 'sit', 2.5);
    }
    pet.mood = moodOf(c);
    if (pet.intent !== 'player' && pet.intent !== 'leave') {
      if (c.sleeping && pet.state !== 'sleep') goIdle(pet, 'sleep', 3600);
      else if (!c.sleeping && pet.state === 'sleep' && pet.intent === 'idle') {
        goIdle(pet, 'sit', 2);
        emote(pet, '🥱');
      }
    }
  }
  sizePet(pet);
}

function spawnCompanion(entering = false) {
  const c = companion!;
  const pet = createPet(stageOf(c) === 'egg' ? 'egg' : c.typeKey);
  pet.label = 'Vizzy';
  companionPet = pet;
  applyCompanion(pet, c);
  if (entering) { // walks back in from the nearest edge
    const fromLeft = Math.random() < 0.5;
    pet.position.x = fromLeft ? -pet.dimensions.x : canvas.width + pet.dimensions.x;
    pet.intent = 'enter';
    pet.goal = { x: rand(canvas.width * 0.15, canvas.width * 0.85), y: pet.position.y };
    setState(pet, 'walk', 30);
  } else {
    spawn('dust', pet.position.x, pet.position.y, 8);
  }
  world.pets.push(pet);
  return pet;
}

function startCompanion() {
  companion = loadCompanion() ?? newCompanion();
  catchUp(companion, Date.now(), settings.companionSpeed);
  if (companion.awayUntil === 0) spawnCompanion();
  saveCompanion(companion);
  void refreshTray();
}

function stopCompanion() {
  if (!companion) return;
  saveCompanion(companion);
  const pet = companionPet;
  companion = null;
  companionPet = null;
  if (pet && pet.eggCompletion < 1) world.pets = world.pets.filter(p => p !== pet); // an unhatched egg just goes
  else if (pet) { pet.mood = 0; sizePet(pet); } // otherwise it stays on as an ordinary pet
}

function syncCompanionMode() {
  if (settings.companionMode && !companion) startCompanion();
  else if (!settings.companionMode && companion) stopCompanion();
}

function leaveHome() {
  const c = companion!;
  c.awayUntil = Date.now() + AWAY_MS / settings.companionSpeed;
  c.neglect = 0;
  const pet = companionPet;
  if (pet) {
    pet.intent = 'leave';
    pet.carryingBall = false;
    pet.goal = { x: pet.position.x > canvas.width / 2 ? canvas.width + pet.dimensions.x * 2 : -pet.dimensions.x * 2, y: pet.position.y };
    emote(pet, '😤');
    play('sad');
    say(pet, "I'm leaving!");
  }
  saveCompanion(c);
}

function returnHome() {
  const c = companion!;
  Object.assign(c, { awayUntil: 0, full: 10, happy: 15, sleeping: false, sick: false, sickTimer: 0 });
  const pet = spawnCompanion(true);
  emote(pet, '😤');
  say(pet, 'Where were you?!');
  saveCompanion(c);
}

function companionTick(dt: number) {
  const c = companion;
  if (!c) return;
  if (c.awayUntil) {
    if (Date.now() >= c.awayUntil) returnHome();
    return;
  }
  if (companionPet && !world.pets.includes(companionPet)) { // it has walked off screen
    companionPet = null;
    return;
  }
  companionClock += dt;
  if (companionClock < 1) return;
  const seconds = companionClock;
  companionClock = 0;

  const runAway = tick(c, seconds * settings.companionSpeed);
  if (companionPet) applyCompanion(companionPet, c);
  if (runAway) {
    leaveHome();
    return;
  }
  companionSpeechClock -= seconds;
  if (companionSpeechClock <= 0 && companionPet) {
    companionSpeechClock = 45 + rand(0, 30);
    const need = needMessage(c);
    if (need) say(companionPet, need);
  }
  companionSaveClock += seconds;
  if (companionSaveClock >= 30) {
    companionSaveClock = 0;
    saveCompanion(c);
  }
}

function companionMenu(c: Companion, pet: Pet): CompanionMenu {
  const act = (action: (c: Companion) => string, after?: () => void) => () => {
    say(pet, action(c));
    after?.();
    applyCompanion(pet, c);
    saveCompanion(c);
    void refreshTray();
  };
  const pct = (v: number) => `${Math.round(v)}%`;
  return {
    status: `${stageOf(c)[0].toUpperCase() + stageOf(c).slice(1)} · 🍖 ${pct(c.full)}  ❤️ ${pct(c.happy)}  ⚡ ${pct(c.energy)}  🧼 ${pct(c.clean)}${c.sick ? ' 🤒' : ''}`,
    sleeping: c.sleeping,
    sick: c.sick,
    messes: messes(c),
    feed: act(pal.feed, () => { play('munch'); emote(pet, '😋'); spawn('heart', pet.position.x, pet.position.y - pet.dimensions.y, 3); }),
    play: act(pal.play, () => { if (!c.sleeping && c.energy >= 15) { doTrick(pet); play('happy'); } }),
    clean: act(pal.clean),
    medicine: act(pal.medicine, () => play('love')),
    toggleSleep: act(() => { c.sleeping = !c.sleeping; return c.sleeping ? 'Zzz…' : 'Good morning! ☀️'; }),
  };
}

// ---------------------------------------------------------------- loop

const spoken = new WeakMap<Pet, string>();
let lastVoiceAt = 0;
let last = performance.now();
function loop(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!paused) {
    world.time += dt;
    if (following) {
      for (const pet of world.pets) if (pet.intent === 'idle' && !pet.dragged && !pet.airborne) pet.intent = 'follow';
    }
    // Disco: now and then someone busts a move.
    if (settings.monster && world.pets.length > 0 && Math.random() < dt * 0.5) {
      doTrick(world.pets[Math.floor(Math.random() * world.pets.length)]);
    }
    // A pet that starts speaking makes its own sound (at most one every 0.4 s).
    for (const pet of world.pets) {
      if (pet.tooltip && spoken.get(pet) !== pet.tooltip) {
        spoken.set(pet, pet.tooltip);
        if (now - lastVoiceAt > 400) {
          lastVoiceAt = now;
          play(voiceOf(pet.type.family));
        }
      } else if (!pet.tooltip) spoken.delete(pet);
    }
    companionTick(dt);
    updatePets(dt);
    updateBall(dt);
    updateTreats(dt);
    updateParticles(dt);
    // Pets that have walked off screen (the companion, when it runs away) are gone.
    world.pets = world.pets.filter(p => p.intent !== 'leave' || (p.position.x > -p.dimensions.x && p.position.x < canvas.width + p.dimensions.x));

    // A ball left lying around disappears after a while.
    ballRest = world.ball?.frozen && !world.pets.some(p => p.carryingBall) ? ballRest + dt : 0;
    if (ballRest > 15) world.ball = null;

    const idleFor = now - lastActivity;
    if (settings.sleepWhenIdle && !asleep && !player && idleFor > 120_000) sleepAll();
    else if (asleep && idleFor < 1_000) wakeAll();
  }
  drawFrame();
  if (settings.monster && !paused) drawDisco();
  if (companion) drawCompanionExtras(companion, companionPet);
  if (player) drawPlayerHighlight(player, focused);
  companionReady = true;
syncCompanionMode();
requestAnimationFrame(loop);
}
companionReady = true;
syncCompanionMode();
requestAnimationFrame(loop);
