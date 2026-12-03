// Shared helpers for the promo pages: run the real extension (dev mock) in an iframe and script it.
// Served by the Vite dev server: http://localhost:8080/promo/video.html?scene=fun

export const EXCHANGE_URL = 'exchange.tableau.com/products/1067'

export const sleep = (s) => new Promise(r => setTimeout(r, s * 1000))

export function extensionUrl(settings) {
  return '/?mock&settings=' + encodeURIComponent(JSON.stringify(settings))
}

/** Mounts the extension in `iframe` and resolves once pets exist. */
export async function mount(iframe, settings) {
  iframe.src = extensionUrl(settings)
  await new Promise(r => iframe.addEventListener('load', r, { once: true }))
  const win = iframe.contentWindow
  for (let i = 0; i < 100 && !(win.__world?.pets?.length); i++) await sleep(0.05)
  return new Stage(iframe)
}

export class Stage {
  constructor(iframe) {
    this.iframe = iframe
    this.win = iframe.contentWindow
    this.canvas = this.win.document.getElementById('gameCanvas')
    this.cursor = document.querySelector('.cursor')
    this.pos = { x: this.canvas.width * 0.5, y: this.canvas.height * 0.3 }
  }

  get world() { return this.win.__world }
  get mock() { return this.win.__mock }

  pets() { return this.world.pets.filter(p => p.intent !== 'leave') }
  hatched() { return this.pets().filter(p => p.eggCompletion >= 1) }
  eggs() { return this.pets().filter(p => p.eggCompletion < 1) }
  // Point roughly in the middle of a pet's body.
  bodyOf(pet) { return { x: pet.position.x, y: pet.position.y - pet.dimensions.y * 0.5 } }
  nearest(x) { return [...this.hatched()].sort((a, b) => Math.abs(a.position.x - x) - Math.abs(b.position.x - x))[0] }

  async settings(patch) {
    const s = this.win.tableau.extensions.settings
    const current = JSON.parse(s.get('settings') ?? '{}')
    for (const [group, values] of Object.entries(patch)) current[group] = { ...current[group], ...values }
    s.set('settings', JSON.stringify(current))
    await s.saveAsync()
  }

  // ---- fake cursor (screen recordings don't show the real one)
  placeCursor() {
    if (!this.cursor) return
    const frame = this.iframe.getBoundingClientRect()
    this.cursor.style.transform = `translate(${frame.left + this.pos.x}px, ${frame.top + this.pos.y}px)`
  }
  showCursor(on = true) { this.cursor?.classList.toggle('on', on); this.placeCursor() }
  press(on) { this.cursor?.classList.toggle('down', on) }

  fire(type, x, y, extra = {}) {
    const Ctor = type === 'dblclick' ? this.win.MouseEvent : this.win.PointerEvent
    this.canvas.dispatchEvent(new Ctor(type, { clientX: x, clientY: y, button: 0, pointerId: 1, bubbles: true, ...extra }))
  }

  /** Glide the cursor to (x, y) over `seconds`, sending pointermoves on the way. */
  async moveTo(x, y, seconds = 0.6) {
    const from = { ...this.pos }
    const steps = Math.max(1, Math.round(seconds * 60))
    for (let i = 1; i <= steps; i++) {
      const t = i / steps, e = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2
      this.pos = { x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e }
      this.placeCursor()
      this.fire('pointermove', this.pos.x, this.pos.y)
      await sleep(1 / 60)
    }
  }

  async click(x, y) {
    await this.moveTo(x, y)
    this.press(true); this.fire('pointerdown', x, y); await sleep(0.08)
    this.fire('pointerup', x, y); this.press(false)
  }

  async doubleClick(x, y) {
    await this.moveTo(x, y)
    for (let i = 0; i < 2; i++) {
      this.press(true); this.fire('pointerdown', x, y); await sleep(0.05)
      this.fire('pointerup', x, y); this.press(false); await sleep(0.06)
    }
    this.fire('dblclick', x, y)
  }

  /** Press, drag along to (x2, y2) and release: throws the ball or carries a pet. */
  async drag(x1, y1, x2, y2, seconds = 0.5, holdAtEnd = 0) {
    await this.moveTo(x1, y1)
    this.press(true); this.fire('pointerdown', x1, y1)
    await sleep(0.25)
    await this.moveTo(x2, y2, seconds)
    if (holdAtEnd) await sleep(holdAtEnd)
    this.fire('pointerup', x2, y2); this.press(false)
  }

  async throwBall() {
    const { width, height } = this.canvas
    await this.drag(width * 0.3, height * 0.55, width * 0.62, height * 0.25, 0.3)
  }

  /** Rub back and forth over a pet to pet it. */
  async pet(pet) {
    const b = this.bodyOf(pet)
    await this.moveTo(b.x, b.y)
    for (let i = 0; i < 6; i++) await this.moveTo(b.x + (i % 2 ? -14 : 14), b.y, 0.12)
  }
}

// ---- captions & cards

export function caption(text, sub = '') {
  const el = document.querySelector('.caption')
  el.classList.remove('in')
  void el.offsetWidth // restart the animation
  el.querySelector('.title').innerHTML = text
  el.querySelector('.sub').innerHTML = sub
  el.classList.add('in')
}

/** Little walking sprites for title cards. */
export function spriteRow(el, animals = ['dog', 'cat_orange', 'vizzy', 'dog_black', 'cat_grey']) {
  const frames = { dog: ['walk1', 'walk2'], dog_black: ['walk1', 'walk2'], dog_beige: ['walk1', 'walk2'], cat: ['walk1', 'walk2'], cat_orange: ['walk1', 'walk2'], cat_grey: ['walk1', 'walk2'], vizzy: ['walk_1', 'walk_2', 'walk_3'] }
  const imgs = animals.map(a => {
    const img = document.createElement('img')
    img.dataset.animal = a
    el.append(img)
    return img
  })
  let i = 0
  const tick = () => {
    i++
    imgs.forEach((img, n) => {
      const f = frames[img.dataset.animal]
      img.src = `/assets/${img.dataset.animal}/${f[(i + n) % f.length]}.png`
    })
  }
  tick()
  setInterval(tick, 180)
}

/** Runs `steps` ([seconds, fn]) on a shared clock; resolves when the last step is done. */
export async function timeline(steps) {
  const start = performance.now()
  for (const [at, fn] of steps) {
    const wait = at - (performance.now() - start) / 1000
    if (wait > 0) await sleep(wait)
    await fn()
  }
}
