import { euler, mix3, rng, type V3 } from '../math'
import { part, type Part, type Physics } from '../types'
import { beam, halfTurn, iron, place, rightAngle, sidewalk } from './model'

const palettes = [
  [0x345732, 0x426e36, 0x59833b, 0x668d40, 0x7d9d43],
  [0x2a553d, 0x356642, 0x457847, 0x4c8644, 0x6c9e4b],
  [0x395b30, 0x567831, 0x688d36, 0x7b9b40, 0x95ab48],
]

function tree(physics: Physics, x: number, z: number, yaw: number, scale: number) {
  const random = rng(Math.round(x * 8817 + z * 1789))
  const colors = palettes[Math.floor(random() * palettes.length)]
  const bark = 0x604734
  const fork: V3 = [-0.117, 2.096, 0.06]
  const crown: V3 = [-0.35, 4.96, 0.084]
  const parts: Part[] = [
    beam([0, 0, 0], fork, 0.254, bark, 'wood', 'octagon'),
    beam(fork, crown, 0.14, bark, 'wood', 'octagon'),
  ]
  function sprig(p: V3, diameter: number, shade: number) {
    const w = diameter * (0.9 + random() * 0.2)
    const q = euler(random() - 0.5, random() * Math.PI, random() - 0.5)
    parts.push(part(p, [w, w * (0.74 + random() * 0.33), w * (0.84 + random() * 0.34)],
      colors[shade], 'leaves', { q, shape: 'spray' }))
  }
  // Each branch supports a dark interior and smaller, lighter, irregular tips.
  const start = random() * Math.PI
  for (let i = 0; i < 5; i++) {
    const a = start + i * 1.26 + random() * 0.33
    const dx = Math.sin(a), dz = Math.cos(a)
    const y = 3.54 + random() * 1.22
    const elbow: V3 = [dx * 0.562 - 0.246, y - 0.892, dz * 0.636]
    const branch: V3 = [dx * 1.026 - 0.262, y - 0.184, dz * 1.121]
    const tip: V3 = [dx * 1.543 - 0.333, y + random() * 0.74 - 0.53, dz * 1.632]
    const top: V3 = [dx * 1.126 - 0.361, y + 0.531, dz * 1.174]
    parts.push(
      beam(mix3(fork, crown, random() * 0.188), elbow, 0.097, bark, 'wood', 'octagon'),
      beam(elbow, branch, 0.067, bark, 'wood'),
      beam(branch, top, 0.044, bark, 'wood'),
      beam(branch, tip, 0.031, bark, 'wood'),
    )
    sprig([dx * 0.832 - 0.29, y, dz * 0.935], 1.704, i % 2)
    sprig(top, 1.536, 2 + i % 2)
    sprig(tip, 0.836, 1 + i % 3)
    if (i % 2 === 0) sprig([dx * 0.763 - 0.342, y + 1.022, dz * 0.81], 1.031, 4)
  }
  sprig([-0.343, 4.43, 0.068], 2.239, 1)
  sprig(crown, 1.912, 3)
  sprig([-0.391, 5.538, 0.167], 1.143, 4)
  for (const piece of parts) {
    for (let k = 0; k < 3; k++) {
      piece.p[k] *= scale
      piece.size[k] *= scale
    }
  }
  place(physics, [x, sidewalk, z], [0.425, 5.374 * scale, 0.425], parts, { kind: 'tree' }, yaw)
  // The cast-iron grate stays in the sidewalk when the tree is uprooted.
  const grate: Part[] = [part([0, 0, 0], [1.31, 0.024, 1.31], 0x3c3935, 'stone')]
  for (const s of [-1, 1]) {
    grate.push(
      part([s * 0.635, 0.014, 0], [0.061, 0.025, 1.327], iron, 'metal'),
      part([0, 0.014, s * 0.635], [1.223, 0.025, 0.061], iron, 'metal'),
    )
    for (let i = 0; i < 3; i++) {
      grate.push(part([s * (0.262 + i * 0.123), 0.014, 0], [0.064, 0.021, 1.225], iron, 'metal'))
    }
  }
  physics.add({ kind: 'decor', p: [x, sidewalk, z], size: [1.34, 0.06, 1.34], parts: grate })
}

export function plantTrees(physics: Physics) {
  for (const [x, z, scale] of [
    [-7.87, 24.7, 1.06], [7.87, 17.73, 1], [-7.87, 33.2, 0.95], [7.87, 37.3, 1.13],
    [7.87, -4.25, 0.893], [-7.87, -13.6, 1.14], [7.87, -21.7, 1.02],
    [-7.87, -57.5, 1.08], [7.87, -47.7, 0.91], [-7.87, 64.7, 1],
  ]) {
    tree(physics, x, z, x > 0 ? 0 : halfTurn, scale)
  }
  for (const x of [-44, 44]) {
    tree(physics, x - 6.87, -53.7, halfTurn, 0.95)
    tree(physics, x + 6.87, -22.3, 0, 1.1)
    tree(physics, x - 6.87, -8.5, halfTurn, 0.96)
    tree(physics, x - 6.87, 19.7, halfTurn, 0.87)
    tree(physics, x + 6.87, 34.7, 0, 1.04)
    tree(physics, x + 6.87, 63.8, 0, 1.01)
  }
  for (const x of [-18.8, 17.9, 60.32]) {
    tree(physics, x, -30.13, -rightAngle, 0.9)
    tree(physics, x, 44.13, rightAngle, 1.04)
  }
}
