// 8-bit music, synthesized live: square lead, triangle bass, sine kick and noise hats.
// Original loops plus public-domain classics. Not Nintendo/Game Freak tunes: those are copyrighted.
//
// A track is a grid of steps. Lead tokens: a note ('C5', 'G#4'), '-' for a rest, '~' to hold the
// previous note one more step. A step lasts 60 / bpm / 2 seconds.
type Track = {
  id: string,
  label: string,
  bpm: number,
  lead: string[],
  bass: (number | null)[], // midi notes, same length as lead
  drums: boolean,
  accelerate?: boolean, // gets faster every loop
};

const split = (s: string) => s.trim().split(/\s+/);
// One chord root per bar; the pattern (semitones above the root, per step) repeats for every bar.
const bassLine = (roots: number[], pattern: (number | null)[]) => roots.flatMap(r => pattern.map(p => (p === null ? null : r + p)));
const bounce = [0, null, 12, null, 7, null, 12, null];
const drive = [0, 0, 12, 0, 0, 0, 12, 0];
const gentle = [0, null, null, null, 7, null, null, null];
const gentle6 = [0, null, 7, null, 12, null];

const SEMITONES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midiOf = (name: string) => (Number(name.slice(-1)) + 1) * 12 + SEMITONES[name[0]] + (name[1] === '#' ? 1 : 0);
const freqOf = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

const mountainKing = split('B3 C#4 D4 E4 F#4 D4 F#4 ~ - F4 C#4 F4 ~ - B3 C#4 D4 E4 F#4 D4 F#4 B4 A#4 F#4 D4 F#4 A#4 ~ - -');

export const tracks: Track[] = [
  {
    id: 'adventure', label: 'Adventure', bpm: 140, drums: true,
    lead: split(
      'C5 E5 G5 E5 C5 E5 G5 -  A4 C5 E5 C5 A4 C5 E5 -  F4 A4 C5 A4 F4 A4 C5 F5  G4 B4 D5 G5 F5 D5 B4 -  ' +
      'G5 - E5 - C5 - E5 G5  A5 - E5 - C5 - E5 A5  A5 - F5 - C5 - F5 A5  G5 - D5 B4 D5 G5 - -'),
    bass: bassLine([48, 45, 41, 43, 48, 45, 41, 43], bounce),
  },
  {
    id: 'battle', label: 'Battle', bpm: 168, drums: true,
    lead: split(
      'A4 - A4 C5 E5 - D5 C5  F4 - F4 A4 C5 - B4 A4  G4 - G4 B4 D5 - C5 B4  B4 - G#4 B4 E5 - - -  ' +
      'C5 - E5 A5 - G5 E5 C5  A4 - C5 F5 - E5 C5 A4  B4 - D5 G5 - F5 D5 B4  E5 - D5 B4 G#4 - E4 -'),
    bass: bassLine([45, 41, 43, 40, 45, 41, 43, 40], drive),
  },
  {
    id: 'elise', label: 'Für Elise (Beethoven)', bpm: 200, drums: false,
    lead: split(
      'E5 D#5 E5 D#5 E5 B4 D5 C5  A4 ~ - C4 E4 A4  B4 ~ - E4 G#4 B4  C5 ~ - E4 E5 D#5  E5 D#5 E5 B4 D5 C5  ' +
      'A4 ~ - C4 E4 A4  B4 ~ - E4 C5 B4  A4 ~ ~ ~ ~ ~  - - - - - -'),
    bass: [...Array(8).fill(null), ...bassLine([45, 40, 45, 45, 45, 40, 45, 45], gentle6)],
    // the trailing rest bar gets a root too, which is harmless
  },
  {
    id: 'ode', label: 'Ode to Joy (Beethoven)', bpm: 120, drums: false,
    lead: split(
      'E4 ~ E4 ~ F4 ~ G4 ~  G4 ~ F4 ~ E4 ~ D4 ~  C4 ~ C4 ~ D4 ~ E4 ~  E4 ~ ~ D4 D4 ~ ~ ~  ' +
      'E4 ~ E4 ~ F4 ~ G4 ~  G4 ~ F4 ~ E4 ~ D4 ~  C4 ~ C4 ~ D4 ~ E4 ~  D4 ~ ~ C4 C4 ~ ~ ~'),
    bass: bassLine([48, 48, 48, 43, 48, 48, 48, 43], gentle),
  },
  {
    id: 'mountain-king', label: 'Hall of the Mountain King (Grieg)', bpm: 100, drums: true, accelerate: true,
    lead: mountainKing,
    bass: mountainKing.map((_, i) => (i % 2 === 0 ? 47 : null)),
  },
];

let track = tracks[0];

let ctx: AudioContext | null = null;
let master: GainNode;
let noise: AudioBuffer;
let timer: number | undefined;
let step = 0;
let loop = 0;
let nextTime = 0;
let tempo = 1;
let volume = 0.5;

const speed = () => tempo * (track.accelerate ? Math.min(2.2, 1 + 0.12 * loop) : 1);
const stepSeconds = () => 60 / track.bpm / 2 / speed();

// Seconds per beat (two steps) right now, so visuals can follow the music.
export const currentBeat = () => stepSeconds() * 2;

function audio(): AudioContext {
  if (ctx) return ctx;
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = volume * 0.18;
  master.connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 0.1, ctx.sampleRate);
  noise.getChannelData(0).forEach((_, i, data) => (data[i] = Math.random() * 2 - 1));
  return ctx;
}

function tone(type: OscillatorType, freq: number, at: number, length: number, level: number) {
  const osc = audio().createOscillator();
  const gain = audio().createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(level, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(master);
  osc.start(at);
  osc.stop(at + length);
}

function playStep(i: number, at: number) {
  const len = stepSeconds();
  const note = track.lead[i];
  if (note !== '-' && note !== '~') {
    let held = 1;
    while (track.lead[i + held] === '~') held++;
    tone('square', freqOf(midiOf(note)), at, len * held * 0.9, 0.5);
  }

  const bass = track.bass[i];
  if (bass != null) tone('triangle', freqOf(bass), at, len * 1.6, 0.9);

  if (!track.drums) return;
  if (i % 2 === 0) { // kick on the beat
    const osc = audio().createOscillator();
    const gain = audio().createGain();
    osc.frequency.setValueAtTime(140, at);
    osc.frequency.exponentialRampToValueAtTime(40, at + 0.09);
    gain.gain.setValueAtTime(0.8, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.1);
    osc.connect(gain).connect(master);
    osc.start(at);
    osc.stop(at + 0.12);
  } else { // hat off the beat
    const src = audio().createBufferSource();
    const gain = audio().createGain();
    src.buffer = noise;
    gain.gain.setValueAtTime(0.25, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
    src.connect(gain).connect(master);
    src.start(at);
  }
}

// Schedule a little ahead of the audio clock so timer jitter never causes gaps.
function tick() {
  const now = audio().currentTime;
  while (nextTime < now + 0.15) {
    playStep(step, nextTime);
    nextTime += stepSeconds();
    step = (step + 1) % track.lead.length;
    if (step === 0) loop++;
  }
}

export function startMusic() {
  if (timer !== undefined) return;
  void audio().resume();
  nextTime = audio().currentTime + 0.1;
  timer = window.setInterval(tick, 25);
}

export function stopMusic() {
  if (timer === undefined) return;
  window.clearInterval(timer);
  timer = undefined;
}

export function setMusicTrack(id: string) {
  const next = tracks.find(t => t.id === id) ?? tracks[0];
  if (next === track) return;
  track = next;
  step = 0;
  loop = 0;
}

// Browsers keep audio suspended until a user gesture; call this from one.
export function resumeMusic() {
  if (timer !== undefined) void ctx?.resume();
}

export function setMusicVolume(v: number) {
  volume = v;
  if (ctx) master.gain.value = v * 0.18;
}

export function setMusicTempo(multiplier: number) {
  tempo = multiplier;
}
