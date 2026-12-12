import { add, axisAngle, clamp, cross, dot, len, mix3, mul, qmul, sub } from '../math'
import type { Body, V3 } from '../types'
import type { Box } from './spatial'

export interface Contact {
  normal: V3
  depth: number
  point: V3
}

const UP: V3 = [0, 1, 0]

export function limit(v: V3, speed: number): V3 {
  const squared = dot(v, v)
  return squared > speed * speed ? mul(v, speed / Math.sqrt(squared)) : v
}

export function advance(b: Body, dt: number) {
  b.v[1] -= 16 * dt
  b.v = mul(limit(b.v, 80), 1 - 0.055 * dt)
  b.p = add(b.p, mul(b.v, dt))
  b.spin = mul(limit(b.spin, 20), 1 - 0.23 * dt)
  // Integrate world-space angular velocity, then restore unit length.
  const [x, y, z] = mul(b.spin, dt * 0.5)
  const s = 1 / Math.sqrt(1 + x*x + y*y + z*z)
  b.q = qmul([x*s, y*s, z*s, s], b.q)
}

function radius(box: Box, n: V3) {
  const { axes, half } = box
  return Math.abs(dot(axes[0], n)) * half[0] +
         Math.abs(dot(axes[1], n)) * half[1] +
         Math.abs(dot(axes[2], n)) * half[2]
}

/** Project onto a contact face. Use its edge or corner when the box tilts. */
function support(box: Box, normal: V3, toward: V3): V3 {
  const delta = sub(toward, box.body.p)
  const p: V3 = [...box.body.p]
  for (let i = 0; i < 3; i++) {
    const axis = box.axes[i], h = box.half[i]
    const d = dot(axis, normal)
    const offset = Math.abs(d) > 0.04 ? Math.sign(d) * h : clamp(dot(delta, axis), -h, h)
    for (let j = 0; j < 3; j++) p[j] += axis[j] * offset
  }
  return p
}

export function ground(box: Box): Contact | null {
  const [x, y, z] = box.body.p
  const depth = box.extent[1] - y
  if (depth <= 0 || Math.abs(x) > 70 || Math.abs(z) > 72) return null
  return { normal: UP, depth, point: support(box, [0, -1, 0], box.body.p) }
}

/** A lone corner cannot hold a tilted vehicle at rest. Let gravity turn it
 * until a face meets the floor, then damp the final few degrees of rocking. */
export function seat(box: Box) {
  let axis = box.axes[0]
  for (const candidate of box.axes) {
    if (Math.abs(candidate[1]) > Math.abs(axis[1])) axis = candidate
  }
  const upright = Math.abs(axis[1])
  if (upright < 0.998) return false
  if (upright < 0.9999999) {
    const height = box.extent[1]
    const turn = cross(axis, UP)
    const angle = Math.acos(upright) * Math.sign(axis[1]) * 0.25
    box.body.q = qmul(axisAngle(turn, angle), box.body.q)
    box.orient()
    box.body.p[1] += box.extent[1] - height
  }
  return true
}

/** A long vehicle can bridge several piles, but must tip if every contact
 * lies on the same side of its centre of mass. */
export function balanced(center: V3, points: V3[]) {
  for (const axis of [0, 2]) {
    let min = Infinity, max = -Infinity
    for (const point of points) {
      min = Math.min(min, point[axis])
      max = Math.max(max, point[axis])
    }
    if (center[axis] < min - 0.18 || center[axis] > max + 0.18) return false
  }
  return true
}

/** Separating axes for two oriented boxes: six faces and nine edge pairs. */
export function contact(a: Box, b: Box): Contact | null {
  const delta = sub(a.body.p, b.body.p)
  let depth = Infinity, normal = UP
  for (let i = 0; i < 15; i++) {
    let axis: V3, extent: number, squared = 1
    if (i < 3) {
      axis = a.axes[i]
      extent = a.half[i] + radius(b, axis)
    } else if (i < 6) {
      axis = b.axes[i - 3]
      extent = b.half[i - 3] + radius(a, axis)
    } else {
      axis = cross(a.axes[Math.floor((i - 6) / 3)], b.axes[i % 3])
      squared = dot(axis, axis)
      if (squared < 1e-6) continue
      extent = radius(a, axis) + radius(b, axis)
    }
    const separation = dot(delta, axis)
    const overlap = extent - Math.abs(separation)
    if (overlap <= 0) return null
    // Prefer a stable face if an edge axis has almost the same depth.
    if (overlap * overlap < depth * depth * squared * 0.9999) {
      const scale = 1 / Math.sqrt(squared)
      depth = overlap * scale
      normal = mul(axis, separation < 0 ? -scale : scale)
    }
  }
  const onA = support(a, mul(normal, -1), b.closest(a.body.p))
  const onB = support(b, normal, onA)
  return { normal, depth, point: mix3(onA, onB, 0.5) }
}

function inverseInertia(box: Box, torque: V3): V3 {
  const omega: V3 = [0, 0, 0]
  for (let i = 0; i < 3; i++) {
    const axis = box.axes[i]
    const k = dot(axis, torque) * box.inertiaInv[i]
    for (let j = 0; j < 3; j++) omega[j] += axis[j] * k
  }
  return omega
}

function apply(box: Box, lever: V3, impulse: V3) {
  const body = box.body
  body.v = add(body.v, mul(impulse, 1 / body.mass))
  body.spin = add(body.spin, inverseInertia(box, cross(lever, impulse)))
}

export function push(box: Box, point: V3, velocityChange: V3) {
  apply(box, sub(point, box.body.p), mul(velocityChange, box.body.mass))
  box.body.spin = limit(box.body.spin, 15)
  box.asleep = false
  box.idle = 0
}

function resistance(box: Box, arm: V3, dir: V3) {
  const torque = cross(arm, dir)
  return 1 / box.body.mass + dot(torque, inverseInertia(box, torque))
}

function speedAt(box: Box, arm: V3) {
  return add(box.body.v, cross(box.body.spin, arm))
}

/** Resolve a closing contact, including torque and Coulomb friction. */
export function resolve(a: Box, b: Box | null, hit: Contact) {
  const { normal, depth, point } = hit
  const armA = sub(point, a.body.p), armB = b ? sub(point, b.body.p) : UP
  const relative = () => b ? sub(speedAt(a, armA), speedAt(b, armB)) : speedAt(a, armA)
  const closing = -dot(relative(), normal)
  if (b?.asleep && closing > 2.4 && a.body.mass * closing > b.body.mass * 0.8) {
    b.asleep = false
    b.idle = 0
  }
  const other = b?.body.dynamic && !b.asleep && !b.grouped ? b : null
  if (closing > 0) {
    const effective = (dir: V3) => resistance(a, armA, dir) + (other ? resistance(other, armB, dir) : 0)
    const transfer = (force: V3) => {
      apply(a, armA, force)
      if (other) apply(other, armB, mul(force, -1))
    }
    const restitution = closing < 1.7 ? 0 : 0.17
    const impulse = closing * (1 + restitution) / effective(normal)
    transfer(mul(normal, impulse))
    const v = relative()
    const tangent = sub(v, mul(normal, dot(v, normal)))
    const speed = len(tangent)
    if (speed > 0.001) {
      const dir = mul(tangent, 1 / speed)
      transfer(mul(dir, -Math.min(impulse * 0.6, speed / effective(dir))))
    }
  }
  // Positional correction does not change velocities or add kinetic energy.
  const correction = clamp(depth - 0.001, 0, 0.45) * 0.86
  const share = other ? other.body.mass / (other.body.mass + a.body.mass) : 1
  a.body.p = add(a.body.p, mul(normal, correction * share))
  if (other) other.body.p = sub(other.body.p, mul(normal, correction * (1 - share)))
  return closing
}
