import { add, clamp, dot, inverse, len, mul, rotate, sub } from '../math'
import type { Body, Physics, Player, V3 } from '../types'

const radius = .32
const height = 1.84
const segment = height / 2 - radius
const step = .41
const up: V3 = [0, 1, 0]
export const districtX = 70 - radius
export const districtZ = 72 - radius

// Loose chips must not block the camera, pin the player or become moving stairs.
export function blocks(b: Body) {
  return b.solid && (b.kind !== 'rubble' || (b.mass >= 180 && len(b.v) < 3))
}

// The closest point on the vertical capsule segment to an oriented box.
// In box space, squared distance to the box is a convex function of height.
// Most of the city stays upright, so it only needs one clamp.
function contact(p: V3, b: Body) {
  const q = inverse(b.q)
  const c = rotate(q, sub(add(p, [0, height / 2, 0]), b.p))
  const axis = rotate(q, up)
  const half = mul(b.size, .5)
  const upright = Math.abs(axis[1]) > .999999
  let t = clamp(-c[1] * axis[1], -segment, segment)
  if (!upright) {
    let lo = -segment, hi = segment
    for (let i = 0; i < 10; i++) {
      t = (lo + hi) / 2
      let derivative = 0
      for (let j = 0; j < 3; j++) {
        const x = c[j] + t * axis[j]
        derivative += axis[j] * (x - clamp(x, -half[j], half[j]))
      }
      if (derivative > 0) hi = t
      else lo = t
    }
  }
  const d = add(c, mul(axis, t))
  for (let i = 0; i < 3; i++) d[i] -= clamp(d[i], -half[i], half[i])
  const gap = len(d)
  let depth = radius - gap
  let normal: V3
  if (gap > .00001) {
    normal = rotate(b.q, mul(d, 1 / gap))
  } else {
    // A falling section may move right through the centre line in one tick.
    // Exit through the nearest face that clears the whole capsule.
    let nearest = Infinity
    normal = [0, 0, 0]
    let face = 0
    for (let i = 0; i < 3; i++) {
      const overlap = half[i] + Math.abs(axis[i]) * segment - Math.abs(c[i])
      if (overlap < nearest) {
        nearest = overlap
        face = i
      }
    }
    normal[face] = c[face] < 0 ? -1 : 1
    normal = rotate(b.q, normal)
    depth = radius + nearest
  }
  const over = upright && d[0] * d[0] + d[2] * d[2] < radius * radius
  return { normal, depth, over }
}

function inDistrict(p: V3) {
  p[0] = clamp(p[0], -districtX, districtX)
  p[2] = clamp(p[2], -districtZ, districtZ)
}

// A collapse can wedge the capsule between two solids with no valid contact
// solution. Find room next to the pile before trying progressively higher up.
function escape(physics: Physics, player: Player) {
  const stride = 2 * radius
  for (let rise = 0; rise < 18; rise += stride) {
    for (let i = 0; i < 17; i++) {
      const a = i * Math.PI / 4
      const r = stride * Math.ceil(i / 8)
      const p = add(player.p, [r * Math.cos(a), rise, r * Math.sin(a)])
      inDistrict(p)
      const boxes = physics.query(add(p, [0, height / 2, 0]), [2 * radius, height, 2 * radius])
      if (boxes.some(b => blocks(b) && contact(p, b).depth > .01)) continue
      player.p = p
      player.v = [0, 1.5, 0]
      return
    }
  }
}

/** Integrate in short substeps, then slide along walls and land on walkable faces. */
export function move(physics: Physics, player: Player, dt: number, deck: Body | null, water: number) {
  const drift = deck && !deck.dead ? deck.v : [0, 0, 0] as V3
  const count = Math.max(1, Math.ceil(len(add(player.v, drift)) * dt / .19))
  const h = dt / count
  const ground = Math.max(0, water - .75)
  let support: Body | null = null
  for (let tick = 0; tick < count; tick++) {
    const anchor = player.grounded && player.v[1] <= 0
    player.p = add(player.p, mul(add(player.v, drift), h))
    const p = player.p
    inDistrict(p)
    const boxes = physics.query(add(p, [0, height / 2, 0]), [.8, height + 2 * step + .1, .8]).filter(blocks)
    player.grounded = false
    support = null
    let stuck = false
    let tread = ground
    let lower: Body | null = null
    for (let pass = 0; pass < 4; pass++) {
      let changed = false
      if (p[1] <= ground + (anchor ? .1 : .001) && player.v[1] <= 0) {
        p[1] = ground
        player.v[1] = 0
        player.grounded = true
      }
      for (const b of boxes) {
        const { normal: n, depth, over } = contact(p, b)
        const rise = b.p[1] + b.size[1] / 2 - p[1]
        if (anchor && depth < 0 && n[1] > .59) {
          const top = p[1] + (over ? rise : depth / n[1])
          if (top > tread) {
            tread = top
            lower = b
          }
        }
        if (over && player.v[1] <= 0 && rise >= -.001 && rise <= (anchor ? step : .2)) {
          p[1] += rise
          support = b
          player.grounded = true
          player.v[1] = 0
          continue
        }
        if (depth < .00001) continue
        changed = true
        if (n[1] > .59 && player.v[1] <= 0) {
          // Project vertically on slopes to avoid idle sliding.
          p[1] += depth / n[1]
          player.v[1] = 0
          player.grounded = true
          support = b
        } else {
          for (let i = 0; i < 3; i++) p[i] += n[i] * depth
          const inward = Math.min(0, dot(player.v, n))
          player.v = sub(player.v, mul(n, inward))
        }
      }
      inDistrict(p)
      if (!changed) break
      if (pass === 3) stuck = p[1] < -.04 || boxes.some(b => contact(p, b).depth > .08)
    }
    // Keep both feet on descending steps instead of bouncing down the flight.
    if (anchor && !player.grounded && p[1] - tread <= step && p[1] >= tread) {
      p[1] = tread
      player.v[1] = 0
      player.grounded = true
      support = lower
    }
    if (stuck) {
      p[1] = Math.max(p[1], ground)
      escape(physics, player)
      player.grounded = false
      return null
    }
  }
  return support
}

/** Sweep a camera with a small near-plane margin against each candidate box. */
export function boomFraction(physics: Physics, eye: V3, arm: V3, ignored?: Body) {
  const span: V3 = [Math.abs(arm[0]) + .4, Math.abs(arm[1]) + .4, Math.abs(arm[2]) + .4]
  let reach = 1
  for (const b of physics.query(add(eye, mul(arm, .5)), span)) {
    if (b === ignored || !blocks(b)) continue
    const q = inverse(b.q)
    const start = rotate(q, sub(eye, b.p))
    const ray = rotate(q, arm)
    let near = 0, far = reach
    for (let i = 0; i < 3 && near <= far; i++) {
      const h = b.size[i] / 2 + .16
      const d = ray[i]
      if (Math.abs(d) < 1e-8) {
        if (Math.abs(start[i]) > h) far = -1
      } else {
        near = Math.max(near, (-Math.sign(d) * h - start[i]) / d)
        far = Math.min(far, (Math.sign(d) * h - start[i]) / d)
      }
    }
    if (near <= far) reach = near
  }
  return reach
}
