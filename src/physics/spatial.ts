import { add, clamp, dot, mul, rotate, sub } from '../math'
import type { Body, Hit, V3 } from '../types'

const CELL = 5
const BASIS: V3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]

// Coordinates in the playable district fit well inside a 4096-cell stride.
function key(x: number, y: number, z: number) {
  return (x * 4096 + y) * 4096 + z
}

/** Cached world axes, local half lengths and world half extents of one solid. */
export class Box {
  readonly axes: V3[] = []
  readonly half: V3
  readonly extent: V3 = [0, 0, 0]
  readonly inertiaInv: V3
  readonly lo: V3 = [Infinity, Infinity, Infinity]
  readonly hi: V3 = [-Infinity, -Infinity, -Infinity]
  visit = 0
  advanced = -1
  grouped = false
  age = 0
  idle = 0
  asleep = false
  beds?: Box[]
  impactAfter = 0
  source = -1

  constructor(readonly body: Body) {
    this.half = mul(body.size, 0.5)
    const [x, y, z] = body.size
    const scale = 12 / body.mass
    this.inertiaInv = [scale / (y*y + z*z), scale / (x*x + z*z), scale / (x*x + y*y)]
  }

  orient(frame?: V3[]) {
    const { axes, extent, half, body } = this
    for (let i = 0; i < 3; i++) axes[i] = frame ? frame[i] : rotate(body.q, BASIS[i])
    for (let i = 0; i < 3; i++) {
      extent[i] = Math.abs(axes[0][i])*half[0] + Math.abs(axes[1][i])*half[1] + Math.abs(axes[2][i])*half[2]
    }
  }

  closest(p: V3): V3 {
    const delta = sub(p, this.body.p)
    const result: V3 = [...this.body.p]
    for (let i = 0; i < 3; i++) {
      const a = this.axes[i]
      const d = clamp(dot(a, delta), -this.half[i], this.half[i])
      for (let j = 0; j < 3; j++) result[j] += d * a[j]
    }
    return result
  }

  /** Intersect three pairs of parallel planes in the local reference frame. */
  ray(origin: V3, dir: V3, max: number): Hit | null {
    const delta = sub(origin, this.body.p)
    let near = 0, far = max, face = -1, sign = 1
    for (let i = 0; i < 3; i++) {
      const p = dot(this.axes[i], delta), d = dot(this.axes[i], dir)
      const h = this.half[i]
      if (Math.abs(d) < 1e-9) {
        if (Math.abs(p) > h) return null
        continue
      }
      const side = d > 0 ? -1 : 1
      const t = (side * h - p) / d
      if (t >= near) {
        near = t
        face = i
        sign = side
      }
      far = Math.min(far, (-side * h - p) / d)
      if (near > far) return null
    }
    const normal = face < 0 ? mul(dir, -1) : mul(this.axes[face], sign)
    return { body: this.body, distance: near, p: add(origin, mul(dir, near)), normal }
  }
}

/** One sparse 3D grid for fixed geometry, moving vehicles and settled rubble. */
export class Grid {
  private readonly cells = new Map<number, Box[]>()
  readonly driven = new Set<Box>()
  private readonly lower: V3 = [Infinity, Infinity, Infinity]
  private readonly upper: V3 = [-Infinity, -Infinity, -Infinity]
  private serial = 0
  readonly boxes = new Map<Body, Box>()

  insert(body: Body) {
    const box = new Box(body)
    this.boxes.set(body, box)
    if (body.kinematic) this.driven.add(box)
    this.sync(box)
    return box
  }

  remove(box: Box) {
    this.unlink(box)
    this.driven.delete(box)
    this.boxes.delete(box.body)
  }

  // Transit updates kinematic transforms outside the solver.
  refresh() {
    for (const box of this.driven) {
      if (box.body.kinematic) this.sync(box)
      else this.driven.delete(box)
    }
  }

  private unlink(box: Box) {
    const { lo, hi } = box
    for (let x = lo[0]; x <= hi[0]; x++) {
      for (let y = lo[1]; y <= hi[1]; y++) {
        for (let z = lo[2]; z <= hi[2]; z++) {
          const k = key(x, y, z)
          const cell = this.cells.get(k)!
          const i = cell.indexOf(box)
          cell[i] = cell[cell.length - 1]
          cell.pop()
          if (!cell.length) this.cells.delete(k)
        }
      }
    }
  }

  sync(box: Box, frame?: V3[]) {
    box.orient(frame)
    this.relocate(box)
  }

  relocate(box: Box) {
    const { lo, hi, extent, body: { p } } = box
    let changed = false
    for (let i = 0; i < 3; i++) {
      if (lo[i] !== Math.floor((p[i] - extent[i]) / CELL) ||
          hi[i] !== Math.floor((p[i] + extent[i]) / CELL)) changed = true
    }
    if (!changed) return
    this.unlink(box)
    for (let i = 0; i < 3; i++) {
      lo[i] = Math.floor((p[i] - extent[i]) / CELL)
      hi[i] = Math.floor((p[i] + extent[i]) / CELL)
      this.lower[i] = Math.min(this.lower[i], lo[i])
      this.upper[i] = Math.max(this.upper[i], hi[i])
    }
    for (let x = lo[0]; x <= hi[0]; x++) {
      for (let y = lo[1]; y <= hi[1]; y++) {
        for (let z = lo[2]; z <= hi[2]; z++) {
          const k = key(x, y, z)
          const cell = this.cells.get(k)
          if (cell) cell.push(box)
          else this.cells.set(k, [box])
        }
      }
    }
  }

  /** Collect candidates once, even when a box spans several cells. */
  nearby(p: V3, half: V3): Box[] {
    const matches: Box[] = []
    const stamp = ++this.serial
    const [cx, cy, cz] = p, [hx, hy, hz] = half
    const xmax = Math.min(this.upper[0], Math.floor((cx + hx) / CELL))
    const ymax = Math.min(this.upper[1], Math.floor((cy + hy) / CELL))
    const zmax = Math.min(this.upper[2], Math.floor((cz + hz) / CELL))
    const xmin = Math.max(this.lower[0], Math.floor((cx - hx) / CELL))
    const ymin = Math.max(this.lower[1], Math.floor((cy - hy) / CELL))
    const zmin = Math.max(this.lower[2], Math.floor((cz - hz) / CELL))
    for (let x = xmin; x <= xmax; x++) {
      for (let y = ymin; y <= ymax; y++) {
        for (let z = zmin; z <= zmax; z++) {
          const cell = this.cells.get(key(x, y, z))
          if (!cell) continue
          for (const box of cell) {
            if (box.visit === stamp) continue
            box.visit = stamp
            const q = box.body.p, h = box.extent
            if (Math.abs(q[0] - cx) <= hx + h[0] && Math.abs(q[1] - cy) <= hy + h[1] &&
                Math.abs(q[2] - cz) <= hz + h[2]) matches.push(box)
          }
        }
      }
    }
    return matches
  }

  /** Advance from one cell boundary to the next until we pass the nearest hit. */
  ray(origin: V3, dir: V3, max: number, accepts: (b: Body) => boolean): Hit | null {
    const cell: V3 = [0, 0, 0], step: V3 = [0, 0, 0]
    const next: V3 = [0, 0, 0], stride: V3 = [0, 0, 0]
    let t = 0
    for (let i = 0; i < 3; i++) {
      if (!dir[i]) continue
      step[i] = Math.sign(dir[i])
      const a = (this.lower[i] * CELL - origin[i]) / dir[i]
      const b = ((this.upper[i] + 1) * CELL - origin[i]) / dir[i]
      t = Math.max(t, Math.min(a, b))
      max = Math.min(max, Math.max(a, b))
    }
    if (t > max || !this.cells.size || !(dir[0] || dir[1] || dir[2])) return null
    for (let i = 0; i < 3; i++) {
      cell[i] = Math.floor((origin[i] + dir[i] * t) / CELL)
      const boundary = (cell[i] + (step[i] > 0 ? 1 : 0)) * CELL
      next[i] = dir[i] ? (boundary - origin[i]) / dir[i] : Infinity
      stride[i] = dir[i] ? Math.abs(CELL / dir[i]) : Infinity
    }
    const stamp = ++this.serial
    let hit: Hit | null = null
    while (t <= max) {
      const candidates = this.cells.get(key(cell[0], cell[1], cell[2]))
      if (candidates) {
        for (const box of candidates) {
          if (box.visit === stamp) continue
          box.visit = stamp
          if (!accepts(box.body)) continue
          const result = box.ray(origin, dir, max)
          if (result) {
            hit = result
            max = result.distance
          }
        }
      }
      const axis = next[0] < next[1] ? (next[0] < next[2] ? 0 : 2) : (next[1] < next[2] ? 1 : 2)
      cell[axis] += step[axis]
      t = next[axis]
      next[axis] += stride[axis]
    }
    return hit
  }
}
