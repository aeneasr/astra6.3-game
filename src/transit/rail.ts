import { add, clamp, euler } from '../math'
import { part, type Body, type Frame, type Part, type Physics, type World } from '../types'
import { coachParts } from './train'

const steel = 0x375261
const steelEdge = 0x6a8087
const dark = 0x253642
const yellow = 0xffb939
const silverPaint = 0xced8d6
const sides = [-1, 1]
const rear = euler(0, Math.PI, 0)
const speed = 15
const spacing = 11.6

function pier(physics: Physics, x: number) {
  const parts: Part[] = [
    part([0, 0, 0], [1.73, 6.93, 2.12], 0xb9b6aa, 'concrete', { shape: 'octagon' }),
    part([0, -3.09, 0], [2.26, .82, 2.79], 0x777e81, 'concrete', { shape: 'octagon' }),
    part([0, -2.54, 0], [1.98, .36, 2.48], steel, 'metal', { shape: 'octagon' }),
    part([0, 2.59, 0], [2.24, .45, 2.84], 0xbbc0b8, 'concrete'),
    part([0, 3.03, 0], [2.74, .52, 4.12], steel, 'metal'),
    part([0, 3.37, 0], [2.97, .17, 4.37], dark, 'metal'),
  ]
  for (const sign of sides) {
    parts.push(
      part([0, 2.12, sign * 1.25], [1.8, .38, 1.37], steel, 'metal', { q: euler(-sign * .69, 0, 0) }),
      part([0, -2.98, sign * 1.4], [1.02, .38, .06], yellow, 'paint'),
      part([0, .41, sign * 1.065], [.8, 1.1, .06], steel, 'metal',
        { label: 'P' + Math.round(Math.abs(x)), q: sign > 0 ? undefined : rear }),
      part([0, .89, sign * 1.108], [.78, .09, .04], yellow, 'paint'),
      part([0, -1.65, sign * 1.07], [.85, .91, .095], 0xf3a235, 'paint'),
      part([sign * .88, .02, .19], [.12, 4.66, .18], steelEdge, 'metal'),
      part([sign * .88, -.95, .19], [.2, .75, .52], steel, 'metal'),
    )
    for (let i = -1; i <= 1; i++) {
      parts.push(part([i * .27, -1.65, sign * 1.13], [.12, .91, .035], dark, 'paint', { q: euler(0, 0, -.26) }))
    }
  }
  return physics.add({ kind: 'rail', tag: 'pier', p: [x, 3.5, 7], size: [1.82, 7, 2.3], hp: 91, parts })
}

function track(physics: Physics, x: number, length: number) {
  const parts: Part[] = [
    part([0, .18, 0], [length, .48, 4.04], 0x879291, 'concrete'),
    part([0, -.33, 0], [length, .55, 1.76], dark, 'metal'),
    part([0, .47, 0], [length, .15, 2.95], 0x5c5b55, 'stone'),
  ]
  const bays = Math.ceil(length / 1.8)
  const step = length / bays
  for (const sign of sides) {
    const z = sign * 2.11
    parts.push(
      part([0, .67, sign * .92], [length, .16, .15], steelEdge, 'metal'),
      part([0, .65, sign * 1.5], [length, .095, .15], 0xc27943, 'metal'),
      part([0, -.095, sign * 1.94], [length, 1.08, .26], steel, 'metal'),
      part([0, -.65, sign * 1.92], [length, .17, .58], dark, 'metal'),
      part([0, .43, z], [length, .12, .32], steelEdge, 'metal'),
      part([0, .55, z], [length, .1, .28], yellow, 'paint'),
      part([0, .89, z], [length, .044, .044], steelEdge, 'metal'),
      part([0, 1.25, z], [length, .077, .077], steelEdge, 'metal'),
      part([0, -.3, sign * 1.17], [length, .16, .16], 0xa96434, 'metal'),
    )
    for (let i = 0; i < bays; i++) {
      const beam = step * (i + .5) - length * .5
      parts.push(
        part([beam, -.09, z], [.13, 1.05, .18], steelEdge, 'metal'),
        part([beam, .91, z], [.073, .68, .073], steelEdge, 'metal'),
        part([beam, -.43, z + sign * .102], [.25, .085, .05], silverPaint, 'paint'),
      )
    }
    if (Math.abs(x) < .1) {
      parts.push(
        part([0, -.05, sign * 2.23], [2.12, .8, .13], 0xffe6a8, 'paint'),
        part([0, -.05, sign * 2.31], [1.98, .69, .054], dark, 'paint',
          { label: '6.9 m', q: sign > 0 ? undefined : rear, ink: 0xffe6a8 }),
      )
    }
  }
  for (let i = 0; i < bays * 2; i++) {
    const beam = step * .5 * (i + .5) - length * .5
    parts.push(part([beam, .55, 0], [.23, .11, 2.72], 0x514f48, 'wood'))
    if (i % 2 === 0) parts.push(part([beam, -.39, 0], [.16, .57, 3.73], steel, 'metal'))
  }
  parts.push(
    part([0, -.63, 0], [2.15, .16, .62], dark, 'metal'),
    part([0, -.72, 0], [1.88, .055, .39], 0xffdfb1, 'glow', { glow: 1.8 }),
  )
  return physics.add({ kind: 'rail', tag: 'span', p: [x, 7.75, 7], size: [length - .01, 1.5, 4.24], hp: 106, parts })
}

/** Covered harbor approaches hide the join between successive freight runs. */
function approach(physics: Physics, sign: number) {
  const parts: Part[] = [
    part([0, -.75, 0], [80, 1.5, 5.8], steel, 'metal'),
    part([0, 5.26, 0], [80, .54, 5.85], steel, 'roof'),
    part([-39.93 * sign, 5.04, 0], [.5, 1.08, 6.2], 0xbd4e2a, 'metal'),
    part([-40.23 * sign, 5.04, 0], [3.99, .8, .14], dark, 'paint',
      { label: 'PORT LIMIT', ink: 0xffe69b, q: euler(0, -sign * Math.PI / 2, 0) }),
    part([-30 * sign, 2.5, 0], [.2, 5, 5.5], 0x0b121c, 'plain'),
  ]
  for (const side of sides) {
    parts.push(
      part([0, 2.44, side * 2.65], [80, 5, .42], dark, 'metal'),
      part([0, 4, side * 2.88], [80, 1.11, .13], 0x6b8f96, 'glass'),
      part([-39.91 * sign, 2.38, side * 2.7], [.58, 4.82, .57], 0xbd4e2a, 'metal'),
      part([-40.22 * sign, 2.64, side * 2.61], [.075, 2.67, .13], 0xffdd94, 'glow'),
      part([-40.23 * sign, 5.04, side * 2.54], [.22, .72, .72], dark, 'metal'),
      part([-40.36 * sign, 5.04, side * 2.54], [.44, .12, .44], 0xff4423, 'glow',
        { shape: 'cylinder', q: euler(0, 0, Math.PI / 2), glow: 2 }),
      part([-40.1 * sign, 5.64, side * 2.54], [.67, .15, .95], steelEdge, 'metal'),
    )
    for (let x = -37.5; x < 40; x += 5) {
      parts.push(part([x, 2.45, side * 2.96], [.26, 5.16, .26], steelEdge, 'metal'))
    }
  }
  for (let x = -36; x < 40; x += 16) {
    parts.push(part([x, -6.24, 0], [3.1, 9.55, 4.37], 0x8a9599, 'concrete'))
  }
  physics.add({ kind: 'decor', p: [sign * 114, 8.5, 7], size: [81, 22, 6], parts })
}

type Bay = { left?: Body; right?: Body; start: number; end: number; decks: Body[]; dropSide: number }
type Failure = { first: number; side: number; yaw: number; elapsed: number; track: boolean }

function detached(body?: Body) {
  return body && (body.dynamic || body.dead)
}

export class Rail {
  private readonly bays: Bay[] = []
  private readonly cars: Body[] = []
  private failure?: Failure
  private approachHorn = true
  private head = 5

  constructor(private readonly world: World) {
    const physics = world.physics
    const xs = [-74, -66.5, -52.5, -35.5, -28, -10.5, 10.5, 28, 35.5, 52.5, 66.5, 74]
    const piers = xs.map(x => Math.abs(x) < 70 ? pier(physics, x) : undefined)
    for (let i = 1; i < xs.length; i++) {
      const gap = xs[i] - xs[i - 1]
      const count = Math.ceil(gap / 7.5)
      const decks: Body[] = []
      for (let j = 0; j < count; j++) decks.push(track(physics, xs[i - 1] + (j + .5) * gap / count, gap / count))
      this.bays.push({ left: piers[i - 1], right: piers[i], start: xs[i - 1], end: xs[i], decks, dropSide: 0 })
    }
    for (const side of sides) approach(physics, side)
    for (let i = 0; i < 5; i++) {
      const body = physics.add({
        kind: 'train', p: [this.head - spacing * i, 10.5, 7], kinematic: true,
        size: [10.96, 3.8, 3.22], parts: coachParts(i),
      })
      body.v = [speed, 0, 0]
      this.cars.push(body)
    }
    world.train = this.cars[0].p
  }

  get socket() { return add(this.cars[1].p, [0, .48, 1.48]) }

  private checkTrack() {
    const physics = this.world.physics
    for (const bay of this.bays) {
      if (bay.dropSide) continue
      const west = detached(bay.left)
      const east = detached(bay.right)
      if (!west && !east && !bay.decks.some(detached)) continue
      // Remember which side lost its support, even if the next train is far away.
      const blast = physics.events.find(e => e.type === 'blast' && e.p[0] > bay.start - 4 && e.p[0] < bay.end + 4)
      bay.dropSide = blast && blast.p[2] < 7 ? -1 : 1
      for (const deck of bay.decks) {
        if (detached(deck)) continue
        const tilt = west ? 1 : east ? -1 : Math.sin(deck.id)
        physics.release(deck, [tilt, -1.2, Math.sin(deck.id) * 1.4], [.24, .13, tilt * .64])
      }
      const middle = bay.decks[Math.floor(bay.decks.length / 2)]
      physics.events.push({ type: 'collapse', p: [...middle.p], power: 1.45, material: 'metal' })
    }
  }

  private checkTrain() {
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i]
      const broken = this.bays.find(bay => bay.dropSide && car.p[0] + 3.55 > bay.start && car.p[0] - 3.55 < bay.end)
      if (!broken && !detached(car) && car.maxHp - car.hp < 45) continue
      const blast = this.world.physics.events.find(e => e.type === 'blast' &&
        Math.abs(e.p[0] - car.p[0]) < 8 && Math.abs(e.p[1] - car.p[1]) < 4 && Math.abs(e.p[2] - 7) < 5)
      const side = blast ? Math.sign(blast.p[2] - 7) || 1 : broken?.dropSide ?? 1
      const yaw = blast ? clamp((car.p[0] - blast.p[0]) * .12, -.6, .6) : 0
      this.failure = { first: i, side, yaw, elapsed: 0, track: !!broken }
      this.world.derailed = true
      this.world.train = null
      this.world.physics.events.push({
        type: 'derail', p: [...car.p], dir: [1, -.2, this.failure.side * .4], power: 2.4, material: 'metal',
      })
      return
    }
  }

  step(dt: number) {
    this.checkTrack()
    if (!this.failure) this.checkTrain()
    const failure = this.failure
    if (failure && failure.elapsed > 1) return
    if (failure) failure.elapsed += dt
    this.head += speed * dt
    if (!failure && this.head > 133) {
      this.head -= 226
      this.approachHorn = true
    }
    if (this.approachHorn && this.head >= -45 && !failure) {
      this.world.physics.events.push({ type: 'train', p: [...this.cars[0].p], power: 1.2, dir: [1, 0, 0] })
      this.approachHorn = false
    }
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i]
      if (detached(car)) continue
      car.p[0] = this.head - spacing * i
      if (!failure) continue
      // The couplings part in sequence. From here contact and gravity drive each car.
      const distance = Math.abs(i - failure.first)
      if (failure.elapsed < distance * .135) continue
      const sign = failure.side * (distance % 2 ? -1 : 1)
      const vertical = failure.track && !distance ? -2.7 : 2.2 + distance * .4
      const speedX = (i < failure.first ? 1 : .86) * speed
      this.world.physics.release(car, [speedX, vertical, sign * (6.6 - .4 * distance)],
        [sign * 1.37, sign * (.42 + failure.yaw / (distance + 1)), distance % 2 ? .72 : -.81])
    }
  }

  draw(frame: Frame) {
    if (!this.world.train) return
    const x = this.head + 5.65
    if (Math.abs(x) > 76) return
    for (const sign of sides) {
      frame.sprites.push({ p: [x, 10.33, 7 + sign * 1.03], size: 1.46, kind: 'light', color: 0xffe6b3, alpha: .8 })
    }
    frame.lights.push({ p: [x + 1.6, 9.9, 7], color: 0xffedd4, radius: 5.8, power: 1.8 })
  }
}
