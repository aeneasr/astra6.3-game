import { add, euler, rotate, type V3 } from '../math'
import { part, type Part, type Physics } from '../types'
import { beam, halfTurn, iron, place, rightAngle, sidewalk, white, yellow } from './model'

function barrier(physics: Physics, p: V3, width: number, yaw: number) {
  const parts: Part[] = [
    part([0, 0.13, 0], [width, 0.26, 0.62], 0x7d8480, 'concrete'),
    part([0, 0.45, 0], [width, 0.727, 0.317], 0xb9b7ae, 'concrete'),
    part([0, 0.667, 0.162], [width * 0.94, 0.218, 0.018], 0xcf492a, 'paint'),
  ]
  for (const x of [-0.32, 0, 0.32]) {
    parts.push(part([x * width, 0.667, 0.18], [0.348, 0.228, 0.045], white, 'paint', { q: euler(0, 0, -0.3) }))
  }
  place(physics, p, [width, 0.804, 0.55], parts, { kind: 'prop', hp: 87, mass: 442 }, yaw)
}

function railing(physics: Physics, p: V3, width: number, yaw: number, end: boolean) {
  const parts: Part[] = [
    part([0, 1.019, 0], [width, 0.081, 0.092], 0x596568, 'metal'),
    part([0, 0.528, 0], [width, 0.056, 0.061], iron, 'metal'),
    part([0, 0.076, 0], [width, 0.152, 0.177], 0x656663, 'concrete'),
  ]
  for (let i = 0; i < (end ? 4 : 3); i++) {
    parts.push(part([(i / 3 - 0.5) * (width - 0.102), 0.525, 0], [0.099, 1.05, 0.09], iron, 'metal'))
  }
  if (end) {
    parts.push(part([0, 0.812, 0], [0.93, 0.31, 0.067], yellow, 'paint', { label: 'DEEP WATER', ink: iron }))
  }
  place(physics, p, [width, 1.058, 0.169], parts, { kind: 'prop', hp: 49, mass: 89 }, yaw)
}

const offshore = -1.55
const enamel = 0x253139
const tieHeight = 1.84

function markerPost(parts: Part[], x: number) {
  parts.push(
    part([x, 0.18, offshore], [0.238, 4.54, 0.238], enamel, 'metal', { shape: 'octagon' }),
    part([x, 1.49, offshore], [0.248, 0.28, 0.248], yellow, 'paint', { shape: 'octagon', glow: 0.14 }),
    part([x, 1.96, offshore], [0.248, 0.28, 0.248], yellow, 'paint', { shape: 'octagon', glow: 0.14 }),
    part([x, tieHeight, offshore], [0.28, 0.084, 0.28], 0x919894, 'metal', { shape: 'octagon' }),
    part([x, 2.26, offshore], [0.269, 0.16, 0.269], 0xff932d, 'glow', { shape: 'octagon', glow: 0.52 }),
  )
}

function lineSection(a: V3, b: V3) {
  const rope = beam(a, b, 0.046, yellow, 'paint', 'octagon')
  rope.glow = 0.14
  return rope
}

/** The fixed line stands offshore, above both the flood and the breakable rails. */
function harborLine(parts: Part[], start: number, length: number, road: boolean) {
  const count = road ? 1 : Math.ceil(length / 9)
  const span = length / count
  for (let i = 0; i < count; i++) {
    const x = start + i * span
    markerPost(parts, x)
    let a: V3 = [x, tieHeight, offshore]
    for (let step = 1; step <= 4; step++) {
      const t = step / 4
      const b: V3 = [x + span * t, tieHeight - 0.78 * t * (1 - t), offshore]
      parts.push(lineSection(a, b))
      a = b
    }
  }
  if (road) {
    const x = start + span / 4
    parts.push(
      part([x, 1.76, offshore], [2.26, 0.46, 0.084], yellow, 'paint'),
      part([x, 1.76, offshore + 0.05], [2.18, 0.386, 0.026], enamel, 'paint',
        { label: 'HARBOR LIMIT', ink: white, glow: 0.22 }),
    )
  }
}

/** +Z faces inland. Positive lengths in a run denote the end of a road. */
function seawall(physics: Physics, origin: V3, yaw: number, start: number, runs: number[], facing: Part[] = []) {
  const q = euler(0, yaw, 0)
  let x = start
  for (const run of runs) {
    const alongRoad = run > 0
    const length = Math.abs(run)
    const count = Math.ceil(length / (alongRoad ? 3.5 : 6.3))
    const width = length / count
    harborLine(facing, x, length, alongRoad)
    for (let i = 0; i < count; i++) {
      const local: V3 = [x + width * (i + 0.5), alongRoad ? 0 : sidewalk, 0.508]
      const p = add(origin, rotate(q, local))
      if (alongRoad) barrier(physics, p, width - 0.064, yaw)
      else railing(physics, p, width - 0.013, yaw, i === count - 1)
    }
    x += length
  }
  markerPost(facing, x)
  // Tie the side quays to the inset end posts on the north and south walls.
  if (Math.abs(yaw) === rightAngle) {
    for (const end of [start, x]) {
      facing.push(lineSection([end, tieHeight, offshore], [end - Math.sign(end) * offshore, tieHeight, 0.9]))
    }
  }
  const middle = (start + x) / 2
  facing.push(
    part([middle, -0.26, 0], [x - start, 0.506, 0.282], 0xb2aca1, 'concrete'),
    part([middle, -1.334, 0], [x - start, 0.268, 0.244], 0x47473e, 'stone'),
  )
  for (let i = start + 2.4; i < x; i += 5.3) {
    facing.push(
      part([i, -1.21, -0.113], [0.42, 2.272, 0.456], 0x54443b, 'wood'),
      part([i, -0.272, -0.112], [0.455, 0.237, 0.483], yellow, 'metal'),
    )
  }
  physics.add({ kind: 'decor', p: origin, size: [144, 5, 0.8], parts: facing, q })
}

export function buildQuays(physics: Physics) {
  physics.add({
    kind: 'decor', p: [0, -2.6, 0], size: [1010, 2, 1010],
    parts: [part([0, 0, 0], [1010, 2, 1010], 0x226379, 'water')],
  })
  physics.add({
    kind: 'decor', p: [0, -1.66, 0], size: [140, 3.0, 144],
    parts: [part([0, 0, 0], [140, 3.0, 144], 0x777b79, 'stone')],
  })
  // The reservoir exposes this line only after its locks give way.
  const gate: Part[] = []
  harborLine(gate, -7.5, 15, true)
  markerPost(gate, 7.5)
  seawall(physics, [0, 0, -72], 0, -69.1, [-19.1, 12, -15.5], gate)
  seawall(physics, [0, 0, -72], 0, 22.5, [-15.5, 12, -19.1])
  seawall(physics, [0, 0, 72], halfTurn, -69.1, [-19.1, 12, -31, 14, -31, 12, -19.1])
  seawall(physics, [70, 0, 0], -rightAngle, -72, [-29, 12, -32, 12, -32, 12, -15])
  seawall(physics, [-70, 0, 0], rightAngle, -72, [-15, 12, -32, 12, -32, 12, -29])
}
