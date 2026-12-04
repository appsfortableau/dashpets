import { Pet } from '@/types/pet';
import { world, groundY, isNight, freeRoam, isAquarium, petBounds, reduceMotion, Particle } from './state';
import { isEgg, bedPosition } from './pets';

const HEART = ['01010', '11111', '11111', '01110', '00100']

export function drawFrame() {
  const { ctx, canvas } = world
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (world.transparent) world.backdrop?.()
  else drawScene()
  if (!world.transparent && world.settings.sceneSettings.showProps) drawProps()
  world.treats.forEach(t => drawTreat(t.x, t.y))

  const pets = freeRoam() ? [...world.pets].sort((a, b) => a.position.y - b.position.y) : world.pets
  pets.forEach(drawShadow)
  pets.forEach(drawPet)
  if (world.ball) drawBall()
  world.particles.forEach(drawParticle)
  if (isNight() && !world.transparent) {
    ctx.fillStyle = 'rgba(10, 15, 55, 0.35)'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  if (world.settings.behaviorSettings.laserMode && world.pointer) drawLaser()
  pets.forEach(drawOverlay)
}

// ---------------------------------------------------------------- scene

function drawScene() {
  const { ctx, canvas } = world
  const { width: w, height: h } = canvas
  const g = groundY()
  const theme = world.settings.sceneSettings.theme
  const night = isNight()

  const sky = (top: string, bottom: string) => {
    const grad = ctx.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, top)
    grad.addColorStop(1, bottom)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, w, h)
  }

  switch (theme) {
    case 'plain':
      ctx.fillStyle = world.settings.displaySettings.backgroundColor
      ctx.fillRect(0, 0, w, h)
      break
    case 'grass':
      sky(night ? '#1b2550' : '#8fd3ff', night ? '#3b4a7a' : '#e3f6ff')
      if (night) stars(40)
      ctx.fillStyle = night ? '#2f5a3a' : '#9bd77a'
      ctx.beginPath(); ctx.ellipse(w * 0.25, g + 10, w * 0.4, h * 0.18, 0, Math.PI, 0); ctx.fill()
      ctx.beginPath(); ctx.ellipse(w * 0.8, g + 10, w * 0.35, h * 0.13, 0, Math.PI, 0); ctx.fill()
      floor(night ? '#3c7a3a' : '#6cc04a', night ? '#2d5c2c' : '#4f9a35')
      ctx.fillStyle = night ? '#2d5c2c' : '#4f9a35'
      for (let x = 7; x < w; x += 23) ctx.fillRect(x, g - 4, 2, 4)
      break
    case 'office':
      ctx.fillStyle = '#f3ead6'; ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#e2d5b8'; ctx.fillRect(0, g - h * 0.18, w, h * 0.18)
      ctx.fillStyle = '#5c4a32'; ctx.fillRect(w * 0.6, h * 0.12, w * 0.22, h * 0.3)
      ctx.fillStyle = night ? '#1b2550' : '#a9dcff'; ctx.fillRect(w * 0.6 + 6, h * 0.12 + 6, w * 0.22 - 12, h * 0.3 - 12)
      ctx.fillStyle = '#5c4a32'; ctx.fillRect(w * 0.71 - 2, h * 0.12, 4, h * 0.3)
      floor('#b07a4a', '#8a5c34')
      ctx.fillStyle = '#8a5c34'
      for (let x = 0; x < w; x += 60) ctx.fillRect(x, g, 2, h - g)
      break
    case 'beach':
      sky(night ? '#1b2550' : '#ffd9a0', night ? '#3b4a7a' : '#bfe9ff')
      if (night) stars(40)
      ctx.fillStyle = night ? '#1f4f73' : '#3fa7d6'; ctx.fillRect(0, h * 0.55, w, g - h * 0.55)
      ctx.fillStyle = 'rgba(255,255,255,0.6)'
      for (let x = 0; x < w; x += 40) ctx.fillRect((x + world.time * 15) % w, h * 0.55 + 10 + (x % 3) * 12, 14, 2)
      floor('#f2d48f', '#d9b56a')
      break
    case 'space':
      ctx.fillStyle = '#0b0d2b'; ctx.fillRect(0, 0, w, h)
      stars(90)
      ctx.fillStyle = '#ff7eb6'; ctx.beginPath(); ctx.arc(w * 0.82, h * 0.25, Math.min(w, h) * 0.1, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = '#ffd1e6'; ctx.lineWidth = 3
      ctx.beginPath(); ctx.ellipse(w * 0.82, h * 0.25, Math.min(w, h) * 0.17, Math.min(w, h) * 0.04, -0.3, 0, Math.PI * 2); ctx.stroke()
      floor('#8a8aa0', '#6d6d84')
      ctx.fillStyle = '#6d6d84'
      for (let x = 30; x < w; x += 140) { ctx.beginPath(); ctx.ellipse(x, g + (h - g) / 2, 16, 4, 0, 0, Math.PI * 2); ctx.fill() }
      break
    case 'aquarium':
      sky('#5fd0ff', '#0b5f8a')
      ctx.fillStyle = 'rgba(255,255,255,0.08)'
      for (let i = 0; i < 4; i++) {
        const x = (w / 4) * i + Math.sin(world.time * 0.3 + i) * 30
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 60, 0); ctx.lineTo(x + 160, h); ctx.lineTo(x + 80, h); ctx.fill()
      }
      floor('#e8cf8f', '#cdb06c')
      ctx.strokeStyle = '#2e9e5b'; ctx.lineWidth = 5
      for (let x = 40; x < w; x += 170) {
        ctx.beginPath(); ctx.moveTo(x, h)
        for (let y = 0; y < 6; y++) ctx.lineTo(x + Math.sin(world.time * 1.5 + y + x) * 8, h - y * 18)
        ctx.stroke()
      }
      if (!reduceMotion() && Math.random() < 0.08) world.particles.push(bubble())
      break
    case 'winter': {
      sky('#16224a', '#3d5a9e')
      stars(60)
      ctx.fillStyle = '#e8f0ff'
      ctx.beginPath(); ctx.ellipse(w * 0.2, g + 10, w * 0.38, h * 0.16, 0, Math.PI, 0); ctx.fill()
      ctx.fillStyle = '#d6e2fb'
      ctx.beginPath(); ctx.ellipse(w * 0.75, g + 10, w * 0.4, h * 0.12, 0, Math.PI, 0); ctx.fill()
      christmasTree(w * 0.84, g, Math.min(h * 0.55, 260))
      floor('#ffffff', '#c9d8f5')
      break
    }
    case 'safari': {
      sky(night ? '#1b2550' : '#ffb85c', night ? '#5a3f6e' : '#ffe7b0')
      if (night) stars(50)
      else { ctx.fillStyle = '#ff8c3a'; ctx.beginPath(); ctx.arc(w * 0.72, g - h * 0.05, Math.min(w, h) * 0.16, 0, Math.PI * 2); ctx.fill() }
      ctx.fillStyle = night ? '#4a3b2e' : '#d9a85a'
      ctx.beginPath(); ctx.ellipse(w * 0.3, g + 10, w * 0.45, h * 0.1, 0, Math.PI, 0); ctx.fill()
      acacia(w * 0.18, g, Math.min(h * 0.4, 200))
      acacia(w * 0.88, g, Math.min(h * 0.3, 150))
      floor(night ? '#6b5530' : '#e2b65e', night ? '#54421f' : '#c4943e')
      ctx.fillStyle = night ? '#54421f' : '#b88a36'
      for (let x = 11; x < w; x += 29) { ctx.fillRect(x, g - 6, 2, 6); ctx.fillRect(x + 4, g - 4, 2, 4) }
      break
    }
    case 'farm': {
      sky(night ? '#1b2550' : '#8fd3ff', night ? '#3b4a7a' : '#e3f6ff')
      if (night) stars(40)
      ctx.fillStyle = night ? '#2f5a3a' : '#a7dc82'
      ctx.beginPath(); ctx.ellipse(w * 0.7, g + 10, w * 0.5, h * 0.2, 0, Math.PI, 0); ctx.fill()
      barn(w * 0.12, g, Math.min(h * 0.42, 210))
      floor(night ? '#3c7a3a' : '#7cc456', night ? '#2d5c2c' : '#5ea43c')
      fence(g)
      break
    }
    case 'prehistoric': {
      sky(night ? '#24183a' : '#ffb07a', night ? '#4a2c4a' : '#ffe2b8')
      if (night) stars(40)
      volcano(w * 0.75, g, Math.min(h * 0.5, 260))
      ctx.fillStyle = night ? '#2e4a2a' : '#7aa64a'
      ctx.beginPath(); ctx.ellipse(w * 0.25, g + 10, w * 0.4, h * 0.12, 0, Math.PI, 0); ctx.fill()
      fern(w * 0.08, g, Math.min(h * 0.35, 170)); fern(w * 0.42, g, Math.min(h * 0.25, 120))
      floor(night ? '#5a4632' : '#a8814e', night ? '#463624' : '#8a6538')
      ctx.fillStyle = night ? '#463624' : '#8a6538'
      for (let x = 20; x < w; x += 90) { ctx.beginPath(); ctx.ellipse(x, g + (h - g) / 2, 10, 4, 0, 0, Math.PI * 2); ctx.fill() }
      break
    }
  }

  drawWeatherSky()

  function floor(top: string, edge: string) {
    ctx.fillStyle = top
    ctx.fillRect(0, g, w, h - g)
    ctx.fillStyle = edge
    ctx.fillRect(0, g, w, 3)
  }
}

function acacia(x: number, base: number, height: number) {
  const { ctx } = world
  ctx.strokeStyle = '#5a3d24'; ctx.lineWidth = Math.max(4, height * 0.05); ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x, base); ctx.lineTo(x, base - height * 0.55); ctx.lineTo(x - height * 0.25, base - height * 0.85); ctx.moveTo(x, base - height * 0.55); ctx.lineTo(x + height * 0.3, base - height * 0.82); ctx.stroke()
  ctx.fillStyle = isNight() ? '#2c3a22' : '#5c7a2e'
  ctx.beginPath(); ctx.ellipse(x, base - height * 0.88, height * 0.6, height * 0.12, 0, 0, Math.PI * 2); ctx.fill()
}

function barn(x: number, base: number, height: number) {
  const { ctx } = world
  const width = height * 0.9
  ctx.fillStyle = isNight() ? '#6e2a26' : '#c8423a'; ctx.fillRect(x, base - height * 0.65, width, height * 0.65)
  ctx.fillStyle = isNight() ? '#3d2a2a' : '#6b3a2e'
  ctx.beginPath(); ctx.moveTo(x - 8, base - height * 0.65); ctx.lineTo(x + width / 2, base - height); ctx.lineTo(x + width + 8, base - height * 0.65); ctx.fill()
  ctx.fillStyle = '#f4efe6'; ctx.fillRect(x + width * 0.3, base - height * 0.4, width * 0.4, height * 0.4)
  ctx.strokeStyle = isNight() ? '#6e2a26' : '#c8423a'; ctx.lineWidth = 3
  ctx.beginPath(); ctx.moveTo(x + width * 0.3, base - height * 0.4); ctx.lineTo(x + width * 0.7, base); ctx.moveTo(x + width * 0.7, base - height * 0.4); ctx.lineTo(x + width * 0.3, base); ctx.stroke()
}

function fence(base: number) {
  const { ctx, canvas } = world
  ctx.fillStyle = isNight() ? '#6a5236' : '#b98a55'
  for (let x = 4; x < canvas.width; x += 46) ctx.fillRect(x, base - 34, 6, 34)
  ctx.fillRect(0, base - 28, canvas.width, 5); ctx.fillRect(0, base - 15, canvas.width, 5)
}

function volcano(x: number, base: number, height: number) {
  const { ctx } = world
  ctx.fillStyle = isNight() ? '#3a2a30' : '#7a5a50'
  ctx.beginPath(); ctx.moveTo(x - height, base); ctx.lineTo(x - height * 0.18, base - height); ctx.lineTo(x + height * 0.18, base - height); ctx.lineTo(x + height, base); ctx.fill()
  ctx.fillStyle = '#ff6a2a'; ctx.fillRect(x - height * 0.18, base - height, height * 0.36, 6)
  ctx.fillStyle = 'rgba(120,110,120,0.35)'
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(x + Math.sin(world.time * 0.4 + i) * 12, base - height - 20 - i * 26 - (world.time * 8 % 26), 16 + i * 6, 0, Math.PI * 2); ctx.fill() }
}

function fern(x: number, base: number, height: number) {
  const { ctx } = world
  ctx.strokeStyle = isNight() ? '#2e4a2a' : '#3f7a34'; ctx.lineWidth = 4; ctx.lineCap = 'round'
  for (const a of [-1.1, -0.6, -0.2, 0.2, 0.6, 1.1]) {
    ctx.beginPath(); ctx.moveTo(x, base); ctx.quadraticCurveTo(x + Math.sin(a) * height * 0.5, base - height * 0.9, x + Math.sin(a) * height * 0.8, base - height * Math.cos(a) * 0.7); ctx.stroke()
  }
}

const LIGHTS = ['#ff4d4d', '#ffd400', '#4dd2ff', '#ff7eb6', '#7cdb3c']

function christmasTree(x: number, base: number, height: number) {
  const { ctx } = world
  const width = height * 0.62
  ctx.fillStyle = '#6b4226'
  ctx.fillRect(x - width * 0.07, base - height * 0.12, width * 0.14, height * 0.12)
  // Three stacked layers, widest at the bottom.
  ctx.fillStyle = '#1f7a3a'
  for (let i = 0; i < 3; i++) {
    const top = base - height * (0.42 + i * 0.25)
    const bottom = base - height * (0.1 + i * 0.22)
    const half = width * (0.5 - i * 0.12)
    ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x + half, bottom); ctx.lineTo(x - half, bottom); ctx.fill()
  }
  // Blinking lights along the layers.
  for (let i = 0; i < 18; i++) {
    const row = i % 3, t = (i * 0.37) % 1
    const bottom = base - height * (0.12 + row * 0.22)
    const half = width * (0.45 - row * 0.12)
    const on = Math.sin(world.time * 3 + i * 1.7) > -0.2
    ctx.fillStyle = on ? LIGHTS[i % LIGHTS.length] : 'rgba(255,255,255,0.2)'
    ctx.fillRect(x - half + t * half * 2 - 2, bottom - 6 - (1 - Math.abs(t - 0.5) * 2) * 4, 4, 4)
  }
  // Star on top.
  ctx.fillStyle = '#ffd400'
  ctx.save(); ctx.translate(x, base - height * 0.94); ctx.rotate(Math.PI / 4)
  ctx.fillRect(-6, -6, 12, 12); ctx.restore()
  ctx.fillRect(x - 6, base - height * 0.94 - 6, 12, 12)
  // Presents.
  const presents: [number, number, string][] = [[-0.55, 0.12, '#ff0079'], [-0.3, 0.09, '#4dd2ff'], [0.4, 0.11, '#ffd400']]
  for (const [dx, size, colour] of presents) {
    const s = height * size
    ctx.fillStyle = colour
    ctx.fillRect(x + dx * width - s / 2, base - s, s, s)
    ctx.fillStyle = '#fff'
    ctx.fillRect(x + dx * width - 2, base - s, 4, s)
    ctx.fillRect(x + dx * width - s / 2, base - s / 2 - 2, s, 4)
  }
}

function bubble(): Particle {
  const { width, height } = world.canvas
  return { kind: 'bubble', x: Math.random() * width, y: height, vx: 0, vy: -30 - Math.random() * 30, life: 0, maxLife: 10, color: '#d8f3ff', size: 2 + Math.random() * 4 }
}

function stars(count: number) {
  const { ctx, canvas } = world
  for (let i = 0; i < count; i++) {
    const x = ((i * 7919) % 1000) / 1000 * canvas.width
    const y = ((i * 104729) % 1000) / 1000 * groundY() * 0.8
    ctx.globalAlpha = 0.5 + 0.5 * Math.sin(world.time * 2 + i)
    ctx.fillStyle = '#fff'
    ctx.fillRect(x, y, 2, 2)
  }
  ctx.globalAlpha = 1
}

export function currentWeather(): 'none' | 'sun' | 'rain' | 'snow' {
  const weather = world.settings.sceneSettings.weather
  if (weather !== 'auto') return weather
  const a = world.attainment
  if (a === null) return 'none'
  return a >= 1 ? 'sun' : a < 0.8 ? 'rain' : 'none'
}

function drawWeatherSky() {
  const theme = world.settings.sceneSettings.theme
  if (currentWeather() !== 'sun' || theme === 'office' || theme === 'aquarium' || theme === 'space' || theme === 'winter') return
  const { ctx, canvas } = world
  const x = canvas.width - 60, y = 50
  ctx.fillStyle = isNight() ? '#f4f1c9' : '#ffd400'
  ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2); ctx.fill()
  if (isNight()) return
  ctx.save(); ctx.translate(x, y); ctx.rotate(world.time * 0.3)
  for (let i = 0; i < 8; i++) { ctx.rotate(Math.PI / 4); ctx.fillRect(28, -2, 10, 4) }
  ctx.restore()
}

export function spawnWeather(dt: number) {
  if (reduceMotion()) return
  const w = currentWeather()
  const { width } = world.canvas
  if (w === 'rain') for (let i = 0; i < width * dt * 0.4; i++) world.particles.push({ kind: 'rain', x: Math.random() * (width + 100), y: -10, vx: -40, vy: 600, life: 0, maxLife: 3, color: '#6fa8dc', size: 8 })
  if (w === 'snow') for (let i = 0; i < width * dt * 0.05; i++) world.particles.push({ kind: 'snow', x: Math.random() * width, y: -5, vx: 0, vy: 40, life: 0, maxLife: 15, color: '#fff', size: 2 + Math.random() * 2 })
}

function drawProps() {
  const { ctx } = world
  const floorY = freeRoam() ? world.canvas.height - 20 : groundY()

  // Food bowl: fills up with target attainment (or the share of hatched pets without a target).
  const fill = Math.max(0, Math.min(1, world.attainment ?? (world.pets.filter(p => !isEgg(p)).length / Math.max(1, world.pets.length))))
  const bx = 50, by = floorY
  ctx.fillStyle = '#c0392b'
  ctx.beginPath(); ctx.moveTo(bx - 30, by - 22); ctx.lineTo(bx + 30, by - 22); ctx.lineTo(bx + 22, by); ctx.lineTo(bx - 22, by); ctx.fill()
  ctx.fillStyle = '#a0612b'
  const fh = 14 * fill
  ctx.fillRect(bx - 26 + (1 - fill) * 3, by - 8 - fh, 52 - (1 - fill) * 6, fh)
  ctx.fillStyle = '#922b21'; ctx.fillRect(bx - 30, by - 24, 60, 4)
  ctx.font = '10px Monocraft'; ctx.fillStyle = '#333'; ctx.textAlign = 'center'
  ctx.fillText(`${Math.round(fill * 100)}%`, bx, by - 30)
  ctx.textAlign = 'left'

  // Bed: sleepy pets walk here.
  const bed = bedPosition()
  ctx.fillStyle = '#5b6cff'
  ctx.beginPath(); ctx.ellipse(bed.x, bed.y - 6, 55, 12, 0, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#9aa6ff'
  ctx.beginPath(); ctx.ellipse(bed.x, bed.y - 8, 44, 7, 0, 0, Math.PI * 2); ctx.fill()
}

const FLAKES = [[-12, -3, '#ff8a3d'], [-4, -9, '#ffd23f'], [5, -2, '#6cc04a'], [12, -8, '#e84a3c'], [0, 4, '#ff8a3d'], [-9, 6, '#6cc04a']] as const

function drawTreat(x: number, y: number) {
  const { ctx } = world
  if (isAquarium()) {
    // A pinch of fish food flakes that sway as they sink.
    FLAKES.forEach(([dx, dy, color], i) => {
      ctx.fillStyle = color
      ctx.fillRect(Math.round(x + dx + Math.sin(world.time * 3 + i) * 2), Math.round(y + dy), 6, 5)
    })
    return
  }
  ctx.fillStyle = '#f5e6c8'
  ctx.fillRect(x - 8, y - 6, 16, 4)
  for (const dx of [-9, 9]) for (const dy of [-7, -3]) { ctx.beginPath(); ctx.arc(x + dx, y + dy, 2.5, 0, Math.PI * 2); ctx.fill() }
}

// ---------------------------------------------------------------- pets

function drawShadow(pet: Pet) {
  if (pet.intent === 'leave' && (pet.position.x < 0 || pet.position.x > world.canvas.width)) return
  const { ctx } = world
  const lift = pet.trick?.kind === 'jump' ? jumpHeight(pet) : 0
  const floorY = pet.airborne || pet.dragged ? (freeRoam() ? pet.position.y : groundY()) : pet.position.y
  ctx.fillStyle = 'rgba(0,0,0,0.15)'
  ctx.beginPath()
  ctx.ellipse(pet.position.x, floorY - 1, pet.dimensions.x * (0.38 - lift / 600), pet.dimensions.x * 0.07, 0, 0, Math.PI * 2)
  ctx.fill()
}

function jumpHeight(pet: Pet) {
  return pet.trick ? Math.sin(Math.PI * pet.trick.t / 0.7) * pet.dimensions.y * 0.8 : 0
}

function drawPet(pet: Pet) {
  const img = pet.currentImage
  if (!img?.complete || img.naturalWidth === 0) return
  const { ctx } = world
  const motion = !reduceMotion()
  const mood = world.settings.behaviorSettings.enableMood ? pet.mood : 0

  const w = pet.dimensions.x
  const h = w * img.naturalHeight / img.naturalWidth
  const moving = pet.state === 'walk' || pet.state === 'run'
  const bob = motion && moving && !isEgg(pet) ? Math.abs(Math.sin(pet.bobPhase)) * h * (mood > 0.6 ? 0.12 : 0.05) : 0
  const breathe = motion && (pet.state === 'sleep' || pet.state === 'sit') ? Math.sin(world.time * 2 + pet.bobPhase) * 0.02 : 0

  let rotation = pet.tilt
  if (pet.trick?.kind === 'spin') rotation += (pet.trick.t / 0.7) * Math.PI * 2
  if (isEgg(pet) && motion) {
    // Eggs wobble more the closer they are to hatching, in short bursts.
    const burst = Math.max(0, Math.sin(world.time * 0.9 + pet.bobPhase)) ** 6
    rotation += Math.sin(world.time * 25) * 0.25 * burst * (0.3 + pet.eggCompletion)
  }

  const sx = 1 + 0.25 * pet.squash
  const sy = (1 - 0.25 * pet.squash + breathe) * (mood < -0.6 ? 0.94 : 1)

  ctx.save()
  ctx.translate(pet.position.x, pet.position.y - bob - (motion ? jumpHeight(pet) : 0))
  ctx.rotate(rotation)
  ctx.scale(sx * pet.facing, sy)
  ctx.drawImage(img, -w / 2, -h, w, h)
  ctx.restore()
}

// Everything drawn on top of the night tint: selection, labels, emotes, speech.
function drawOverlay(pet: Pet) {
  const focused = pet.key === world.focusKey
  const { ctx } = world
  const b = petBounds(pet)
  if (pet.selected) {
    ctx.strokeStyle = '#ff0079'; ctx.lineWidth = 2
    ctx.strokeRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4)
  }
  if (focused) {
    ctx.save(); ctx.setLineDash([4, 3]); ctx.strokeStyle = '#ff0079'; ctx.lineWidth = 1.5
    ctx.strokeRect(b.x - 5, b.y - 5, b.w + 10, b.h + 10); ctx.restore()
  }
  if (world.settings.behaviorSettings.enableMood && pet.mood < -0.75 && !isEgg(pet)) drawRainCloud(pet)

  let top = b.y - 8 - (pet.key === world.playerKey ? 30 : 0) // room for the player marker
  if (world.settings.displaySettings.showNames || pet.hover || focused) {
    ctx.font = '10px Monocraft'; ctx.textAlign = 'center'
    ctx.fillStyle = 'rgba(255,255,255,0.8)'
    const tw = ctx.measureText(pet.label).width
    ctx.fillRect(pet.position.x - tw / 2 - 3, b.y + b.h + 3, tw + 6, 13)
    ctx.fillStyle = '#222'
    ctx.fillText(pet.label, pet.position.x, b.y + b.h + 13)
    ctx.textAlign = 'left'
  }
  if (pet.emote) {
    const pop = Math.min(1, pet.emote.t * 6)
    const fade = Math.min(1, (1.8 - pet.emote.t) * 3)
    ctx.globalAlpha = fade
    ctx.font = `${Math.round(18 * pop)}px sans-serif`; ctx.textAlign = 'center'
    ctx.fillStyle = '#ff0079'
    ctx.fillText(pet.emote.text, pet.position.x + pet.facing * b.w * 0.25, top - pet.emote.t * 8)
    ctx.textAlign = 'left'; ctx.globalAlpha = 1
    top -= 22
  }
  if (pet.tooltip) drawBubble(pet.tooltip, pet.position.x, top)
}

function drawBubble(text: string, cx: number, bottom: number) {
  const { ctx, canvas } = world
  // Balloons grow with bigger pets; smaller pets keep the readable default.
  const k = Math.max(1, world.settings.displaySettings.petSizePixels / 75)
  ctx.font = `${10 * k}px Monocraft`
  const tw = ctx.measureText(text).width
  const bw = tw + 20 * k, bh = 20 * k
  const x = Math.min(Math.max(cx - bw / 2, 2), canvas.width - bw - 2)
  const y = Math.max(bottom - bh - 6 * k, 2)
  ctx.fillStyle = 'black'
  ctx.fillRect(x - 2 * k, y - 2 * k, bw + 4 * k, bh + 4 * k)
  ctx.fillRect(cx - 4 * k, y + bh, 8 * k, 6 * k)
  ctx.fillStyle = 'white'
  ctx.fillRect(x, y, bw, bh)
  ctx.fillRect(cx - 2 * k, y + bh, 4 * k, 4 * k)
  ctx.fillStyle = 'black'
  ctx.fillText(text, x + 10 * k, y + 14 * k)
}

function drawRainCloud(pet: Pet) {
  const { ctx } = world
  const b = petBounds(pet)
  const x = pet.position.x, y = b.y - 30
  ctx.fillStyle = '#8a94a6'
  ctx.beginPath()
  ctx.arc(x - 10, y, 8, 0, Math.PI * 2); ctx.arc(x, y - 5, 10, 0, Math.PI * 2); ctx.arc(x + 11, y, 8, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#6fa8dc'
  for (let i = 0; i < 4; i++) {
    const t = (world.time * 2 + i * 0.25) % 1
    ctx.fillRect(x - 12 + i * 8, y + 6 + t * (b.h * 0.4), 2, 5)
  }
}

function drawBall() {
  const { ctx } = world
  const ball = world.ball!
  const r = world.settings.ballSettings.ballSize / 2
  ctx.fillStyle = world.settings.ballSettings.ballColor
  ctx.beginPath(); ctx.arc(ball.position.x, ball.position.y, r, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.45)'
  ctx.beginPath(); ctx.arc(ball.position.x - r * 0.35, ball.position.y - r * 0.35, r * 0.3, 0, Math.PI * 2); ctx.fill()
}

function drawLaser() {
  const { ctx } = world
  const p = world.pointer!
  ctx.fillStyle = 'rgba(255,0,0,0.25)'
  ctx.beginPath(); ctx.arc(p.x, p.y, 8, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#ff1a1a'
  ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill()
}

function drawParticle(p: Particle) {
  const { ctx } = world
  ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife)
  ctx.fillStyle = p.color
  switch (p.kind) {
    case 'heart':
      HEART.forEach((row, y) => [...row].forEach((c, x) => c === '1' && ctx.fillRect(p.x + (x - 2) * p.size, p.y + (y - 2) * p.size, p.size, p.size)))
      break
    case 'z':
      ctx.font = `${Math.round(p.size)}px Monocraft`
      ctx.fillText('z', p.x, p.y)
      break
    case 'rain':
      ctx.fillRect(p.x, p.y, 1.5, p.size)
      break
    case 'bubble':
      ctx.strokeStyle = p.color; ctx.lineWidth = 1
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.stroke()
      break
    case 'confetti':
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 8)
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); ctx.restore()
      break
    default:
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size)
  }
  ctx.globalAlpha = 1
}
