import { Pet, Vec2 } from '@/types/pet';
import { PetsSettings } from '@/settings';
import { Ball } from '@/types/ball';

export type Particle = {
  kind: 'heart' | 'z' | 'dust' | 'confetti' | 'rain' | 'snow' | 'bubble' | 'crumb',
  x: number, y: number, vx: number, vy: number,
  life: number, maxLife: number,
  color: string,
  size: number,
}

export type Treat = { x: number, y: number, vy: number, landed: boolean }

export const world = {
  canvas: null! as HTMLCanvasElement,
  ctx: null! as CanvasRenderingContext2D,
  settings: new PetsSettings(),
  pets: [] as Pet[],
  ball: null as Ball | null,
  treats: [] as Treat[],
  particles: [] as Particle[],
  pointer: null as Vec2 | null,
  // Seconds since start; drives bobbing, twinkling, etc.
  time: 0,
  // Overall target attainment (sum size / sum target), null without a target measure.
  attainment: null as number | null,
  sizeMeasure: '',
  targetMeasure: '',
  focusKey: null as string | null,
  // Desktop pets: no scenery, the page behind the canvas is the user's screen.
  transparent: false,
  // Desktop game mode: the pet with this key is steered with the keyboard.
  playerKey: null as string | null,
  // Desktop pets draw their scene props through this, behind the pets.
  backdrop: null as (() => void) | null,
  controls: { left: false, right: false, up: false, down: false, run: false },
}

export const BALL = { damping: 0.8, gravity: 1800, friction: 0.7 } as const

export const isAquarium = () => world.settings.sceneSettings.theme === 'aquarium'

export function freeRoam(): boolean {
  return world.settings.displaySettings.enableYAxis || world.settings.sceneSettings.theme === 'aquarium'
}

export function reduceMotion(): boolean {
  return world.settings.behaviorSettings.reduceMotion || matchMedia('(prefers-reduced-motion: reduce)').matches
}

// The y the pets' feet stand on in side view.
export function groundY(): number {
  const theme = world.settings.sceneSettings.theme
  const h = world.canvas.height
  return theme === 'plain' || world.transparent ? h - 2 : h - Math.min(40, h * 0.08)
}

export function isNight(): boolean {
  if (!world.settings.sceneSettings.dayNight) return false
  const hour = new Date().getHours()
  return hour >= 21 || hour < 7
}

export function petBounds(pet: Pet) {
  return {
    x: pet.position.x - pet.dimensions.x / 2,
    y: pet.position.y - pet.dimensions.y,
    w: pet.dimensions.x,
    h: pet.dimensions.y,
  }
}

export function hitTest(p: Vec2): Pet | null {
  // Front-most pet first: pets are drawn sorted by y, so search the reverse.
  const sorted = [...world.pets].sort((a, b) => b.position.y - a.position.y)
  return sorted.find(pet => {
    if (pet.intent === 'leave') return false
    const b = petBounds(pet)
    return p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h
  }) ?? null
}

export const dist = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y)
export const rand = (min: number, max: number) => min + Math.random() * (max - min)
