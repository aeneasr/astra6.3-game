import { euler, rng, type V3 } from '../math'
import { part, type Part, type Physics } from '../types'
import { beam, halfTurn, iron, rightAngle } from './model'

/** Two staggered rows on the far shore. The glass shader divides the large
 * panes into bays. Towers keep their outline, setbacks and roof furniture. */
function district(physics: Physics, p: V3, yaw: number, heights: number[]) {
  const random = rng(p[0] * 719 + p[2] * 569)
  const length = heights.length * 22
  const bank = [
    part([0, -1.32, -40], [length, 2.64, 80], 0x767a7a, 'concrete'),
    part([0, 0.531, -0.5], [length, 1.072, 1], 0x67605b, 'stone'),
  ]
  const cladding = [0x89857d, 0x9e6d54, 0xbeb9a3, 0x45535d, 0x728483]
  const glass = [0x476177, 0x384454, 0x516f83, 0x636e72, 0x38595d]
  for (const [i, h] of heights.entries()) {
    const position = (i - (heights.length - 1) / 2) * 22
    for (const front of [true, false]) {
      const x = position + (random() - 0.5) * 2 + (front ? 0 : 4)
      const z = front ? -16 - random() * 6 : -47 - random() * 13
      const w = 12 + random() * 8, d = 13 + random() * 10
      const height = front ? 7 + random() * h * 0.48 : h
      const stone = cladding[Math.floor(random() * cladding.length)]
      const tint = glass[Math.floor(random() * glass.length)]
      const crown = height > 47 && random() < 0.56
      const main = crown ? height - 11 : height
      bank.push(
        part([x, main / 2, z], [w, main, d], tint, 'glass'),
        part([x, 1.68, z], [w + 1.1, 3.36, d + 1.1], stone, 'stone'),
        part([x, main, z], [w + 0.52, 0.74, d + 0.52], stone, 'concrete'),
        part([x + w * 0.16, height + 1.27, z], [w * 0.4, 2.54, d * 0.38], iron, 'roof'),
      )
      if (front) {
        const face = z + d / 2
        bank.push(
          part([x, 1.611, face + 0.534], [w - 1.4, 2.339, 0.332], 0x20303f, 'glass'),
          part([x, 3.081, face + 0.877], [w + 0.72, 0.326, 1.605], i % 3 === 1 ? 0x994827 : iron, 'metal'),
          part([x + w * 0.29, 1.57, face + 0.644], [0.549, 3.14, 0.665], stone, 'stone'),
          part([x - w * 0.29, 1.57, face + 0.644], [0.549, 3.14, 0.665], stone, 'stone'),
          part([x + 8.64, 1.64, -2.189], [0.339, 3.28, 0.339], 0x42372e, 'wood'),
          part([x + 8.64, 4.171, -2.189], [4.528, 4.65, 4.287], 0x396238, 'leaves',
            { shape: 'spray', q: euler(0.319, x * 0.422, 0.51) }),
        )
      }
      if (crown) {
        bank.push(
          part([x, main + 4.1, z], [w - 3.2, 8.2, d - 3.2], tint, 'glass'),
          part([x, main + 8.3, z], [w - 2.64, 0.64, d - 2.64], stone, 'stone'),
          part([x, main + 9.85, z], [w * 0.59, 3.52, d * 0.544], stone, 'metal'),
          part([x, height + 7, z], [0.373, 14, 0.373], iron, 'metal'),
          part([x, height + 14, z], [0.535, 0.732, 0.535], 0xff4933, 'glow'),
        )
      }
      if (random() > 0.53) {
        for (let y = 6.5; y < main - 1; y += 6.5) {
          bank.push(part([x, y, z], [w + 0.157, 0.534, d + 0.157], stone, 'concrete'))
        }
      } else {
        for (const f of [-0.465, -0.143, 0.143, 0.465]) {
          bank.push(part([x + w * f, main / 2, z], [0.761, main, d + 0.48], stone, 'concrete'))
        }
      }
    }
  }
  physics.add({ kind: 'decor', p, size: [length, 160, 160], parts: bank, q: euler(0, yaw, 0) })
}

function bridge(physics: Physics) {
  const oxide = 0xb84830
  const steel = 0x72392d
  const cable = 0x343b43
  const parts: Part[] = [
    part([32, 13.95, 0], [324, 1.09, 10.1], 0x6a6b63, 'concrete'),
    part([32, 12.6, 0], [324, 2.4, 6.8], steel, 'metal'),
    part([32, 14.493, 0], [324, 0.123, 8.968], 0x424952, 'asphalt'),
    part([32, 14.57, 0], [324, 0.072, 0.238], 0xf3c068, 'paint'),
  ]
  for (const s of [-1, 1]) {
    const x = 48 * s
    parts.push(
      part([x, 0.884, 0], [7.6, 6.49, 17.3], 0x81858a, 'concrete'),
      part([x, 4.17, 0], [8.64, 0.8, 18.1], 0xc3b2a1, 'concrete'),
    )
    for (const side of [-1, 1]) {
      const z = 5.34 * side
      parts.push(
        part([x, 24.44, z], [3.15, 41.45, 2.464], oxide, 'metal'),
        part([x, 23.91, z], [2.614, 40.64, 2.831], steel, 'metal'),
        part([x, 45.92, z], [1.907, 1.53, 1.861], oxide, 'metal'),
        part([x, 46.975, z], [0.69, 0.744, 0.728], 0xff6153, 'glow'),
      )
      for (const y of [26.2, 33.4, 40.6]) {
        parts.push(beam([x, y - 6, z], [x, y, 0], 0.493, oxide))
      }
    }
    for (const y of [13, 26.2, 33.4, 40.6]) {
      parts.push(part([x, y, 0], [2.96, 1.108, 11.6], oxide, 'metal'))
    }
    for (let i = 0; i < (s > 0 ? 4 : 2); i++) {
      const support = s * (92 + i * 27)
      parts.push(
        part([support, 5, 0], [3.33, 14.16, 8.62], 0x838182, 'concrete'),
        part([support, 0.1, 0], [5.298, 4.9, 12.2], 0x695f58, 'stone'),
      )
    }
  }
  for (const side of [-1, 1]) {
    const z = side * 4.789
    parts.push(
      part([32, 14.794, z], [324, 0.918, 0.483], oxide, 'metal'),
      part([32, 11.579, z], [324, 0.699, 0.519], oxide, 'metal'),
    )
    for (let x = -128; x < 192; x += 8) {
      parts.push(
        beam([x, 11.663, z], [x + 4, 14.015, z], 0.262, steel),
        beam([x + 4, 14.015, z], [x + 8, 11.663, z], 0.262, steel),
      )
      if (x % 24 === 0) {
        parts.push(
          part([x, 17.478, z], [0.132, 5.255, 0.14], iron, 'metal'),
          beam([x, 20.106, z], [x, 20.492, z * 0.69], 0.129, iron),
          part([x, 20.497, z * 0.661], [0.248, 0.138, 0.696], 0xffe6bb, 'glow'),
        )
      }
    }
    // Main span and two approach cables have different sags.
    const cableHeight = (x: number) => {
      const t = Math.abs(x) / 48
      return t <= 1 ? 18 + 26 * t * t : 15 + 29 * (2.5 - t) ** 2 / 2.25
    }
    for (let x = -120; x < 120; x += 4) {
      const y = cableHeight(x)
      parts.push(beam([x, y, z], [x + 4, cableHeight(x + 4), z], 0.421, oxide))
      if (y > 15.6) parts.push(part([x, (y + 15) / 2, z], [0.239, y - 15, 0.239], cable, 'metal'))
    }
  }
  physics.add({
    kind: 'decor', p: [-37, 0, -128], size: [388, 96, 21], q: euler(0, -0.033, 0), parts,
  })
}

/** Abutments join the two side districts to the northern headland. */
function approach(physics: Physics, s: number) {
  const width = s > 0 ? 72 : 47
  const land: V3 = [s * 185, 0, -171 + width / 2]
  const parts: Part[] = [
    part([0, -1.32, 0], [80, 2.64, width], 0x808179, 'stone'),
  ]
  for (let i = 0; i < 4; i++) {
    const x = s * (-24 + i * 14), z = -155 - land[2]
    parts.push(
      part([x, 7.817, z], [12.49, 15.634, 12.482], 0xb5b39f, 'metal', { shape: 'octagon' }),
      part([x, 12.378, z], [12.65, 1.123, 12.62], 0x994f32, 'metal', { shape: 'octagon' }),
      part([x, 15.77, z], [12.848, 0.646, 12.84], 0x575955, 'metal', { shape: 'octagon' }),
    )
  }
  physics.add({ kind: 'decor', p: land, size: [80, 35, width], parts })
  const z = -128 + (s * 150 + 37) * 0.033
  const tunnel = [
    part([0, 6.5, -12], [18.8, 13, 32], 0x70695e, 'stone'),
    part([0, 17.186, -12.21], [13.34, 7.968, 23.98], 0x202530, 'metal'),
    part([0, 21.888, -12], [19.117, 2.349, 30.1], 0x9f8465, 'stone'),
    part([0, 22.078, 3.166], [10.923, 1.613, 0.41], 0x295c63, 'paint', { label: 'NORTH SOUND' }),
    part([0, 23.129, -12], [20.244, 0.717, 31.011], 0x645449, 'metal'),
    part([0, 25.822, -12], [13.978, 4.691, 15.399], 0x544d42, 'roof'),
    part([0, 26.282, -12], [14.176, 1.683, 15.626], 0x385158, 'glass'),
    part([0, 28.196, -12], [14.549, 0.456, 16.227], 0x443c33, 'metal'),
    part([0, 9.438, -12], [19.237, 0.756, 32.216], 0x443c33, 'stone'),
  ]
  for (const side of [-1, 1]) {
    tunnel.push(
      part([7.67 * side, 17.196, -12], [3.521, 9.16, 30.578], 0x9c8260, 'stone'),
      part([7.67 * side, 11.741, 3.7], [2.731, 23.482, 1.549], 0xab997f, 'stone'),
      part([7.67 * side, 18.694, 4.571], [0.537, 2.574, 0.476], 0xffc460, 'glow'),
      part([7.67 * side, 24.229, 3.658], [3.236, 1.551, 2.143], iron, 'metal'),
    )
    for (let i = 0; i < 5; i++) {
      tunnel.push(
        part([side * 9.475, 17.123, -1.756 - 5.44 * i], [0.555, 7.336, 0.834], 0xb9a687, 'stone'),
        part([side * 9.489, 16.994, -4.46 - 5.44 * i], [0.281, 3.847, 3.258], iron, 'glass'),
      )
    }
  }
  const q = euler(0, -s * rightAngle, 0)
  physics.add({ kind: 'decor', p: [150 * s, 0, z], size: [23, 58, 60], q, parts: tunnel })
  const hall = [
    part([0, 8.232, -3.622], [14.2, 16.464, 11.628], 0x95583f, 'brick'),
    part([0, 10.993, 2.163], [7.139, 6.74, 0.308], 0x202225, 'metal'),
    part([0, 14.879, 2.461], [8.909, 1.038, 0.547], 0xe7d8bf, 'paint', { label: 'BAYLINE', ink: iron }),
    part([0, 16.739, -3.622], [15.676, 0.842, 13.052], 0x424e56, 'roof'),
    part([0, 17.989, -3.622], [12.791, 1.641, 9.211], 0x344c53, 'glass'),
    part([0, 19.033, -3.622], [13.622, 0.557, 9.907], 0x31464b, 'metal'),
  ]
  physics.add({ kind: 'decor', p: [145 * s, 0, 7], size: [16, 40, 20], q, parts: hall })
}

export function buildSkyline(physics: Physics) {
  district(physics, [0, 0, -171], 0, [27, 38, 64, 47, 42, 34, 43, 62, 79, 45, 38, 54, 24])
  district(physics, [-145, 0, -3], rightAngle, [16, 23, 45, 33, 29, 46, 63, 54, 77, 43, 29])
  district(physics, [145, 0, 22], -rightAngle, [51, 36, 27, 60, 68, 51, 47, 29, 37, 22, 16])
  district(physics, [-56, 0, 157], halfTurn, [18, 30, 53, 38, 64, 81, 49, 43, 28])
  bridge(physics)
  approach(physics, -1)
  approach(physics, 1)
}
