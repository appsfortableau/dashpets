import defaultMessages from '@/petMessages.json' with { type: 'json' };
import { Pet, PetState, Vec2 } from '@/types/pet';
import { removeAgg } from '@/utils/tableau/fieldName';
import { count } from '@/community'
import { BALL, world, freeRoam, isAquarium, groundY, isNight, dist, rand, reduceMotion } from './state';
import { spawn, play } from './effects';

const FRAME_DELAY: Record<PetState, number> = { walk: 0.18, run: 0.1, sit: 0.3, sleep: 0.45 }
const DURATION: Record<PetState, [number, number]> = { walk: [3, 7], run: [1.5, 3], sit: [3, 6], sleep: [6, 14] }

export function setState(pet: Pet, state: PetState, duration?: number) {
  if (pet.state !== state) {
    pet.animationFrame = 0
    pet.animationTimer = 0
  }
  pet.state = state
  pet.stateTime = 0
  pet.stateDuration = duration ?? rand(...DURATION[state])
}

export function emote(pet: Pet, text: string) {
  pet.emote = { text, t: 0 }
}

export function isEgg(pet: Pet) {
  return pet.eggCompletion < 1
}

function canAct(pet: Pet) {
  return !isEgg(pet) && !pet.selected && !pet.dragged && pet.intent !== 'leave' && pet.intent !== 'enter'
}

export function goIdle(pet: Pet, state: PetState = 'sit', duration?: number) {
  pet.intent = 'idle'
  pet.goal = null
  setState(pet, state, duration)
}

export function bedPosition(): Vec2 {
  return { x: world.canvas.width - 70, y: freeRoam() ? world.canvas.height - 20 : groundY() }
}

function pickBehaviour(pet: Pet) {
  const p = pet.type.personality
  const mood = world.settings.behaviorSettings.enableMood ? pet.mood : 0
  const options: [PetState, number][] = [
    ['walk', 1],
    ['run', 0.3 * p.playfulness * (1 + mood)],
    ['sit', 0.5],
    ['sleep', 0.6 * p.sleepiness * (isNight() ? 4 : 1) * (mood < -0.5 ? 1.5 : 1)],
  ]
  let roll = Math.random() * options.reduce((s, [, w]) => s + w, 0)
  const [next] = options.find(([, w]) => (roll -= w) <= 0) ?? options[0]
  pet.wanderAngle += rand(-2, 2)

  if (next === 'sleep' && world.settings.sceneSettings.showProps) {
    const bed = bedPosition()
    pet.intent = 'bed'
    pet.goal = { x: bed.x + rand(-25, 25), y: bed.y }
    setState(pet, 'walk', 30)
    return
  }
  setState(pet, next)
}

export function petPetted(pet: Pet) {
  count('pet')
  spawn('heart', pet.position.x, pet.position.y - pet.dimensions.y, 6)
  emote(pet, '❤️')
  play('love')
  if (!isEgg(pet)) goIdle(pet, 'sit', 3)
}

// Desktop game mode: the keyboard steers this pet instead of its own wandering.
export function takeControl(pet: Pet) {
  pet.intent = 'player'
  pet.goal = null
  pet.carryingBall = false
  setState(pet, 'sit', 9999)
  emote(pet, '🎮')
}

export function releaseControl(pet: Pet) {
  goIdle(pet, 'walk')
}

export function doTrick(pet: Pet) {
  count('trick')
  if (isEgg(pet)) {
    pet.trick = { kind: 'spin', t: 0 }
    return
  }
  pet.trick = { kind: Math.random() < 0.5 ? 'spin' : 'jump', t: 0 }
  play('boing')
  emote(pet, Math.random() < 0.5 ? '✨' : '🎉')
}

// ---------------------------------------------------------------- per-frame

export function updatePets(dt: number) {
  const centroids = groupCentroids()
  for (const pet of world.pets) updatePet(pet, dt, centroids)
  updateGreetings()
}

function groupCentroids(): Map<string, Vec2> {
  const sums = new Map<string, { x: number, y: number, n: number }>()
  for (const pet of world.pets) {
    if (!pet.group || isEgg(pet)) continue
    const s = sums.get(pet.group) ?? { x: 0, y: 0, n: 0 }
    s.x += pet.position.x; s.y += pet.position.y; s.n++
    sums.set(pet.group, s)
  }
  return new Map([...sums].map(([k, s]) => [k, { x: s.x / s.n, y: s.y / s.n }]))
}

function updatePet(pet: Pet, dt: number, centroids: Map<string, Vec2>) {
  const { width, height } = world.canvas
  // Fish and birds move freely; crabs and snails keep to the floor.
  const roam = (freeRoam() || pet.type.canFly) && !pet.type.floor
  const behaviour = world.settings.behaviorSettings

  pet.squash = Math.max(0, pet.squash - dt * 4)
  if (pet.emote && (pet.emote.t += dt) > 1.8) pet.emote = null
  if (pet.trick && (pet.trick.t += dt) > 0.7) pet.trick = null
  updateTooltip(pet, dt)
  animate(pet, dt)

  if (pet.dragged) return

  // Falling after being dropped or tossed.
  if (pet.airborne) {
    pet.fallVelocity.y += BALL.gravity * dt
    pet.position.x += pet.fallVelocity.x * dt
    pet.position.y += pet.fallVelocity.y * dt
    pet.tilt *= Math.exp(-3 * dt)
    pet.position.x = Math.min(Math.max(pet.position.x, pet.dimensions.x / 2), width - pet.dimensions.x / 2)
    const floor = roam ? Math.min(height, pet.position.y) : groundY()
    if (roam || pet.position.y >= floor) {
      pet.position.y = Math.min(pet.position.y, roam ? height : floor)
      pet.airborne = false
      pet.tilt = 0
      pet.squash = 1
      spawn('dust', pet.position.x, pet.position.y, 6)
      play('boing')
      if (!isEgg(pet) && pet.intent !== 'player') goIdle(pet, 'sit', 1.5)
    }
    return
  }

  if (isEgg(pet) || pet.selected) {
    pet.velocity = { x: 0, y: 0 }
    return
  }

  // ---- decide what we want
  if (behaviour.laserMode && world.pointer && pet.type.family === 'cat' && pet.intent === 'idle' && pet.state !== 'sleep') {
    pet.intent = 'laser'
    emote(pet, '!')
  }
  if (pet.intent === 'laser' && (!behaviour.laserMode || !world.pointer)) goIdle(pet, 'sit')

  if (pet.intent === 'chase') {
    const ball = world.ball
    if (!ball || world.pets.some(p => p.carryingBall)) goIdle(pet, 'sit', 2)
    // Aim so the mouth, not the feet, ends up at the ball.
    else pet.goal = { x: ball.position.x - pet.facing * pet.dimensions.x * 0.38, y: ball.position.y + pet.dimensions.y * 0.45 }
  }
  if (pet.intent === 'fetch') pet.goal = world.pointer ? { ...world.pointer } : { x: width / 2, y: height }
  if (pet.intent === 'laser') pet.goal = { ...world.pointer! }
  if (pet.intent === 'follow') {
    if (world.pointer) pet.goal = followGoal(pet, world.pointer)
    else goIdle(pet, 'sit', 1)
  }
  if (pet.intent === 'treat') {
    const treat = nearest(pet, world.treats)
    if (treat) pet.goal = { x: treat.x, y: treat.y }
    else goIdle(pet, 'sit', 2)
  }

  pet.stateTime += dt
  if (pet.intent === 'idle' && !pet.hover && pet.stateTime > pet.stateDuration) pickBehaviour(pet)
  if (pet.intent === 'greet' && pet.stateTime > pet.stateDuration) goIdle(pet, 'walk')
  if (pet.state === 'sleep' && Math.random() < dt * 0.8) spawn('z', pet.position.x + pet.facing * pet.dimensions.x * 0.2, pet.position.y - pet.dimensions.y)

  // ---- desired direction
  let desired: Vec2 = { x: 0, y: 0 }
  let speedMul = 0
  const goal = pet.goal

  if (pet.intent === 'player') {
    const c = world.controls
    desired = { x: Number(c.right) - Number(c.left), y: roam ? Number(c.down) - Number(c.up) : 0 }
    const moving = desired.x !== 0 || desired.y !== 0
    speedMul = moving ? (c.run ? 5.5 : 3) : 0
    setStateQuiet(pet, moving ? (c.run ? 'run' : 'walk') : 'sit')
  } else if (goal && pet.intent !== 'idle' && pet.intent !== 'greet') {
    const dx = goal.x - pet.position.x
    const dy = roam ? goal.y - pet.position.y : 0
    const d = Math.hypot(dx, dy)
    if (d < Math.max(8, pet.dimensions.x * 0.3)) {
      arrive(pet)
    } else {
      desired = { x: dx / d, y: dy / d }
      const urgent = pet.intent === 'chase' || pet.intent === 'laser' || pet.intent === 'treat' || pet.intent === 'leave' || (pet.intent === 'follow' && d > 220)
      speedMul = urgent ? 2.6 : 1
      setStateQuiet(pet, urgent ? 'run' : 'walk')
    }
  } else if (pet.intent === 'idle' && !pet.hover && (pet.state === 'walk' || pet.state === 'run')) {
    pet.wanderAngle += rand(-1, 1) * (roam ? 2 : 0.6) * dt
    desired = roam
      ? { x: Math.cos(pet.wanderAngle), y: Math.sin(pet.wanderAngle) }
      : { x: Math.cos(pet.wanderAngle) >= 0 ? 1 : -1, y: 0 }
    speedMul = pet.state === 'run' ? 2.6 : 1

    // Packs: drift back towards the rest of the group.
    const centre = behaviour.enablePacks && pet.group ? centroids.get(pet.group) : undefined
    const d = centre ? dist(centre, pet.position) : 0
    if (centre && d > Math.max(160, width * 0.2)) {
      desired.x += (centre.x - pet.position.x) / d * 0.4
      if (roam) desired.y += (centre.y - pet.position.y) / d * 0.4
    }
    // Soft walls: turn around before hitting the edge.
    const margin = pet.dimensions.x
    if (pet.position.x < margin) desired.x += 1.5
    if (pet.position.x > width - margin) desired.x -= 1.5
    if (roam && pet.position.y < pet.dimensions.y + 20) desired.y += 1.5
    if (roam && pet.position.y > height - 10) desired.y -= 1.5
    if (Math.sign(desired.x) !== Math.sign(Math.cos(pet.wanderAngle)) && Math.abs(desired.x) > 0.5) {
      pet.wanderAngle = Math.PI - pet.wanderAngle
    }
  }

  if (pet.intent === 'player') {
    // the player isn't pushed around by the others
  } else if (speedMul > 0) separate(pet, desired)
  else if (pet.state !== 'sleep' && pet.intent !== 'greet' && !pet.hover) {
    // Resting pets shuffle apart instead of standing on top of each other.
    separate(pet, desired)
    if (Math.hypot(desired.x, desired.y) > 0.15) {
      speedMul = 0.6
      setStateQuiet(pet, 'walk')
    }
  }

  // ---- steer: ease the velocity towards the desired one instead of snapping
  const moodFactor = behaviour.enableMood ? 1 + 0.35 * pet.mood : 1
  const sizeFactor = Math.sqrt(pet.dimensions.x / 75)
  const motionFactor = reduceMotion() ? 0.5 : 1
  const speed = 45 * pet.type.personality.speed * behaviour.energy * moodFactor * sizeFactor * motionFactor * speedMul
  const len = Math.hypot(desired.x, desired.y) || 1
  const target = { x: desired.x / len * speed, y: desired.y / len * speed }
  const k = 1 - Math.exp(-6 * dt)
  pet.velocity.x += (target.x - pet.velocity.x) * k
  pet.velocity.y += (target.y - pet.velocity.y) * k

  pet.position.x += pet.velocity.x * dt
  pet.position.y += pet.velocity.y * dt

  if (Math.abs(pet.velocity.x) > 8) pet.facing = pet.velocity.x > 0 ? 1 : -1
  if (pet.hover && world.pointer && pet.intent !== 'player') pet.facing = world.pointer.x >= pet.position.x ? 1 : -1
  if (pet.state === 'run' && Math.abs(pet.velocity.x) > 60 && Math.random() < dt * 6) spawn('dust', pet.position.x - pet.facing * pet.dimensions.x * 0.3, pet.position.y)

  // Hard bounds (leaving/entering pets may be off-screen).
  if (pet.intent !== 'leave' && pet.intent !== 'enter') {
    pet.position.x = Math.min(Math.max(pet.position.x, pet.dimensions.x / 2), width - pet.dimensions.x / 2)
  }
  pet.position.y = roam ? Math.min(Math.max(pet.position.y, pet.dimensions.y), height) : groundY()
  // Birds and pterodactyls in a walking scene take off and keep to the sky.
  if (pet.type.canFly && !freeRoam() && pet.position.y > height * 0.6) pet.position.y -= 60 * dt

  if (pet.carryingBall && world.ball) world.ball.position = mouth(pet)
}

// Change the animation state without resetting the behaviour timer.
function setStateQuiet(pet: Pet, state: PetState) {
  if (pet.state !== state) {
    pet.state = state
    pet.animationFrame = 0
  }
}

function arrive(pet: Pet) {
  switch (pet.intent) {
    case 'chase': {
      const ball = world.ball
      if (ball && dist(mouth(pet), ball.position) < world.settings.ballSettings.ballSize / 2 + pet.dimensions.x * 0.45) {
        pet.carryingBall = true
        ball.frozen = true
        ball.velocity = { x: 0, y: 0 }
        pet.intent = 'fetch'
        emote(pet, '🎾')
        play('catch')
        world.pets.filter(p => p.intent === 'chase').forEach(p => goIdle(p, 'sit', 2))
      }
      break
    }
    case 'fetch': {
      pet.carryingBall = false
      if (world.ball) world.ball.frozen = freeRoam() // on the ground it drops from the mouth
      spawn('heart', pet.position.x, pet.position.y - pet.dimensions.y, 3)
      goIdle(pet, 'sit', 3)
      emote(pet, '❤️')
      break
    }
    case 'treat': {
      const treat = nearest(pet, world.treats)
      if (treat) {
        world.treats.splice(world.treats.indexOf(treat), 1)
        spawn('crumb', treat.x, treat.y, 8)
        spawn('heart', pet.position.x, pet.position.y - pet.dimensions.y, 3)
        emote(pet, '😋')
        play('munch')
      }
      if (world.treats.length === 0) {
        world.pets.filter(p => p.intent === 'treat').forEach(p => goIdle(p, 'sit', 2))
      }
      goIdle(pet, 'sit', 3)
      break
    }
    case 'follow':
      if (world.pointer) pet.facing = world.pointer.x >= pet.position.x ? 1 : -1
      setStateQuiet(pet, 'sit')
      break
    case 'bed': goIdle(pet, 'sleep'); break
    case 'enter': goIdle(pet, 'walk'); break
    case 'laser':
      if (Math.random() < 0.02) pet.trick = { kind: 'jump', t: 0 }
      setStateQuiet(pet, 'sit')
      break
    // 'leave' is removed by the main loop once off-screen.
  }
}

// Followers hold a slot around the cursor, a little away from it so they never sit under the pointer.
function followGoal(pet: Pet, pointer: Vec2): Vec2 {
  const followers = world.pets.filter(p => p.intent === 'follow')
  const angle = (followers.indexOf(pet) / Math.max(1, followers.length)) * Math.PI * 2
  const radius = 70 + pet.dimensions.x * 0.5
  return { x: pointer.x + Math.cos(angle) * radius, y: pointer.y + Math.sin(angle) * radius * 0.6 }
}

function separate(pet: Pet, desired: Vec2) {
  // ponytail: O(n²) neighbour scan, fine for dashboard-sized pet counts. Spatial grid if this ever gets thousands of pets.
  for (const other of world.pets) {
    if (other === pet || isEgg(other)) continue
    const dx = pet.position.x - other.position.x
    const dy = freeRoam() ? pet.position.y - other.position.y : 0
    const d = Math.hypot(dx, dy)
    const min = (pet.dimensions.x + other.dimensions.x) * 0.35
    if (d > 0 && d < min) {
      desired.x += dx / d * (1 - d / min) * 0.8
      desired.y += dy / d * (1 - d / min) * 0.8
    }
  }
}

let lastGreeting = 0

function updateGreetings() {
  if (!world.settings.behaviorSettings.enableGreetings) return
  const now = world.time
  if (now - lastGreeting < 4) return // one hello at a time keeps it special
  const free = world.pets.filter(p => canAct(p) && p.intent === 'idle' && !p.hover && (p.state === 'walk' || p.state === 'run') && now - p.lastGreet > 20)
  for (let i = 0; i < free.length; i++) {
    for (let j = i + 1; j < free.length; j++) {
      const a = free[i], b = free[j]
      if (dist(a.position, b.position) > (a.dimensions.x + b.dimensions.x) * 0.55) continue
      if (Math.random() > 0.03 * (a.type.personality.sociability + b.type.personality.sociability)) continue
      const sameGroup = a.group && a.group === b.group
      for (const [pet, other] of [[a, b], [b, a]]) {
        pet.intent = 'greet'
        pet.lastGreet = now
        pet.facing = other.position.x >= pet.position.x ? 1 : -1
        setState(pet, 'sit', 2.4)
      }
      lastGreeting = now
      emote(a, sameGroup ? '❤️' : '👋')
      setTimeout(() => emote(b, sameGroup ? '🥰' : '👋'), 500)
      return
    }
  }
}

function animate(pet: Pet, dt: number) {
  const frames = pet.images[pet.state]
  if (isEgg(pet)) {
    pet.currentImage = frames[Math.round(pet.eggCompletion * (frames.length - 1))]
    return
  }
  const tempo = Math.min(3, Math.max(1, Math.sqrt(world.settings.behaviorSettings.energy)))
  pet.bobPhase += dt * tempo * (pet.state === 'run' ? 18 : 10) * Math.min(1, Math.abs(pet.velocity.x + pet.velocity.y) / 30)
  pet.animationTimer += dt * tempo
  const moving = pet.state === 'sit' || pet.state === 'sleep' || Math.hypot(pet.velocity.x, pet.velocity.y) > 5
  if (moving && pet.animationTimer > FRAME_DELAY[pet.state]) {
    pet.animationTimer = 0
    pet.animationFrame = (pet.animationFrame + 1) % frames.length
  }
  pet.currentImage = frames[pet.animationFrame % frames.length]
}

export function mouth(pet: Pet): Vec2 {
  return { x: pet.position.x + pet.facing * pet.dimensions.x * 0.38, y: pet.position.y - pet.dimensions.y * 0.45 }
}

function nearest<T extends Vec2>(pet: Pet, list: T[]): T | undefined {
  return [...list].sort((a, b) => dist(a, pet.position) - dist(b, pet.position))[0]
}

// ---------------------------------------------------------------- ball & treats

export function onBallThrown() {
  count('ball')
  world.pets.forEach(p => { if (p.intent === 'chase' || p.intent === 'fetch') goIdle(p, 'sit', 1) })
  world.pets.forEach(p => (p.carryingBall = false))
  const ball = world.ball!
  const candidates = world.pets
    .filter(p => canAct(p) && p.intent !== 'greet')
    .sort((a, b) => dist(a.position, ball.position) - dist(b.position, ball.position))
  const chasers = candidates.filter(p => Math.random() < p.type.personality.playfulness + 0.2).slice(0, 2)
  if (chasers.length === 0 && candidates[0]) chasers.push(candidates[0])
  for (const pet of chasers) {
    pet.intent = 'chase'
    emote(pet, '!')
    setState(pet, 'run', 30)
  }
}

export function updateBall(dt: number) {
  const ball = world.ball
  if (!ball || ball.frozen) return
  const r = world.settings.ballSettings.ballSize / 2
  const { width, height } = world.canvas
  const roam = freeRoam()
  const floor = roam ? height : groundY()

  if (roam) {
    ball.velocity.x *= Math.exp(-1.2 * dt)
    ball.velocity.y *= Math.exp(-1.2 * dt)
  } else {
    ball.velocity.y += BALL.gravity * dt
  }
  ball.position.x += ball.velocity.x * dt
  ball.position.y += ball.velocity.y * dt

  if (ball.position.x - r < 0 || ball.position.x + r > width) {
    ball.velocity.x *= -BALL.damping
    ball.position.x = Math.min(Math.max(ball.position.x, r), width - r)
  }
  if (ball.position.y - r < 0) {
    ball.velocity.y *= -BALL.damping
    ball.position.y = r
  }
  if (ball.position.y + r > floor) {
    ball.position.y = floor - r
    ball.velocity.y = Math.abs(ball.velocity.y) < 120 ? 0 : -ball.velocity.y * BALL.damping
    ball.velocity.x *= BALL.friction
  }
  if (!roam && ball.position.y + r >= floor - 0.5) ball.velocity.x *= Math.exp(-2 * dt)
  if (Math.hypot(ball.velocity.x, ball.velocity.y) < 15 && (roam || ball.position.y + r >= floor - 0.5)) {
    ball.frozen = true
    ball.velocity = { x: 0, y: 0 }
  }
}

export function dropTreat(at: Vec2) {
  count('treat')
  // Fish food sinks slowly through the water; elsewhere a bone drops (or stays put when roaming).
  world.treats.push({ x: at.x, y: at.y, vy: 0, landed: freeRoam() && !isAquarium() })
  const eaters = world.pets
    .filter(p => canAct(p) && p.intent !== 'chase' && p.intent !== 'fetch')
    .sort((a, b) => dist(a.position, at) - dist(b.position, at))
    .slice(0, 3)
  for (const pet of eaters) {
    pet.intent = 'treat'
    if (pet.state === 'sleep') emote(pet, '❗')
    else emote(pet, '😮')
    setState(pet, 'run', 30)
  }
}

export function updateTreats(dt: number) {
  for (const t of world.treats) {
    if (t.landed) continue
    if (isAquarium()) {
      t.y += 35 * dt
      if (t.y >= groundY() + 6) t.landed = true
      continue
    }
    t.vy += BALL.gravity * dt
    t.y += t.vy * dt
    if (t.y >= groundY()) {
      t.y = groundY()
      t.landed = true
    }
  }
}

// ---------------------------------------------------------------- talking

function updateTooltip(pet: Pet, dt: number) {
  if (!world.settings.displaySettings.enableTooltips) {
    pet.tooltip = ''
    return
  }
  pet.tooltipTimer += dt
  if (pet.tooltipTimer < pet.tooltipCooldown) return
  pet.tooltipTimer = 0
  const chatty = pet.tooltip === '' && Math.random() < 1.5 / Math.max(1, world.pets.length)
  pet.tooltip = chatty ? getMessage(pet) : ''
  pet.tooltipCooldown = chatty ? rand(2.5, 4) : rand(1, 4)
}

function formatted(pet: Pet, field: string): string {
  return field ? pet.dataPoint[field]?.formattedValue ?? '' : ''
}

function getMessage(pet: Pet): string {
  const { sizeMeasure, targetMeasure } = world
  const measure = removeAgg(sizeMeasure)
  if (isEgg(pet)) {
    const target = formatted(pet, targetMeasure)
    return Math.random() < 0.5 || !target
      ? `I am ${Math.round(pet.eggCompletion * 100)}% hatched`
      : `My ${measure} target is ${target}`
  }

  const value = formatted(pet, sizeMeasure)
  if (value && Math.random() < 0.35) return `My ${measure} is ${value}`
  if (world.settings.behaviorSettings.enableMood && pet.mood < -0.6 && Math.random() < 0.4) {
    return ['I could use a boost 📉', 'Not my best quarter…', '🌧️'][Math.floor(Math.random() * 3)]
  }

  const { useDefaultMessages, customMessages } = world.settings.messageSettings
  const custom = customMessages.split('\n').map(s => s.trim()).filter(Boolean)
  const pool = [...(useDefaultMessages ? defaultMessages : []), ...custom]
  if (pool.length === 0) return ''
  const template = pool[Math.floor(Math.random() * pool.length)]
  const target = Number(pet.dataPoint[targetMeasure]?.value)
  const size = Number(pet.dataPoint[sizeMeasure]?.value)
  return template
    .replaceAll('{name}', pet.label)
    .replaceAll('{measure}', measure)
    .replaceAll('{value}', value)
    .replaceAll('{target}', formatted(pet, targetMeasure))
    .replaceAll('{percent}', target ? `${Math.round(size / target * 100)}%` : '')
}
