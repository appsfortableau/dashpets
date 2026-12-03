import { Particle, world, rand, reduceMotion } from './state';

const CONFETTI = ['#ff0079', '#ffd400', '#00c2ff', '#7cdb3c', '#a259ff']

export function spawn(kind: Particle['kind'], x: number, y: number, count = 1) {
  if (reduceMotion() && kind !== 'heart' && kind !== 'z') return
  for (let i = 0; i < count; i++) {
    const p: Particle = { kind, x, y, vx: 0, vy: 0, life: 0, maxLife: 1, color: '#fff', size: 4 }
    switch (kind) {
      case 'heart': Object.assign(p, { vx: rand(-20, 20), vy: rand(-50, -30), maxLife: 1.4, color: '#ff4d8d', size: 2 }); break
      case 'z': Object.assign(p, { vx: rand(5, 15), vy: -18, maxLife: 2.2, color: '#5b6cff', size: rand(9, 13) }); break
      case 'dust': Object.assign(p, { vx: rand(-40, 40), vy: rand(-30, -5), maxLife: 0.5, color: '#b9a98c', size: rand(2, 5) }); break
      case 'confetti': Object.assign(p, { vx: rand(-160, 160), vy: rand(-320, -120), maxLife: 1.8, color: CONFETTI[i % CONFETTI.length], size: rand(3, 6) }); break
      case 'crumb': Object.assign(p, { vx: rand(-60, 60), vy: rand(-120, -40), maxLife: 0.7, color: '#a0612b', size: 3 }); break
      case 'rain': Object.assign(p, { vx: -40, vy: rand(500, 650), maxLife: 3, color: '#6fa8dc', size: 8 }); break
      case 'snow': Object.assign(p, { vx: rand(-15, 15), vy: rand(30, 60), maxLife: 12, color: '#ffffff', size: rand(2, 4) }); break
      case 'bubble': Object.assign(p, { vx: rand(-8, 8), vy: rand(-50, -25), maxLife: 8, color: '#d8f3ff', size: rand(2, 6) }); break
    }
    world.particles.push(p)
  }
}

export function updateParticles(dt: number) {
  const floor = world.canvas.height
  world.particles = world.particles.filter(p => {
    p.life += dt
    if (p.kind === 'confetti' || p.kind === 'crumb' || p.kind === 'dust') p.vy += 600 * dt
    if (p.kind === 'bubble') p.vx += Math.sin(world.time * 3 + p.y) * 10 * dt
    p.x += p.vx * dt
    p.y += p.vy * dt
    return p.life < p.maxLife && p.y < floor + 20 && p.y > -40
  })
}

// ---- Sound: tiny synthesized blips, off unless enabled in the settings. ----
let audio: AudioContext | null = null

type Sound = 'select' | 'love' | 'catch' | 'hatch' | 'munch' | 'boing'
const NOTES: Record<Sound, [number, number][]> = {
  select: [[660, 0.06]],
  love: [[880, 0.08], [1175, 0.1]],
  catch: [[520, 0.05], [780, 0.07]],
  hatch: [[523, 0.1], [659, 0.1], [784, 0.1], [1047, 0.2]],
  munch: [[220, 0.04], [180, 0.04], [220, 0.04]],
  boing: [[300, 0.05], [500, 0.08]],
}

export function play(sound: Sound) {
  if (!world.settings.behaviorSettings.enableSound) return
  try {
    audio ??= new AudioContext()
    let t = audio.currentTime
    for (const [freq, len] of NOTES[sound]) {
      const osc = audio.createOscillator()
      const gain = audio.createGain()
      osc.type = 'square'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.04, t)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
      osc.connect(gain).connect(audio.destination)
      osc.start(t)
      osc.stop(t + len)
      t += len
    }
  } catch {
    // Audio unavailable (e.g. blocked before a user gesture): stay silent.
  }
}
