import { euler } from '../math'
import { part, type Part, type Physics } from '../types'
import { avenues, beam, halfTurn, iron, place, rightAngle, sidewalk, streets, white } from './model'

const dark = 0x25313c
const galvanized = 0x727d7b

function signal(
  physics: Physics, x: number, z: number, yaw: number, name: string, green: boolean,
) {
  const amber = 0xe59a33
  const pole = 0x505963
  const parts: Part[] = [
    part([0, 0.145, 0], [0.367, 0.29, 0.367], iron, 'metal', { shape: 'octagon' }),
    part([0, 2.345, 0], [0.162, 4.69, 0.162], pole, 'metal', { shape: 'octagon' }),
    part([0, 4.633, 0], [0.24, 0.18, 0.24], galvanized, 'metal', { shape: 'octagon' }),
    part([-1.242, 4.547, 0], [2.523, 0.121, 0.128], pole, 'metal'),
    beam([0, 3.767, 0], [-1.122, 4.547, 0], 0.068, pole),
    part([-1.006, 4.204, 0.084], [1.73, 0.396, 0.045], white, 'paint'),
    part([-1.006, 4.204, 0.105], [1.685, 0.357, 0.037], 0x12675f, 'paint', { label: name }),
    part([-2.238, 3.946, 0], [0.464, 1.212, 0.283], amber, 'metal'),
    part([-2.238, 3.946, 0.138], [0.412, 1.174, 0.07], 0x191c21, 'rubber'),
    part([0, 2.06, 0.093], [0.351, 0.425, 0.242], amber, 'metal'),
    part([0, 2.06, 0.219], [0.31, 0.367, 0.04], dark, 'metal',
      { label: green ? '↑' : '∕', ink: green ? 0x66edc2 : 0xff6142 }),
  ]
  for (let i = 0; i < 3; i++) {
    const color = [0xff3820, 0xffaa26, 0x20f6b8][i]
    const on = i === (green ? 2 : 0)
    const y = 4.336 - i * 0.39
    parts.push(
      part([-2.238, y, 0.184], [0.261, 0.042, 0.261], on ? color : 0x393e41, on ? 'glow' : 'glass',
        { q: euler(rightAngle, 0, 0), shape: 'octagon', glow: on ? 1.1 : 0 }),
      part([-2.238, y + 0.151, 0.245], [0.333, 0.044, 0.25], amber, 'metal'),
    )
  }
  place(physics, [x, sidewalk, z], [0.277, 4.665, 0.277], parts, { kind: 'prop', hp: 65, mass: 87 }, yaw)
}

function streetLight(physics: Physics, x: number, z: number, yaw: number, banner: boolean) {
  const parts: Part[] = [
    part([0, 0.093, 0], [0.41, 0.186, 0.41], dark, 'metal', { shape: 'octagon' }),
    part([0, 0.449, 0], [0.269, 0.682, 0.269], iron, 'metal', { shape: 'octagon' }),
    part([0, 0.793, 0], [0.303, 0.094, 0.303], galvanized, 'metal', { shape: 'octagon' }),
    part([0, 2.813, 0], [0.157, 5.626, 0.157], iron, 'metal', { shape: 'octagon' }),
    beam([0, 5.61, 0], [-0.282, 6.28, 0], 0.152, iron),
    beam([-0.282, 6.28, 0], [-0.955, 6.728, 0], 0.14, iron),
    beam([-0.955, 6.728, 0], [-1.628, 6.894, 0], 0.132, iron),
    beam([-1.628, 6.894, 0], [-2.471, 6.936, 0], 0.111, iron),
    part([-2.455, 6.929, 0], [0.935, 0.18, 0.387], dark, 'metal', { shape: 'octagon' }),
    part([-2.455, 6.857, 0], [0.773, 0.191, 0.32], 0xffe6af, 'glow', { shape: 'octagon', glow: 0.308 }),
  ]
  if (banner) {
    parts.push(
      part([-0.435, 4.014, 0], [0.748, 1.702, 0.059], 0x125762, 'fabric'),
      part([-0.435, 4.502, 0], [0.733, 0.598, 0.064], 0xe16a33, 'paint', { label: '07' }),
      part([-0.435, 3.443, 0], [0.74, 0.227, 0.064], 0x125762, 'paint', { label: 'BAY' }),
      part([-0.435, 4.502, -0.035], [0.733, 0.598, 0.014], 0xe16a33, 'paint',
        { label: '07', q: euler(0, halfTurn, 0) }),
      part([-0.435, 3.443, -0.035], [0.74, 0.227, 0.014], 0x125762, 'paint',
        { label: 'BAY', q: euler(0, halfTurn, 0) }),
    )
    for (const y of [3.177, 4.856]) {
      parts.push(part([-0.423, y, 0], [0.875, 0.062, 0.09], galvanized, 'metal'))
    }
  }
  place(physics, [x, sidewalk, z], [0.255, 5.956, 0.255], parts, { kind: 'prop', hp: 70, mass: 92 }, yaw)
}

export function installTrafficLights(physics: Physics) {
  for (const [i, x] of avenues.entries()) {
    for (const [j, z] of streets.entries()) {
      for (const s of [-1, 1]) {
        const corner = s * (x === 0 ? 7.39 : 6.39)
        const offset = s * 6.39
        signal(physics, x + corner, z + offset, s > 0 ? 0 : halfTurn, ['TIDE ST', 'UNION ST', 'CANAL ST'][j], true)
        signal(physics, x + corner, z - offset, s * rightAngle, ['WHARF RD', 'BAY AVE', 'DOCK RD'][i], false)
      }
    }
  }
  for (const [x, z] of [[-7.64, 18.6], [7.64, 29], [-7.64, 37.7], [7.64, -10.2], [-7.64, -21.2],
    [7.64, -58.2], [-7.64, -48.9], [7.64, 65.3]]) {
    streetLight(physics, x, z, x > 0 ? 0 : halfTurn, z > -26 && z < 40)
  }
  for (const x of [-44, 44]) {
    streetLight(physics, x - 6.62, -17.9, halfTurn, false)
    streetLight(physics, x + 6.62, 23.2, 0, false)
    streetLight(physics, x + 6.62, -58.3, 0, false)
  }
  for (const x of [-27.8, 24.9]) {
    streetLight(physics, x, -43.68, rightAngle, false)
    streetLight(physics, x, 57.68, -rightAngle, false)
  }
}
