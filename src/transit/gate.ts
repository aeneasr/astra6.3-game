import { euler } from '../math'
import { part, type Body, type Frame, type Part, type Physics, type V3, type World } from '../types'
import { Flood } from './water'

const iron = 0x29414a
const enamel = 0x207378
const brass = 0xfaaa25
const safety = 0xee5627
const sides = [-1, 1]
const axis = euler(Math.PI / 2, 0, 0)
const rear = euler(0, Math.PI, 0)

/** The ribs on the reservoir side become visible when a leaf tumbles out. */
function backing(parts: Part[], number: number) {
  for (const sign of sides) {
    parts.push(
      part([sign * 2.48, 0, -.65], [.046, 3.08, .27], 0x59777b, 'metal'),
      part([sign * 2.48, 0, .34], [.056, 3.08, .14], brass, 'paint'),
      part([0, sign * 1.58, -.65], [4.96, .047, .17], 0x526d71, 'metal'),
      part([0, sign * 1.38, -1.046], [4.84, .19, .092], 0x729396, 'metal'),
      part([sign * 2.24, 0, -1.064], [.21, 2.61, .13], 0x58777b, 'metal'),
      part([sign * 1.18, 0, -1.04], [.11, 2.61, .11], 0x729396, 'metal'),
    )
    for (const side of sides) {
      for (const x of [1.18, 2.24]) {
        parts.push(part([sign * x, side * 1.38, -1.133], [.14, .09, .14], 0x243b43, 'metal', { q: axis, shape: 'octagon' }))
      }
      parts.push(
        part([sign * .59, side * .73, -1.013], [1.04, 1.03, .04], 0x365962, 'paint'),
        part([sign * 1.68, side * .73, -1.013], [.79, 1.03, .04], 0x34565c, 'paint'),
        part([sign * 1.68, side * .82, -1.062], [.39, .16, .055], brass, 'paint', { q: euler(0, 0, -.72) }),
      )
    }
  }
  parts.push(
    part([0, 0, -1.062], [4.33, .18, .11], 0x476367, 'metal'),
    part([0, 0, -1.124], [1.86, .51, .084], iron, 'paint', { q: rear, label: 'LOCK 0' + number, ink: 0xffda73 }),
  )
}

/** Nine armored leaves transmit the pressure of the basin to the lock towers. */
function leaf(physics: Physics, col: number, row: number) {
  const center = col === 0 && row === 1
  const parts: Part[] = [
    part([0, 0, -.19], [4.96, 3.17, 1.64], iron, 'metal'),
    part([0, 0, .64], [4.65, 2.98, .15], enamel, 'paint'),
  ]
  for (const sign of sides) {
    parts.push(
      part([sign * 2.25, 0, .79], [.38, 3.15, .55], center ? brass : 0x5c9092, 'metal'),
      part([0, sign * 1.39, .87], [4.98, .34, .48], brass, 'paint'),
      part([0, sign * 1.36, 1.14], [4.85, .09, .11], 0xffda69, 'metal'),
      part([sign * 2.25, 0, 1.09], [.31, .76, .2], iron, 'metal'),
      part([sign * 2.25, 0, 1.24], [.19, .23, .19], 0x91a6a4, 'metal', { shape: 'octagon', q: axis }),
    )
    if (!center) {
      parts.push(part([sign * 1.07, 0, .84], [.25, 3.24, .26], 0x689599, 'metal',
        { q: euler(0, 0, sign * (row === 1 ? .74 : -.74)) }))
    }
  }
  if (center) {
    parts.push(
      part([0, 0, .83], [2.91, .39, 2.91], iron, 'metal', { shape: 'octagon', q: axis }),
      part([0, 0, 1.02], [2.59, .25, 2.59], safety, 'paint', { shape: 'octagon', q: axis }),
      part([0, 0, 1.15], [2.25, .16, 2.25], 0xffcb43, 'glow', { shape: 'octagon', q: axis, glow: 1.5 }),
      part([0, 0, 1.25], [2.07, .19, 2.07], iron, 'metal', { shape: 'octagon', q: axis }),
    )
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4
      parts.push(part([1.27 * Math.sin(a), 1.27 * Math.cos(a), 1.21], [.27, .23, .21], brass, 'metal', { q: euler(0, 0, -a) }))
    }
  } else {
    parts.push(part([0, 0, 1.03], [.45, .26, .45], iron, 'metal', { shape: 'octagon', q: axis }))
  }
  backing(parts, col + 2 + row * 3)
  return physics.add({
    p: [col * 5, row * 3.2 + 1.6, -69.6], size: [4.99, 3.2, 2.28], kind: 'gate', hp: 91, tag: 'lock', parts,
  })
}

function tower(physics: Physics, sign: number) {
  const parts: Part[] = [
    part([0, 0, 0], [2.76, 11.6, 3.32], 0xb9b8a8, 'concrete'),
    part([0, -4.63, 0], [2.79, 2.36, 3.85], 0x566367, 'concrete'),
    part([0, .43, 1.71], [1.73, 9.84, .43], iron, 'metal'),
    part([0, -.77, 1.96], [.75, 6.1, .75], 0xc3b99f, 'metal', { shape: 'cylinder' }),
    part([0, 3.42, 1.94], [1.09, 3.89, 1.09], brass, 'paint', { shape: 'octagon' }),
    part([0, 1.46, 1.94], [1.2, .47, 1.2], iron, 'metal', { shape: 'octagon' }),
    part([0, 5.41, 0], [3.19, .88, 4.12], safety, 'paint'),
    part([0, 6.07, 0], [2.73, .6, 3.71], iron, 'metal'),
    part([0, 7.09, 0], [2.59, 1.47, 3.58], 0x235a64, 'glass'),
    part([0, 7.98, 0], [3.15, .32, 4.16], 0xebe1c7, 'metal'),
    part([0, 8.29, 0], [.51, .42, .51], 0xff5d2f, 'glow', { shape: 'cylinder', glow: 1.4 }),
  ]
  for (const side of sides) {
    parts.push(
      part([side * 1.16, .44, 1.67], [.31, 8.82, .46], safety, 'paint'),
      part([side * 1.16, .68, 1.91], [.088, 7.7, .07], 0x89ffec, 'glow', { glow: 1.25 }),
      part([side * 1.27, 7.06, 1.74], [.16, 1.54, .16], iron, 'metal'),
    )
  }
  for (let i = 0; i < 7; i++) {
    const y = -4.34 + 1.12 * i
    parts.push(part([0, y, 1.95], [.92, .16, .92], iron, 'metal', { shape: 'octagon' }))
  }
  // Include the control room in the collision box so a grapple lands on its roof.
  for (const piece of parts) piece.p[1] -= 1.17
  return physics.add({ kind: 'gate', p: [8.9 * sign, 6.97, -69.8], size: [2.78, 13.94, 3.96], hp: 129, parts })
}

function gantry(physics: Physics) {
  const parts: Part[] = [
    part([0, -.49, 0], [15, .38, 3.69], iron, 'metal'),
    part([0, .18, 0], [15, 1.11, 2.57], safety, 'paint'),
    part([0, .17, 1.44], [9.44, 1.09, .34], 0x153941, 'paint', { label: 'TIDAL GATE', ink: 0xfff6cf }),
    part([0, .84, 0], [15, .21, 3.61], brass, 'paint'),
  ]
  for (const s of sides) {
    parts.push(
      part([6.11 * s, .16, 1.45], [1.94, .94, .34], safety, 'paint', { label: '03' }),
      part([0, 1.95, 1.52 * s], [15, .083, .083], brass, 'metal'),
      part([0, 1.48, 1.52 * s], [15, .057, .057], iron, 'metal'),
    )
    for (let i = -7; i <= 7; i += 2) {
      parts.push(part([i, 1.44, 1.52 * s], [.081, 1.08, .081], brass, 'metal'))
    }
  }
  return physics.add({ kind: 'gate', p: [0, 10.29, -69.62], size: [15, 1.36, 3.51], hp: 125, parts })
}

function basin(physics: Physics) {
  const parts: Part[] = [
    part([0, 0, -14.2], [44, 11.71, 1.41], 0x839295, 'concrete'),
    part([0, 5.64, -14.2], [44, .48, 1.89], iron, 'metal'),
  ]
  for (const sign of sides) {
    parts.push(
      part([sign * 21.4, 0, 0], [1.31, 11.71, 28.4], 0x839295, 'concrete'),
      part([sign * 21.4, 5.64, 0], [1.76, .49, 28.4], iron, 'metal'),
    )
    for (let i = 0; i < 4; i++) parts.push(part([sign * 22, 0, 11.8 - 7.7 * i], [1.39, 11.72, 1.21], 0x758588, 'concrete'))
    const face: Part[] = [
      part([0, 0, 0], [11.69, 9.3, 3.72], 0xb2b0a8, 'concrete'),
      part([0, 4.55, 0], [11.69, .42, 4], iron, 'metal'),
      part([0, -3.58, 0], [11.69, 2.14, 4.02], 0x6a7779, 'concrete'),
    ]
    for (let i = -5; i <= 5; i += 2) {
      face.push(part([i, 0, 1.92], [.43, 8.72, .37], 0x808a89, 'concrete'))
    }
    physics.add({ kind: 'terrain', p: [sign * 16.15, 4.65, -69.85], size: [11.69, 9.3, 4], parts: face })
  }
  physics.add({ kind: 'decor', p: [0, 3.56, -85.8], size: [45, 12, 30], parts })
}

export class TidalGate {
  readonly socket: V3 = [0, 4.8, -67.84]
  private readonly locks: Body[] = []
  private readonly supports: Body[]
  private readonly bridge: Body
  private readonly flood: Flood
  private rupture = 0

  constructor(private readonly world: World) {
    const physics = world.physics
    basin(physics)
    for (let i = -1; i <= 1; i++) {
      for (let j = 0; j < 3; j++) this.locks.push(leaf(physics, i, j))
    }
    this.supports = sides.map(sign => tower(physics, sign))
    this.bridge = gantry(physics)
    this.flood = new Flood(world)
  }

  get breached() { return this.rupture > 0 }

  step(dt: number) {
    const physics = this.world.physics
    const pierLost = this.supports.some(body => body.dead || body.dynamic)
    if (pierLost && !this.bridge.dead && !this.bridge.dynamic) {
      physics.release(this.bridge, [0, -2, 2.4], [.32, .25, .47])
    }
    if (!this.breached) {
      const failed = this.bridge.dead || this.bridge.dynamic || this.locks.some(body => body.dead || body.dynamic)
      if (!failed) return
      physics.events.push({ type: 'flood', p: [0, 4, -68], power: 3, dir: [0, 0, 1], material: 'water' })
    }
    this.rupture += dt
    if (this.rupture < 1) {
      for (const leaf of this.locks) {
        const [x, y] = leaf.p
        if (leaf.dead || leaf.dynamic || this.rupture < .028 * Math.abs(x) + .019 * y) continue
        // The lowest leaves see the most pressure and break away first.
        physics.release(leaf, [x * .56, 2.7 + Math.sin(leaf.id), 21 - y],
          [1.22 + .26 * Math.cos(leaf.id), -.18 * x, .51 * Math.sin(leaf.id)])
      }
    }
    this.flood.step(dt)
  }

  draw(frame: Frame) {
    this.flood.draw(frame)
    if (Math.sin(this.world.time * 4.3) < 0) return
    for (const body of this.supports) {
      if (body.dead || body.dynamic) continue
      frame.sprites.push({ p: [body.p[0], 14.19, -69.8], kind: 'light', size: 2.25, alpha: .9, color: 0xff4c29 })
    }
  }
}
