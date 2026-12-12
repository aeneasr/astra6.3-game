import { add, axisAngle, clamp, cross, dot, IDENTITY, len, mul, norm, qmul, rotate, sub } from '../math'
import type { Body, Event, Q4, V3 } from '../types'
import { contact } from './contact'
import type { Box, Grid } from './spatial'

interface Member {
  box: Box
  offset: V3
  rotation: Q4
  strain: number
}

/**
 * An overloaded frame moves as a connected section until contact shears
 * individual pieces away. Keep all original colliders so rooms stay open
 * and the player can still target any panel as it falls.
 */
export class FallingSection {
  private readonly members: Member[]
  private readonly pivot: V3
  private readonly axis: V3
  private readonly acceleration: number
  private readonly min: V3 = [Infinity, Infinity, Infinity]
  private readonly max: V3 = [-Infinity, -Infinity, -Infinity]
  private speed = 0
  private rate = 0
  private angle = 0
  private landed = false

  constructor(boxes: Box[], offset: V3, private readonly floor: number, random: () => number) {
    for (const box of boxes) {
      for (let i = 0; i < 3; i++) {
        this.min[i] = Math.min(this.min[i], box.body.p[i] - box.extent[i])
        this.max[i] = Math.max(this.max[i], box.body.p[i] + box.extent[i])
      }
    }
    this.pivot = mul(add(this.min, this.max), 0.5)
    this.pivot[1] = this.min[1]
    this.axis = norm([offset[2], 0, -offset[0]])
    // Measure inertia from the actual floor masses. A thin antenna above
    // a setback must not give the tower the inertia of a solid block.
    let inertia = 0, mass = 0
    this.members = boxes.map(box => {
      const { body } = box
      const r = sub(body.p, this.pivot)
      const arm = cross(this.axis, r)
      inertia += body.mass * (dot(arm, arm) + dot(body.size, body.size) / 12)
      mass += body.mass
      box.grouped = true
      body.dynamic = true
      // Glazing can tear free early. Upper panels have a longer lever arm.
      const strain = body.kind === 'window' ? (0.13 + random() * 1.1) / (0.6 + r[1] / 26) : Infinity
      return { box, offset: r, rotation: body.q, strain }
    })
    this.acceleration = clamp(16 * len(offset) * mass / inertia, 0, 0.86)
  }

  private strikesNeighbour(box: Box, grid: Grid) {
    const [x, , z] = box.body.p
    if (x > this.min[0] - 0.5 && x < this.max[0] + 0.5 &&
        z > this.min[2] - 0.5 && z < this.max[2] + 0.5) return false
    return grid.nearby(box.body.p, box.extent).some(other =>
      other.body.solid && !other.body.dynamic && contact(box, other))
  }

  step(dt: number, grid: Grid, drop: (body: Body) => void, events: Event[]) {
    this.speed -= 16 * dt
    this.pivot[1] += this.speed * dt
    this.rate = Math.min(0.56, this.rate + this.acceleration * dt)
    this.angle += this.rate * dt
    const q = axisAngle(this.axis, this.angle)
    const spin = mul(this.axis, this.rate)
    const axes = [rotate(q, [1, 0, 0]), rotate(q, [0, 1, 0]), rotate(q, [0, 0, 1])]
    let remaining = 0
    for (const member of this.members) {
      const { box, offset, rotation } = member
      const b = box.body
      if (b.dead || !box.grouped) continue
      const r = rotate(q, offset)
      b.p = add(this.pivot, r)
      b.q = rotation === IDENTITY ? q : qmul(q, rotation)
      b.spin = spin
      b.v = cross(spin, r)
      b.v[1] += this.speed
      grid.sync(box, rotation === IDENTITY ? axes : undefined)
      // Hand off to the contact solver shortly before reaching the next
      // deck. Debris then collides, tumbles and stacks independently.
      const landing = b.p[1] - box.extent[1] < this.floor + 0.8 - this.speed * dt
      if (landing && !this.landed) {
        this.landed = true
        events.push({
          type: 'collapse', p: [this.pivot[0], this.floor, this.pivot[2]],
          size: sub(this.max, this.min), power: clamp(this.members.length / 180, 1.7, 3),
        })
      }
      if (!landing && this.angle > member.strain) {
        const side = box.half[0] < box.half[2] ? 0 : 2
        const outward = Math.sign(offset[side])
        b.v[side] += outward * (3 + this.rate * 6)
        b.spin = add(spin, cross([0, 2, 0], mul(axes[side], outward)))
        drop(b)
      } else if (landing || this.strikesNeighbour(box, grid)) {
        drop(b)
      } else {
        this.members[remaining++] = member
      }
    }
    this.members.length = remaining
    return remaining
  }
}
