import { euler, rotate, add, type V3 } from '../math'
import { part, type Part, type Physics } from '../types'
import { beam, halfTurn, iron, place, rightAngle, sidewalk, white, yellow } from './model'

const red = 0xd93624
const enamel = 0x226068
const silver = 0x9ba8a9
const dark = 0x232e36

function hydrant(physics: Physics, x: number, z: number) {
  const cast: Part[] = [
    part([0, 0.045, 0], [0.423, 0.09, 0.423], iron, 'metal', { shape: 'octagon' }),
    part([0, 0.419, 0], [0.251, 0.779, 0.251], red, 'paint', { shape: 'cylinder' }),
    part([0, 0.141, 0], [0.299, 0.042, 0.299], red, 'paint', { shape: 'octagon' }),
    part([0, 0.732, 0], [0.332, 0.065, 0.332], red, 'paint', { shape: 'octagon' }),
    part([0, 0.804, 0], [0.282, 0.106, 0.282], yellow, 'paint', { shape: 'octagon' }),
    part([0, 0.867, 0], [0.101, 0.075, 0.101], iron, 'metal', { shape: 'octagon' }),
  ]
  for (const [a, r] of [[0, 0.206], [rightAngle, 0.159], [-rightAngle, 0.159]]) {
    const q = euler(rightAngle, a, 0)
    const at = (d: number): V3 => [Math.sin(a) * d, 0.54, Math.cos(a) * d]
    cast.push(
      part(at(0.13), [r, 0.176, r], red, 'paint', { shape: 'octagon', q }),
      part(at(0.219), [r * 1.048, 0.055, r * 1.048], iron, 'metal', { shape: 'octagon', q }),
      part(at(0.251), [0.084, 0.064, 0.084], silver, 'metal', { shape: 'octagon', q }),
    )
  }
  place(physics, [x, sidewalk, z], [0.46, 0.876, 0.461], cast,
    { kind: 'prop', mass: 61, hp: 61 }, x > 0 ? -1.02 : 0.66)
}

function bench(physics: Physics, x: number, z: number, yaw: number) {
  const slats: Part[] = []
  for (let i = 0; i < 4; i++) {
    slats.push(part([0, 0.489, -0.162 + i * 0.123], [1.961, 0.068, 0.111], 0x95623c, 'wood'))
    if (i < 3) {
      slats.push(part([0, 0.662 + 0.131 * i, -0.216 - 0.018 * i], [1.959, 0.114, 0.064],
        0xa57247, 'wood', { q: euler(-0.14, 0, 0) }))
    }
  }
  for (const s of [-1, 1]) {
    const edge = 0.816 * s
    slats.push(
      part([edge, 0.048, 0], [0.171, 0.096, 0.511], iron, 'metal'),
      part([edge, 0.237, 0], [0.11, 0.461, 0.171], iron, 'metal'),
      part([edge, 0.426, 0], [0.079, 0.058, 0.567], iron, 'metal'),
      beam([edge, 0.421, -0.213], [edge, 0.955, -0.305], 0.061, iron),
      part([edge, 0.69, -0.04], [0.061, 0.065, 0.437], iron, 'metal'),
      part([edge, 0.592, 0.148], [0.061, 0.204, 0.064], iron, 'metal'),
    )
  }
  place(physics, [x, sidewalk, z], [1.94, 0.946, 0.578], slats, { kind: 'prop', hp: 41, mass: 57 }, yaw)
}

function bin(physics: Physics, x: number, z: number) {
  const pieces: Part[] = [
    part([0, 0.418, 0], [0.549, 0.834, 0.549], enamel, 'metal', { shape: 'octagon' }),
    part([0, 0.858, 0], [0.564, 0.111, 0.564], iron, 'metal', { shape: 'octagon' }),
    part([0, 0.915, 0], [0.364, 0.029, 0.364], 0x11151c, 'rubber', { shape: 'octagon' }),
    part([0, 0.722, 0], [0.573, 0.08, 0.573], 0xb5c4ad, 'paint', { shape: 'octagon' }),
  ]
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    pieces.push(part([0.278 * Math.sin(a), 0.368, 0.278 * Math.cos(a)], [0.036, 0.656, 0.036], iron, 'metal'))
  }
  place(physics, [x, sidewalk, z], [0.552, 0.914, 0.552], pieces, { kind: 'prop', mass: 28, hp: 32 })
}

function newsbox(physics: Physics, x: number, z: number, yaw: number, daily: boolean) {
  const color = daily ? red : 0x275389
  const parts: Part[] = [
    part([0, 0.063, 0], [0.574, 0.126, 0.527], dark, 'rubber'),
    part([0, 0.395, 0], [0.397, 0.66, 0.33], color, 'paint'),
    part([0, 0.889, 0], [0.605, 0.588, 0.501], color, 'paint'),
    part([0, 1.112, 0.263], [0.548, 0.125, 0.034], color, 'paint', { label: daily ? 'DAILY' : 'POST' }),
    part([0, 0.842, 0.262], [0.508, 0.361, 0.035], iron, 'metal'),
    part([0.038, 0.844, 0.279], [0.323, 0.264, 0.013], 0xd5d4c9, 'paint'),
    part([-0.177, 0.831, 0.31], [0.042, 0.181, 0.058], silver, 'metal'),
    part([0.038, 0.916, 0.289], [0.283, 0.068, 0.009], iron, 'paint'),
  ]
  for (let i = 0; i < 3; i++) {
    parts.push(part([0.038, 0.84 - 0.039 * i, 0.29], [0.269, 0.013, 0.014], 0x646960, 'paint'))
  }
  place(physics, [x, sidewalk, z], [0.595, 1.178, 0.498], parts, { kind: 'prop', mass: 39, hp: 34 }, yaw)
}

function cone(physics: Physics, x: number, z: number) {
  const pieces = [
    part([0, 0.031, 0], [0.393, 0.062, 0.393], dark, 'rubber'),
    part([0, 0.388, 0], [0.336, 0.687, 0.336], 0xfa561e, 'paint', { shape: 'cone' }),
    part([0, 0.309, 0], [0.218, 0.087, 0.218], white, 'paint', { shape: 'octagon' }),
    part([0, 0.461, 0], [0.138, 0.054, 0.138], white, 'paint', { shape: 'octagon' }),
  ]
  place(physics, [x, 0, z], [0.327, 0.67, 0.327], pieces, { kind: 'prop', mass: 4, hp: 16 }, x * z)
}

function drum(physics: Physics, p: V3, color: number) {
  const parts: Part[] = [
    part([0, 0.455, 0], [0.612, 0.91, 0.612], color, 'metal', { shape: 'cylinder' }),
    part([0, 0.461, 0], [0.616, 0.215, 0.616], 0xe9e5d6, 'paint', { shape: 'cylinder' }),
    part([0.16, 0.935, 0.129], [0.091, 0.038, 0.091], iron, 'metal', { shape: 'octagon' }),
  ]
  for (const y of [0.023, 0.261, 0.642, 0.898]) {
    parts.push(part([0, y, 0], [0.634, 0.045, 0.634], iron, 'metal', { shape: 'cylinder' }))
  }
  place(physics, p, [0.62, 0.912, 0.62], parts, { kind: 'prop', mass: 54, hp: 36 })
}

function cargo(physics: Physics, p: V3, yaw: number) {
  const parts: Part[] = [
    part([0, 0.543, 0], [1.204, 0.903, 0.962], 0x9a6f42, 'wood'),
    part([0, 0.609, 0.488], [0.479, 0.196, 0.031], 0xd7b887, 'wood', { label: 'BW-07', ink: iron }),
  ]
  for (const side of [-1, 1]) {
    parts.push(
      part([0.421 * side, 0.052, 0], [0.129, 0.104, 0.999], 0x72583c, 'wood'),
      part([0.422 * side, 0.558, 0], [0.059, 0.935, 0.998], iron, 'metal'),
      part([0.592 * side, 0.557, 0], [0.066, 0.977, 1.042], 0xc49961, 'wood'),
      part([0, 0.556 + 0.407 * side, 0], [1.281, 0.098, 1.028], 0xc49961, 'wood'),
    )
  }
  place(physics, p, [1.25, 1.039, 1.023], parts, { kind: 'prop', mass: 82, hp: 43 }, yaw)
  const q = euler(0, yaw, 0)
  drum(physics, add(p, rotate(q, [1.115, 0, 0.106])), red)
  drum(physics, add(p, rotate(q, [1.893, 0, -0.056])), enamel)
}

export function placeProps(physics: Physics) {
  for (const [x, z] of [[-7.64, 22.72], [7.62, 15.694], [-7.624, -2.825], [7.656, -27.895],
    [-7.61, -46.027], [7.64, 41.665], [-37.39, -5.556], [50.542, 17.124],
    [-50.625, 42.12], [37.344, -28.168], [-50.622, -46.579], [37.374, 61.429]]) {
    hydrant(physics, x, z)
  }
  for (const [x, z, yaw] of [[-7.81, -17.326, rightAngle], [7.862, -13.468, -rightAngle],
    [-7.86, 29.612, rightAngle], [7.826, 33.268, -rightAngle], [-18.393, 0.184, 0], [19.767, 0.195, 0],
    [-23.171, 44.16, halfTurn], [23.476, 44.16, halfTurn], [37.17, 15.627, rightAngle]]) {
    bench(physics, x, z, yaw)
    bin(physics, x + Math.cos(yaw) * 1.668, z - Math.sin(yaw) * 1.668)
  }
  for (const [x, z, yaw] of [[-7.782, 16.58, rightAngle], [7.782, -1.157, -rightAngle],
    [-7.816, -25.93, rightAngle], [50.79, 27.927, -rightAngle], [-37.24, 21.016, -rightAngle]]) {
    newsbox(physics, x, z, yaw, true)
    newsbox(physics, x, z + 0.711, yaw, false)
  }
  for (const [x, z] of [[3.848, 23.419], [4.464, 25.116], [5.744, 25.596],
    [-3.672, -57.52], [-4.293, -60.996], [5.224, -53.17], [5.714, -54.713],
    [35.641, 41.917], [35.5, 40.04], [-40.017, 31.898], [-38.793, 31.976]]) {
    cone(physics, x, z)
  }
  cargo(physics, [5.624, 0, -57.027], rightAngle)
  cargo(physics, [-5.64, 0, -64.12], -rightAngle)
  cargo(physics, [-22.733, sidewalk, 13.819], 0)
  cargo(physics, [-14.268, sidewalk, -30.079], -0.115)
  cargo(physics, [55.283, sidewalk, -30.165], 0)
  cargo(physics, [57.101, sidewalk, 13.993], 0.087)
  cargo(physics, [-55.722, sidewalk, 57.961], halfTurn)
  cargo(physics, [41.132, 0, -62.729], halfTurn)
  cargo(physics, [64.11, 0, 54.879], halfTurn)
  cargo(physics, [-64.354, 0, -40.823], 0)
}
