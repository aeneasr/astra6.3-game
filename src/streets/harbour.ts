import { euler, rng, type V3 } from '../math'
import { part, type Part, type Physics } from '../types'
import { beam, iron, rightAngle, white, yellow } from './model'

const cargo = [0x9f4334, 0x507477, 0x30536b, 0xedb34d, 0x954c39, 0xbfc6bf]
const hull = 0x263e50
const amber = 0xed942e
const rust = 0xa74c2e
const cable = 0x2d363d

function container(parts: Part[], x: number, y: number, z: number, color: number, label?: string) {
  parts.push(part([x, y, z], [6.079, 2.484, 2.442], color, 'metal'))
  for (const edge of [-1, 1]) {
    parts.push(
      part([x + edge * 2.986, y, z], [0.151, 2.505, 2.581], color, 'metal'),
      part([x, y + edge * 1.167, z + 1.23], [6.026, 0.146, 0.156], color, 'metal'),
    )
  }
  for (let i = -4; i <= 4; i++) {
    parts.push(part([x + 0.611 * i, y, z + 1.224], [0.156, 2.251, 0.148], color, 'metal'))
  }
  if (label) {
    parts.push(part([x, y + 0.149, z + 1.315], [3.657, 0.858, 0.079], color, 'paint', { label, ink: white }))
  }
}

function gantry(parts: Part[], x: number, reach: number, paint: number) {
  const accent = paint === amber ? rust : amber
  for (const s of [-1, 1]) {
    const leg = x + s * 4.65
    const jib = x + s * 1.65
    parts.push(
      part([leg, 0.63, -10], [1.73, 1.26, 17.68], iron, 'metal'),
      beam([leg, 1.12, -2.55], [leg, 19.04, -5.2], 1.126, paint),
      beam([leg, 1.12, -17.46], [leg, 19.04, -12.63], 1.126, paint),
      beam([leg, 8.71, -3.76], [leg, 8.71, -15.42], 0.711, accent),
      beam([leg, 8.71, -3.76], [leg, 18.821, -11.85], 0.648, paint),
      beam([leg, 8.71, -15.42], [leg, 18.821, -5.2], 0.648, paint),
      part([leg, 19.462, -9.05], [1.516, 1.46, 13.607], paint, 'metal'),
      beam([leg, 19.6, -12.676], [jib, 33.129, -6.034], 0.8, paint),
      beam([leg, 19.6, -5.21], [jib, 33.129, -6.034], 0.754, paint),
      part([jib, 20.628, 3.584], [0.725, 1.597, 46.96], paint, 'metal'),
      part([jib, 19.832, 3.584], [0.844, 0.247, 47.169], iron, 'metal'),
      part([jib, 21.997, 3.584], [0.136, 0.133, 46.965], iron, 'metal'),
      part([jib, 20.772, 26.904], [0.758, 1.414, 0.657], white, 'paint'),
      beam([jib, 33.129, -6.034], [jib, 21.278, -18.543], 0.158, cable),
      beam([jib, 33.129, -6.034], [jib, 21.278, 9.73], 0.158, cable),
      beam([jib, 33.129, -6.034], [jib, 21.278, 26.116], 0.158, cable),
      part([jib, 15.26, reach], [0.107, 9.556, 0.107], cable, 'metal'),
      part([jib, 33.859, -6.034], [0.417, 0.451, 0.441], 0xff4b28, 'glow'),
    )
    for (const z of [-17.2, -2.8]) {
      parts.push(part([leg, 0.49, z], [2.192, 0.98, 3.116], accent, 'metal'))
    }
    for (let i = 0; i <= 10; i++) {
      parts.push(part([jib, 21.685, i * 4.658 - 19.75], [0.182, 0.724, 0.138], iron, 'metal'))
    }
  }
  parts.push(
    part([x, 19.18, -8.922], [11.373, 1.253, 10.316], paint, 'metal'),
    part([x, 19.32, -4.135], [7.95, 1.704, 1.041], 0xf3ddad, 'paint', { label: 'SOUTHPORT', ink: iron }),
    part([x, 33.164, -6.034], [4.131, 0.97, 0.958], accent, 'metal'),
    part([x, 23.12, -16.905], [5.316, 3.619, 5.511], 0xe9e3da, 'metal'),
    part([x, 22.921, -16.905], [5.389, 0.821, 5.572], iron, 'glass'),
    part([x, 19.4, reach], [4.817, 0.878, 3.2], iron, 'metal'),
    part([x + 2.46, 18.571, reach], [1.716, 2.318, 2.456], white, 'paint'),
    part([x + 2.46, 18.475, reach], [1.789, 1.152, 2.543], hull, 'glass'),
    part([x, 10.671, reach], [5.942, 0.461, 1.712], accent, 'metal'),
    part([x, 20.873, 26.672], [3.044, 0.713, 0.452], accent, 'metal'),
  )
  container(parts, x, 9.207, reach, reach > 10 ? 0xb35036 : 0x244d62, reach > 10 ? 'M 87' : 'ATLANTIC')
}

function freighter(parts: Part[], side: number) {
  const z = 13.76
  const name = side > 0 ? 'PELICAN' : 'SELKIE'
  parts.push(
    part([0, -0.934, z], [48.11, 3.118, 10.6], rust, 'metal', { shape: 'octagon' }),
    part([0, 1.017, z], [49.62, 2.542, 10.861], hull, 'metal', { shape: 'octagon' }),
    part([0, 2.328, z], [49.925, 0.328, 11.047], 0xb8b8b2, 'metal', { shape: 'octagon' }),
    part([-16.667, 4.58, z], [5.658, 4.354, 6.251], white, 'paint'),
    part([-16.667, 5.492, z], [5.858, 0.673, 6.451], hull, 'glass'),
    part([-16.667, 4.997, z], [6.106, 0.172, 6.812], 0xb3b4ab, 'metal'),
    part([-16.613, 7.279, z], [5.683, 1.78, 8.185], white, 'paint'),
    part([-16.61, 7.145, z], [5.781, 0.826, 8.257], iron, 'glass'),
    part([-16.61, 8.206, z], [6.107, 0.255, 8.873], 0x536463, 'metal'),
    part([-16.61, 10.551, z], [0.258, 4.79, 0.264], white, 'metal'),
    part([-16.61, 11.62, z], [0.292, 0.217, 3.193], white, 'metal'),
    part([-20.271, 5.506, z], [1.598, 6.685, 2.492], rust, 'metal'),
    part([-20.271, 8.736, z], [1.663, 1.047, 2.608], iron, 'metal'),
    part([-20.271, 7.766, z], [1.66, 0.382, 2.582], white, 'metal'),
    part([20.184, 4.418, z], [0.238, 4.357, 0.244], white, 'metal'),
    part([20.184, 6.695, z], [0.477, 0.477, 0.477], 0xffcc79, 'glow'),
    part([0, 0.525, z], [49.914, 0.163, 11.032], yellow, 'paint', { shape: 'octagon' }),
    part([0, 1.739, z], [49.937, 0.204, 11.036], iron, 'rubber', { shape: 'octagon' }),
    part([5.348, 1.126, z + 5.444], [4.23, 0.769, 0.089], hull, 'paint', { label: name }),
  )
  for (const s of [-1, 1]) {
    const rail = z + 5.369 * s
    parts.push(
      part([0, 3.165, rail], [20.614, 0.08, 0.084], white, 'metal'),
      beam([20.184, 6.349, z], [15.925, 3.122, z + 3.189 * s], 0.079, cable),
    )
    for (let i = -5; i <= 5; i++) {
      parts.push(part([2.037 * i, 2.823, rail], [0.086, 0.702, 0.081], iron, 'metal'))
    }
    for (const j of [-1, 1]) {
      parts.push(
        beam([j * 10.221, 3.165, rail], [j * 24.927, 3.165, z + 2.223 * s], 0.087, white),
        part([j * 24.776, 2.818, z + 2.224 * s], [0.11, 0.721, 0.112], iron, 'metal'),
      )
    }
  }
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 3; j++) {
      const tiers = i === 4 || i === j ? 1 : 2
      for (let k = 0; k < tiers; k++) {
        const x = -10.43 + 6.246 * i, y = 3.749 + k * 2.51, at = z + (j - 1) * 2.541
        const color = cargo[(2 * i + j + k * 3 + side + 1) % cargo.length]
        if (j === 2) {
          const label = i === 1 && k === 1 ? 'SOUTHPORT' : i === 3 && k === 0 ? 'BRINE' : undefined
          container(parts, x, y, at, color, label)
        } else parts.push(part([x, y, at], [6.079, 2.484, 2.442], color, 'metal'))
      }
    }
  }
}

/** Container wharves sit beyond the navigable channel, beside the railway. */
function wharf(physics: Physics, side: number) {
  const random = rng(side * 551)
  const deck: Part[] = [
    part([0, -1.32, -17.5], [72, 2.64, 35], 0x8a8881, 'concrete'),
    part([0, -0.167, 0], [72.13, 0.372, 0.724], 0xb2a58a, 'metal'),
  ]
  for (let x = -34; x <= 34; x += 4) {
    deck.push(part([x, -0.974, 0.35], [0.861, 2.18, 0.741], iron, 'rubber'))
  }
  for (let i = 0; i < 5; i++) {
    for (let j = 0; j < 3; j++) {
      const count = 1 + Math.floor(random() * 3)
      for (let k = 0; k < count; k++) {
        const x = (i - 2) * 13.464, y = 1.279 + k * 2.568, z = -23.6 - j * 3.298
        deck.push(part([x, y, z], [12.42, 2.551, 2.538], cargo[Math.floor(random() * cargo.length)], 'metal'))
      }
    }
  }
  gantry(deck, -14.9, 6.14, amber)
  gantry(deck, 15.6, 14.06, side > 0 ? amber : rust)
  freighter(deck, side)
  physics.add({
    kind: 'decor', p: [110 * side, 0, side > 0 ? 53 : -48], size: [72.3, 70, 72],
    q: euler(0, -side * rightAngle, 0), parts: deck,
  })
}

function lighthouse(physics: Physics) {
  const parts: Part[] = [
    part([0, -0.226, 0], [28, 4.193, 16.4], 0x696963, 'stone', { shape: 'octagon' }),
    part([0, 1.913, 0], [24.5, 0.85, 15.7], 0xbfb59d, 'concrete', { shape: 'octagon' }),
    part([0, 3.32, 0], [7.8, 2.24, 7.8], 0x605e58, 'stone', { shape: 'octagon' }),
    part([0, 19.837, 0], [5.852, 0.639, 5.852], 0x2b4147, 'metal', { shape: 'octagon' }),
    part([0, 21.524, 0], [3.718, 2.967, 3.718], 0xffd697, 'glow', { shape: 'octagon', glow: 0.67 }),
    part([0, 23.105, 0], [4.799, 0.628, 4.799], iron, 'metal', { shape: 'octagon' }),
    part([0, 24.794, 0], [4.778, 3.276, 4.778], rust, 'metal', { shape: 'cone' }),
    part([0, 26.863, 0], [0.239, 2.219, 0.239], iron, 'metal'),
    part([8.222, 4.001, 0], [6.317, 3.535, 6.218], 0xeddbb8, 'stone'),
  ]
  for (let i = 0; i < 5; i++) {
    const d = 6.03 - 0.385 * i
    parts.push(part([0, 5.85 + 3.08 * i, 0], [d, 3.08, d], i % 2 ? 0xb83520 : white, 'concrete', { shape: 'octagon' }))
    parts.push(part([0, 5.8 + 3.08 * i, -d / 2], [0.463, 1.034, 0.058], iron, 'glass'))
  }
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    parts.push(
      part([1.943 * Math.cos(a), 21.56, 1.943 * Math.sin(a)], [0.158, 3.012, 0.158], iron, 'metal'),
      part([2.788 * Math.cos(a), 20.578, 2.788 * Math.sin(a)], [0.094, 1.151, 0.094], iron, 'metal'),
      part([2.612 * Math.cos(a), 21.15, 2.612 * Math.sin(a)], [0.128, 0.146, 2.173], iron, 'metal', { q: euler(0, -a, 0) }),
    )
  }
  for (const s of [-1, 1]) {
    parts.push(
      part([8.222, 6.244, s * 1.709], [6.784, 0.417, 3.898], rust, 'roof', { q: euler(0.422 * s, 0, 0) }),
      part([8.222 + s * 1.553, 4.037, -3.124], [1.047, 1.373, 0.086], hull, 'glass'),
    )
  }
  const random = rng(461)
  for (let i = 0; i < 34; i++) {
    const a = i * 0.185
    const at: V3 = [13.7 * Math.cos(a), -0.685, 8.392 * Math.sin(a)]
    parts.push(part(at, [3.867 + random(), 2.79, 3.145 + random()], 0x646565, 'concrete',
      { q: euler(random(), a, random()), shape: 'octagon' }))
  }
  physics.add({ kind: 'decor', p: [44, 0, 122], size: [36, 57, 26], parts })
}

export function buildHarbour(physics: Physics) {
  wharf(physics, 1)
  wharf(physics, -1)
  lighthouse(physics)
}
