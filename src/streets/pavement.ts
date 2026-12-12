import { euler } from '../math'
import { part, type Part, type Physics } from '../types'
import { avenues, iron, place, rightAngle, sidewalk, streets, white, yellow } from './model'

function marking(x: number, z: number, width: number, length: number, color = white, yaw = 0) {
  return part([x, 0.006, z], [width, 0.012, length], color, 'stripe', { q: euler(0, yaw, 0) })
}

function manhole(parts: Part[], x: number, z: number) {
  parts.push(
    part([x, 0.008, z], [0.86, 0.016, 0.86], 0x262933, 'metal', { shape: 'cylinder' }),
    part([x, 0.014, z], [0.76, 0.012, 0.76], 0x505054, 'metal', { shape: 'cylinder' }),
  )
  for (let i = -2; i <= 2; i++) {
    parts.push(part([x + i * 0.096, 0.021, z], [0.035, 0.007, 0.52 - Math.abs(i) * 0.08], 0x272d34, 'metal'))
  }
}

function arrow(parts: Part[], x: number, z: number, direction: number) {
  parts.push(marking(x, z, 0.22, 2.45))
  for (const side of [-1, 1]) {
    parts.push(marking(x + 0.28 * side, z - direction * 0.83, 0.22, 1.08, white, side * direction * 0.56))
  }
}

/** Road-local +Z is south for avenues and east for cross streets. */
function road(physics: Physics, center: number, cross: boolean) {
  const marks: Part[] = []
  const width = !cross && center === 0 ? 14 : 12
  const half = width / 2
  const elevated = cross && center === 7
  const nodes = cross ? avenues : streets
  const end = cross ? 69.3 : 71
  const approach = (junction: number) => cross && junction === 0 ? 7 : 6
  let start = !cross && center === 0 ? -66 : -end
  for (let block = 0; block <= nodes.length; block++) {
    const node = nodes[block]
    const finish = node === undefined ? end : node - approach(node) - 2.86
    const mid = (start + finish) / 2
    const length = finish - start
    for (const side of [-1, 1]) {
      marks.push(
        marking(side * (elevated ? 1.55 : 0.17), mid, 0.125, length, yellow),
        marking(side * (half - 0.38), mid, 0.095, length),
      )
      if (!elevated) {
        const n = Math.round(length / 6.4)
        for (let i = 0; i < n; i++) {
          marks.push(marking(side * half / 2, start + length * (i + 0.5) / n, 0.13, 2.55))
        }
      }
      if (length > 16 && (side > 0 ? block > 0 : block < 3)) {
        const z = side > 0 ? start + 3.25 : finish - 3.25
        arrow(marks, side * (elevated ? 3.2 : half * 0.26), z, side)
      }
    }
    if (elevated) {
      for (let p = start + 1.3; p < finish - 1.3; p += 1.65) {
        marks.push(marking(0, p, 0.185, 3.68, yellow, 0.97))
      }
    } else {
      for (let p = start + 1.5; p < finish; p += 4.5) {
        marks.push(part([0, 0.012, p], [0.094, 0.024, 0.12], 0xffcf73, 'paint'))
      }
      if (length > 18) manhole(marks, (block % 2 ? 1 : -1) * 2.47, mid + 2.6)
    }
    if (node === undefined) break
    for (const side of [-1, 1]) {
      const at = node + side * (approach(node) + 1.14)
      for (let x = -half + 0.5; x < half; x++) {
        if (elevated && Math.abs(x) < 1.5) continue
        marks.push(marking(x, at, 0.52, 1.88))
      }
      const gap = elevated ? 1.5 : 0.16
      marks.push(marking(side * (half + gap - 0.24) / 2, at + side * 1.32, half - gap - 0.24, 0.34))
    }
    start = node + approach(node) + 2.86
  }
  physics.add({
    p: cross ? [0, 0, center] : [center, 0, 0],
    size: [width, 0.07, 2 * end], parts: marks, kind: 'decor', q: euler(0, cross ? rightAngle : 0, 0),
  })
}

function walk(physics: Physics, left: number, right: number, north: number, south: number) {
  const w = right - left, d = south - north
  const x = (left + right) / 2, z = (north + south) / 2
  const parts: Part[] = [part([0, sidewalk / 2, 0], [w, sidewalk, d], 0xb5b3ab, 'sidewalk')]
  // The gutter grates sit below the curb. Short red sections mark no-parking corners.
  for (const alongX of [true, false]) {
    const length = alongX ? w : d
    const half = (alongX ? d : w) / 2
    for (const side of [-1, 1]) {
      if (Math.abs((alongX ? z : x) + side * half) >= 70) continue
      const edge = (u: number, v: number, y: number, l: number, b: number, h: number, color: number) => {
        const across = (half - v) * side
        parts.push(part(alongX ? [u, y, across] : [across, y, u], alongX ? [l, h, b] : [b, h, l],
          color, y < 0.03 ? 'metal' : 'concrete'))
      }
      const curb = length - (alongX ? 0.48 : 0)
      edge(0, 0.102, 0.073, curb - 6, 0.25, 0.146, 0xd1cbc0)
      for (const end of [-1, 1]) {
        edge(end * (curb / 2 - 1.5), 0.102, 0.073, 2.98, 0.25, 0.146, 0xb84d39)
        edge(end * (length / 2 - 1.14), 0.59, 0.14, 1.72, 0.67, 0.016, 0xd8ad52)
      }
      const drain = -length / 2 + 3.65
      edge(drain, -0.22, 0.006, 0.87, 0.38, 0.012, 0x141820)
      for (let i = -3; i <= 3; i++) edge(drain + i * 0.115, -0.22, 0.011, 0.053, 0.38, 0.012, iron)
    }
  }
  place(physics, [x, 0, z], [w, sidewalk, d], parts, { kind: 'terrain' })
}

export function buildPavement(physics: Physics) {
  physics.add({
    kind: 'decor', p: [0, -0.08, 0], size: [140, 0.16, 144],
    parts: [part([0, 0, 0], [140, 0.16, 144], 0x384353, 'asphalt')],
  })
  for (const [left, right] of [[-70, -50], [-38, -7], [7, 38], [50, 70]]) {
    for (const [north, south] of [[-72, -43], [-31, 1], [13, 45], [57, 72]]) {
      walk(physics, left, right, north, south)
    }
  }
  for (const x of avenues) road(physics, x, false)
  for (const z of streets) road(physics, z, true)
}
