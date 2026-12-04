export type Personality = {
  speed: number,
  sleepiness: number,
  playfulness: number,
  sociability: number,
}

export type PetType = {
  family: string,
  asset: string,
  label: string,
  canFly: boolean,
  aspectRatio: Vec2,
  sprites: Sprites,
  personality: Personality,
  // Scene animals only appear in these scenes. floor: stays on the ground even where others swim; canFly: moves freely in the air or water.
  themes?: import('@/settings').Theme[],
  floor?: boolean,
}

export type Vec2 = {
  y: number,
  x: number
}

export type PetState = 'walk' | 'run' | 'sit' | 'sleep'
export type Sprites = Record<PetState, SpriteList>
export type SpriteList = string[]

export type DataPointValue = { value: (boolean | string | number), formattedValue: string }
export type DataPoint = Record<string, DataPointValue>

// What the pet is currently trying to do. 'idle' = free roaming via the state machine.
export type Intent = 'idle' | 'chase' | 'fetch' | 'treat' | 'bed' | 'greet' | 'laser' | 'enter' | 'leave' | 'follow' | 'player'

export type Pet = {
  key: string,
  label: string,
  tupleId: number,
  dataPoint: DataPoint,
  typeKey: string,
  type: PetType,
  group: string,
  images: Record<PetState, HTMLImageElement[]>,
  currentImage: HTMLImageElement,

  // Bottom-centre of the pet ("feet"), not the top-left corner.
  position: Vec2,
  velocity: Vec2,
  dimensions: Vec2,
  facing: 1 | -1,
  wanderAngle: number,

  state: PetState,
  stateTime: number,
  stateDuration: number,
  intent: Intent,
  goal: Vec2 | null,
  animationFrame: number,
  animationTimer: number,
  bobPhase: number,

  hover: boolean,
  selected: boolean,
  eggCompletion: number,
  sizeScalar: number,
  mood: number,

  // Physics for drag & drop
  dragged: boolean,
  airborne: boolean,
  fallVelocity: Vec2,
  tilt: number,
  squash: number,
  trick: { kind: 'spin' | 'jump', t: number } | null,

  carryingBall: boolean,
  lastGreet: number,
  stroke: { lastX: number, dir: number, changes: number, t: number },

  tooltip: string,
  tooltipTimer: number,
  tooltipCooldown: number,
  emote: { text: string, t: number } | null,
}
