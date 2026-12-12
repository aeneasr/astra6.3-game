import { add, len, mul, sub } from '../math'
import type { Body, V3 } from '../types'
import type { Box } from './spatial'

interface Plate {
  body: Body
  foundation: boolean
  bearings: Body[]
  capacity: number
  adjacent: Plate[]
  supported: boolean
}

interface Floor {
  level: number
  height: number
  anchors: { body: Body, links: Body[] }[]
  plates: Plate[]
  bearings: Body[]
  capacity: number
  center: V3
  radius: number
  failed: boolean
}

interface Structure {
  levels: Map<number, Box[]>
  floors?: Floor[]
  checkAt: number
}

function fixed(body: Body) {
  return !body.dead && !body.dynamic
}

function strength(body: Body) {
  if (body.kind === 'column') return 1.5
  if (body.kind === 'wall') return 0.6
  if (body.kind === 'window') return 0.08
  return 0
}

function gap(a: Box, b: Box, axis: number) {
  return Math.abs(a.body.p[axis] - b.body.p[axis]) - a.extent[axis] - b.extent[axis]
}

function touches(a: Box, b: Box) {
  const x = gap(a, b, 0), z = gap(a, b, 2)
  if (x > 0.04 || z > 0.04) return false
  const y = gap(a, b, 1)
  // Edge contact alone cannot carry weight, for example between treads.
  return y <= 0.04 && Number(x < -0.02) + Number(y < -0.02) + Number(z < -0.02) >= 2
}

function foot(box: Box) {
  return box.body.p[1] - box.extent[1]
}

function center(bearings: Body[], capacity: number): V3 {
  let total: V3 = [0, 0, 0]
  for (const body of bearings) total = add(total, mul(body.p, strength(body)))
  return mul(total, capacity ? 1 / capacity : 0)
}

// A pane needs a sill, lintel or jamb. A raised fitting or tread must have
// a path to the floor via contacts below it. Requiring a lower base avoids
// cycles such as two detached steps holding each other up.
function anchors(box: Box, boxes: Box[], slabs: Box[]): Body[] {
  if (box.body.kind === 'window') {
    const frame = boxes.filter(b => (b.body.kind === 'wall' || b.body.kind === 'column') && touches(box, b))
    if (frame.length) return frame.map(b => b.body)
  }
  const direct = slabs.filter(slab => touches(box, slab))
  if (direct.length) return direct.map(slab => slab.body)

  const lower = boxes.filter(b => b.body.kind !== 'slab' && b.body.kind !== 'window' && foot(b) < foot(box) - 0.01)
  const contacts = lower.filter(b => touches(box, b))
  if (contacts.length) return contacts.map(b => b.body)

  // Cantilevered balconies and signs have thin brackets outside their boxes.
  const brackets = [...slabs, ...lower].filter(b =>
    gap(box, b, 1) <= 0.04 && gap(box, b, 0) <= 0.5 && gap(box, b, 2) <= 0.5)
  return brackets.map(b => b.body)
}

// Build the load paths once, on first damage, before any part can move.
function connect(levels: Map<number, Box[]>): Floor[] {
  const floors: Floor[] = []
  for (const [level, boxes] of levels) {
    const slabs = boxes.filter(box => box.body.kind === 'slab')
    const below = (levels.get(level - 1) ?? []).filter(box => strength(box.body) > 0)
    const floor: Floor = {
      level, height: slabs.length ? slabs[0].body.p[1] + slabs[0].extent[1] : 0,
      plates: [], anchors: [], bearings: [], capacity: 0,
      center: [0, 0, 0], radius: 1, failed: false,
    }
    for (const box of boxes) {
      if (box.body.kind !== 'slab') {
        floor.anchors.push({ body: box.body, links: anchors(box, boxes, slabs) })
      }
    }
    for (const slab of slabs) {
      const bearings = below.filter(b => touches(slab, b)).map(b => b.body)
      const capacity = bearings.reduce((sum, body) => sum + strength(body), 0)
      floor.plates.push({ body: slab.body, foundation: level === 0, bearings, capacity, adjacent: [], supported: true })
    }
    for (let i = 0; i < slabs.length; i++) {
      for (let j = 0; j < i; j++) {
        const x = gap(slabs[i], slabs[j], 0), z = gap(slabs[i], slabs[j], 2)
        if (Math.max(x, z) > 0.35 || Math.min(x, z) > -0.5) continue
        floor.plates[i].adjacent.push(floor.plates[j])
        floor.plates[j].adjacent.push(floor.plates[i])
      }
    }
    floor.bearings = [...new Set(floor.plates.flatMap(plate => plate.bearings))]
    for (const body of floor.bearings) floor.capacity += strength(body)
    floor.center = center(floor.bearings, floor.capacity)
    for (const body of floor.bearings) {
      const d = sub(body.p, floor.center)
      floor.radius = Math.max(floor.radius, Math.abs(d[0]), Math.abs(d[2]))
    }
    floors.push(floor)
  }
  return floors.sort((a, b) => a.level - b.level)
}

/**
 * Load on the surviving supports increases with height and eccentricity.
 * A gap on one side puts a larger moment on the frame than the same number
 * of lost columns spread evenly across the footprint.
 */
function overload(floor: Floor, storeys: number): V3 | null {
  if (!floor.capacity || floor.failed) return null
  const live = floor.bearings.filter(fixed)
  let carried = 0
  for (const body of live) carried += strength(body)
  const remaining = carried / floor.capacity
  if (remaining > 0.76) return null
  const offset: V3 = carried ? sub(floor.center, center(live, carried)) : [0, 0, 0]
  offset[1] = 0
  const moment = len(offset) / floor.radius
  const load = 0.4 + Math.min(8, storeys) * 0.021
  return remaining < load * (1 + moment) ? offset : null
}

function failures(floors: Floor[]) {
  const lost: Body[] = []
  for (const floor of floors) {
    if (floor.failed) continue
    for (const member of floor.anchors) {
      if (fixed(member.body) && member.links.length && !member.links.some(fixed)) lost.push(member.body)
    }
    for (const plate of floor.plates) {
      let carried = 0
      for (const bearing of plate.bearings) {
        if (fixed(bearing)) carried += strength(bearing)
      }
      plate.supported = fixed(plate.body) && (plate.foundation || (carried > 0 && carried >= plate.capacity * 0.38))
    }
    // Two supported edges can bridge one missing bay. A bridge cannot
    // carry a second bridge, which would let an entire storey float.
    for (const plate of floor.plates) {
      if (!fixed(plate.body) || plate.supported) continue
      let edges = 0
      for (const neighbour of plate.adjacent) if (neighbour.supported) edges++
      if (edges < 2) lost.push(plate.body)
    }
  }
  return lost
}

export class Supports {
  private readonly structures = new Map<number, Structure>()
  private readonly dirty = new Set<Structure>()
  private readonly pending = new Map<Body, number>()

  add(box: Box) {
    const { building, floor = 0 } = box.body
    if (building === undefined) return
    let structure = this.structures.get(building)
    if (!structure) {
      structure = { levels: new Map(), checkAt: Infinity }
      this.structures.set(building, structure)
    }
    const level = structure.levels.get(floor)
    if (level) level.push(box)
    else structure.levels.set(floor, [box])
  }

  detach(body: Body, now: number) {
    if (body.building === undefined || !fixed(body)) return
    const structure = this.structures.get(body.building)!
    structure.floors ??= connect(structure.levels)
    structure.checkAt = Math.min(now + 0.035, structure.checkAt)
    this.dirty.add(structure)
    this.pending.delete(body)
  }

  /** Loads propagate one broken connection at a time, with a short shear delay. */
  step(now: number, drop: (body: Body) => void, collapse: (first: Body, count: number) => void,
      shear: (members: Box[], offset: V3, bed: number) => void) {
    for (const structure of this.dirty) {
      if (now < structure.checkAt) continue
      this.dirty.delete(structure)
      structure.checkAt = Infinity
      const floors = structure.floors!
      for (let i = 1; i < floors.length; i++) {
        const floor = floors[i]
        const offset = overload(floor, floors.length - i)
        if (!offset) continue
        const members: Box[] = []
        for (const upper of floors.slice(i)) {
          upper.failed = true
          for (const box of structure.levels.get(upper.level)!) {
            if (fixed(box.body)) members.push(box)
          }
        }
        if (members.length) {
          shear(members, offset, floors[i - 1].height)
          collapse(members[0].body, members.length)
        }
        for (const bearing of floor.bearings) if (fixed(bearing)) drop(bearing)
        break
      }
      const lost = failures(floors)
      let count = 0
      for (const body of lost) {
        if (this.pending.has(body)) continue
        this.pending.set(body, now + 0.025 + ((body.id * 37) % 97) * 0.001)
        count++
      }
      if (count >= 3) collapse(lost[0], count)
    }
    for (const [body, time] of this.pending) {
      if (now < time) continue
      this.pending.delete(body)
      if (fixed(body)) drop(body)
    }
  }
}
