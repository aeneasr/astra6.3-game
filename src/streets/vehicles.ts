import { euler } from '../math'
import { part, type Part, type Physics } from '../types'
import { beam, halfTurn, iron, place, rightAngle, white, yellow } from './model'

type Model = 'cab' | 'sedan' | 'wagon' | 'service' | 'flatbed'
const rubber = 0x171b21
const trim = 0x202832
const chrome = 0xc3cdd0
const tint = 0x365466

function wheel(parts: Part[], x: number, z: number, r: number) {
  const spin = euler(0, 0, rightAngle)
  const outward = Math.sign(x)
  const face = x + outward * 0.13
  parts.push(
    part([x, r, z], [r * 2, 0.256, r * 2], rubber, 'rubber', { shape: 'cylinder', q: spin }),
    part([face, r, z], [r * 1.33, 0.023, r * 1.33], 0x858e91, 'metal', { shape: 'cylinder', q: spin }),
    part([face + 0.012 * outward, r, z], [r * 1.19, 0.02, r * 1.19], trim, 'metal',
      { shape: 'octagon', q: spin }),
    part([face + 0.041 * outward, r, z], [r * 0.43, 0.032, r * 0.43], 0x7f888b, 'metal',
      { shape: 'octagon', q: spin }),
    part([face + 0.058 * outward, r, z], [r * 0.24, 0.014, r * 0.24], 0x2a323a, 'metal',
      { shape: 'octagon', q: spin }),
  )
  for (let i = 0; i < 4; i++) {
    parts.push(part([face + 0.026 * outward, r, z], [0.018, 0.032, 1.19 * r], chrome, 'metal',
      { q: euler(i * Math.PI / 4, 0, 0) }))
  }
}

// A thrown vehicle presents its underside to the camera. Keep the hardware
// above the tire contact plane even on the shorter wheelbase.
function undercarriage(parts: Part[], nose: number, axle: number) {
  const steel = 0x82919a
  const exhaust = 0xb69b77
  const lengthwise = euler(rightAngle, 0, 0)
  parts.push(
    part([0, 0.19, 0.066], [0.484, 0.061, 1.845], 0x46525c, 'metal'),
    part([0, 0.15, 0], [0.093, 2 * axle, 0.093], steel, 'metal', { shape: 'octagon', q: lengthwise }),
    part([0, 0.165, axle], [0.771, 0.123, 0.668], 0x677780, 'metal', { shape: 'octagon' }),
    part([0, 0.153, -axle], [0.369, 0.117, 0.448], steel, 'metal', { shape: 'octagon' }),
    part([0.128, 0.166, -axle - 0.396], [0.933, 0.117, 0.418], 0x515e64, 'metal'),
    part([-0.336, 0.162, -0.164], [0.067, 2.34, 0.067], exhaust, 'metal',
      { shape: 'octagon', q: lengthwise }),
    beam([-0.336, 0.162, -1.315], [-0.495, 0.154, -axle - 0.196], 0.067, exhaust),
    part([-0.495, 0.162, -axle - 0.318], [0.271, 0.134, 0.436], steel, 'metal', { shape: 'octagon' }),
    part([-0.496, 0.171, -nose + 0.138], [0.089, 0.556, 0.089], chrome, 'metal',
      { shape: 'octagon', q: lengthwise }),
  )
  for (const s of [-1, 1]) {
    parts.push(
      part([s * 0.569, 0.19, 0], [0.097, 0.111, 2 * axle - 0.388], steel, 'metal'),
      part([0, 0.176, s * axle], [1.587, 0.116, 0.147], 0x73818d, 'metal'),
      part([0, 0.192, s * 0.65], [1.117, 0.068, 0.112], 0x637581, 'metal'),
    )
    for (const end of [-1, 1]) {
      parts.push(beam([s * 0.414, 0.168, end * (axle - 0.318)],
        [s * 0.718, 0.219, end * axle], 0.077, 0x5c6e7c))
    }
  }
}

/** +Z is the front bumper. Both wheelbases use the same light and grille assembly. */
function chassis(parts: Part[], halfWidth: number, nose: number, belt: number, color: number, plate: string) {
  const width = 2 * halfWidth
  const height = belt - 0.24
  const van = nose > 2.4
  const axle = nose * 0.65
  const hood = van ? 0.59 : 1.15
  const lightY = belt - 0.227
  const lamp = euler(rightAngle, 0, 0)
  undercarriage(parts, nose, axle)
  parts.push(
    part([0, 0.466, 0], [width - 0.488, 0.5, nose * 2 - 0.235], trim, 'rubber'),
    part([0, 0.24 + height / 2, 0], [width, height, 2 * nose], color, 'paint', { shape: 'coachwork' }),
    part([0, belt - 0.021, nose - hood / 2 - 0.068], [width - 0.219, 0.176, hood + 0.1], color, 'paint',
      { q: euler(0.063, 0, 0), shape: 'shell' }),
    part([0, 0.36, nose - 0.082], [width - 0.221, 0.191, 0.281], van ? iron : color, 'paint', { shape: 'octagon' }),
    part([0, lightY, nose - 0.02], [width * 0.464, 0.105, 0.244], trim, 'rubber', { shape: 'octagon', q: lamp }),
    part([0, 0.285, nose + 0.034], [width * 0.624, 0.067, 0.069], rubber, 'rubber'),
    part([0, 0.463, nose + 0.067], [0.431, 0.154, 0.027], iron, 'rubber'),
    part([0, 0.463, nose + 0.077], [0.411, 0.136, 0.027], 0xf3ebd5, 'paint', { label: plate, ink: iron }),
    part([0, lightY, nose + 0.056], [0.083, 0.083, 0.025], chrome, 'metal', { q: euler(0, 0, 0.785) }),
    part([0, 0.331, -nose + 0.074], [width - 0.185, 0.188, 0.295], van ? iron : color, 'paint', { shape: 'octagon' }),
    part([0, 0.588, -nose + 0.014], [0.46, 0.173, 0.077], trim, 'rubber'),
    part([0, 0.588, -nose - 0.022], [0.42, 0.146, 0.019], 0xffc859, 'paint',
      { label: plate, ink: trim, q: euler(0, halfTurn, 0) }),
  )
  for (let i = -2; i <= 2; i++) {
    parts.push(part([0, lightY + i * 0.044, nose + 0.037],
      [width * (0.454 - Math.abs(i) * 0.023), 0.015, 0.019], i === 2 ? chrome : 0x75797c, 'metal'))
  }
  for (const side of [-1, 1]) {
    const edge = side * halfWidth
    const bezel = { shape: 'octagon', q: lamp } as const
    parts.push(
      part([edge * 0.978, 0.312, 0], [0.065, 0.073, 2 * axle - nose * 0.393], trim, 'rubber'),
      part([edge * 0.67, lightY, nose - 0.061], [0.404, 0.18, 0.197], iron, 'metal', bezel),
      part([edge * 0.67, lightY, nose + 0.028], [0.339, 0.034, 0.141], 0x889da2, 'glass', bezel),
      part([edge * 0.716, lightY, nose + 0.043], [0.122, 0.03, 0.122], 0xfff1cc, 'glow', bezel),
      part([edge * 0.546, lightY, nose + 0.043], [0.081, 0.03, 0.082], 0xffecbd, 'glow', bezel),
      part([edge * 0.823, lightY, nose + 0.025], [0.052, 0.055, 0.107], 0xff9d36, 'glow', bezel),
      part([edge * 0.686, 0.373, nose + 0.004], [0.174, 0.042, 0.071], trim, 'rubber', bezel),
      part([edge * 0.686, 0.373, nose + 0.03], [0.084, 0.017, 0.035], 0xffebbe, 'glow'),
      part([edge * 0.698, lightY, -nose + 0.018], [0.413, 0.111, 0.195], trim, 'rubber', bezel),
      part([edge * 0.698, lightY, -nose - 0.032], [0.37, 0.052, 0.155], 0xa61e19, 'paint', bezel),
      part([edge * 0.698, lightY + 0.018, -nose - 0.057], [0.316, 0.023, 0.042], 0xff3926, 'glow', bezel),
      part([edge * 0.584, lightY - 0.032, -nose - 0.057], [0.086, 0.019, 0.033], white, 'glass'),
    )
    for (const end of [-1, 1]) {
      wheel(parts, edge - side * 0.135, end * axle, van ? 0.393 : 0.34)
    }
  }
}

function passenger(model: Model, color: number, plate: string) {
  const parts: Part[] = []
  const long = model === 'wagon'
  const taxi = model === 'cab'
  const back = long ? -2.05 : -1.57
  const pillar = long ? -1.88 : -0.91
  const height = long ? 1.506 : 1.391
  const centerY = (height + 0.85) / 2
  const centerZ = (pillar + 0.48) / 2
  chassis(parts, 0.911, 2.22, 0.87, color, plate)
  parts.push(
    part([0, 0.851, -0.491], [1.685, 0.082, 3.344], color, 'paint', { shape: 'octagon' }),
    part([0, centerY, centerZ], [1.653, height - 0.85, 0.48 - pillar], tint, 'glass'),
    part([0, centerY, 0.843], [1.65, height - 0.85, 0.73], tint, 'glass',
      { shape: 'wedge', q: euler(0, halfTurn, 0) }),
    part([0, centerY, (back + pillar) / 2], [1.652, height - 0.85, pillar - back], tint, 'glass',
      { shape: 'wedge' }),
    part([0, height, centerZ], [1.732, 0.155, 0.691 - pillar], color, 'paint', { shape: 'shell' }),
    part([0, 0.751, -2.199], [1.044, 0.039, 0.071], chrome, 'metal'),
  )
  if (taxi) {
    parts.push(
      part([0, height + 0.074, -0.28], [0.681, 0.08, 0.23], trim, 'rubber', { shape: 'octagon' }),
      part([0, height + 0.172, -0.28], [0.6, 0.21, 0.211], 0xffe399, 'glow',
        { glow: 0.2, label: 'TAXI', ink: rubber }),
    )
  }
  for (const s of [-1, 1]) {
    const x = 0.83 * s
    parts.push(
      beam([x, 0.875, 1.211], [x, height, 0.478], 0.075, color, 'paint'),
      beam([x, 0.876, back], [x, height, pillar], 0.119, color, 'paint'),
      beam([x, height, 0.486], [x, height, pillar], 0.074, color, 'paint'),
      beam([s * 0.669, 0.921, 1.15], [s * 0.041, 0.94, 1.123], 0.023, rubber, 'rubber'),
      part([x, centerY, -0.105], [0.066, height - 0.86, 0.097], trim, 'rubber'),
      part([x, 0.895, (back + 1.211) / 2], [0.064, 0.027, 1.211 - back], chrome, 'metal'),
      part([s * 0.931, 0.975, 0.913], [0.21, 0.048, 0.072], trim, 'rubber'),
      part([s * 1.006, 1.023, 0.876], [0.182, 0.113, 0.143], color, 'paint', { shape: 'octagon' }),
      part([s * 1.006, 1.026, 0.81], [0.136, 0.081, 0.014], chrome, 'glass'),
    )
    for (const z of [-1.019, -0.104, 0.986]) {
      parts.push(part([s * 0.899, 0.579, z], [0.028, 0.445, 0.013], 0x4c4940, 'rubber'))
    }
    for (const z of [-0.839, 0.12]) {
      parts.push(
        part([s * 0.9, 0.739, z], [0.029, 0.052, 0.178], trim, 'rubber'),
        part([s * 0.916, 0.747, z], [0.03, 0.03, 0.151], chrome, 'metal'),
      )
    }
    if (taxi) {
      parts.push(
        part([s * 0.902, 0.46, 0], [0.015, 0.072, 2.082], trim, 'rubber'),
        part([s * 0.912, 0.609, 0.429], [0.672, 0.159, 0.014], yellow, 'paint',
          { label: 'BAY CAB', ink: trim, q: euler(0, s * rightAngle, 0) }),
      )
    } else if (long) {
      parts.push(
        part([x, centerY, -1.156], [0.073, height - 0.85, 0.081], trim, 'rubber'),
        part([s * 0.665, height + 0.079, centerZ], [0.084, 0.091, 1.914], iron, 'metal'),
      )
    }
  }
  return parts
}

function commercial(flatbed: boolean, color: number, plate: string) {
  const parts: Part[] = []
  chassis(parts, 1.015, 2.61, 1.077, color, plate)
  parts.push(
    part([0, 1.553, 1.066], [1.901, 0.956, 1.01], tint, 'glass'),
    part([0, 1.52, 1.789], [1.9, 1.02, 0.443], tint, 'glass',
      { shape: 'wedge', q: euler(0, halfTurn, 0) }),
    part([0, 1.499, 0.54], [1.953, 1.102, 0.227], color, 'paint'),
    part([0, 2.038, 1.03], [1.974, 0.164, 1.279], color, 'paint', { shape: 'shell' }),
    part([0, 2.129, 1.085], [1.374, 0.09, 0.32], iron, 'metal'),
    part([0, 2.226, 1.085], [1.25, 0.13, 0.215], 0xff8721, 'glow', { glow: 0.46 }),
  )
  for (const s of [-1, 1]) {
    const x = s * 0.941
    parts.push(
      beam([x, 1.058, 2.018], [x, 2.052, 1.57], 0.106, color, 'paint'),
      part([s * 1.044, 1.265, 1.676], [0.229, 0.079, 0.089], trim, 'rubber'),
      part([s * 1.156, 1.403, 1.661], [0.19, 0.303, 0.104], trim, 'rubber'),
      part([s * 1.156, 1.403, 1.6], [0.152, 0.253, 0.024], chrome, 'glass'),
      part([s * 1.015, 0.869, 0.838], [0.063, 0.069, 0.233], trim, 'rubber'),
      part([s * 0.88, 0.275, 0.701], [0.433, 0.072, 1.08], chrome, 'metal'),
      part([s * 1.009, 0.727, 0.537], [0.024, 0.636, 0.021], iron, 'rubber'),
    )
  }
  if (flatbed) {
    parts.push(
      part([0, 1.046, -1.082], [2.019, 0.12, 3.011], 0x696d71, 'metal'),
      part([0, 1.253, -2.505], [2.025, 0.357, 0.11], chrome, 'metal'),
      part([0.38, 1.537, -0.305], [0.879, 0.86, 0.973], 0xaf8156, 'wood'),
    )
    for (const s of [-1, 1]) {
      parts.push(
        part([s * 0.985, 1.262, -1.016], [0.09, 0.378, 2.956], chrome, 'metal'),
        part([s * 0.882, 1.527, 0.275], [0.085, 1.066, 0.087], iron, 'metal'),
      )
    }
    for (let i = 0; i < 3; i++) {
      parts.push(part([-0.735 + 0.327 * i, 1.28, -1.297], [0.32, 2.26, 0.32], iron, 'metal',
        { q: euler(rightAngle, 0, 0), shape: 'octagon' }))
    }
  } else {
    const teal = 0x166578
    parts.push(
      part([0, 1.605, -1.048], [1.962, 1.237, 3.019], color, 'paint'),
      part([0, 2.213, -1.048], [1.989, 0.238, 3.056], color, 'paint', { shape: 'shell' }),
      part([0, 1.419, -2.557], [1.775, 1.59, 0.041], iron, 'rubber'),
      part([0, 2.205, -2.561], [0.526, 0.084, 0.069], 0xd33120, 'glow'),
      part([0, 0.762, -2.633], [1.627, 0.131, 0.025], 0xc13e1d, 'paint'),
      part([0, 0.416, -2.616], [1.022, 0.057, 0.293], chrome, 'metal'),
    )
    for (const s of [-1, 1]) {
      parts.push(
        part([s * 0.984, 1.568, -1.069], [2.916, 0.444, 0.022], teal, 'paint',
          { label: 'PORT WORKS', ink: white, q: euler(0, s * rightAngle, 0) }),
        part([s * 0.984, 1.237, -1.069], [0.018, 0.099, 2.916], 0xd44c2b, 'paint'),
        part([s * 0.986, 2.12, -1.069], [0.042, 0.052, 2.956], chrome, 'metal'),
        part([s * 0.984, 1.622, -1.124], [0.018, 1.064, 0.016], iron, 'rubber'),
        part([s * 0.436, 1.442, -2.59], [0.842, 1.45, 0.063], color, 'paint'),
        part([s * 0.444, 1.773, -2.619], [0.73, 0.613, 0.038], trim, 'rubber'),
        part([s * 0.444, 1.773, -2.642], [0.653, 0.54, 0.029], tint, 'glass'),
        part([s * 0.436, 1.16, -2.625], [0.655, 0.332, 0.018], 0xbfc6bf, 'paint'),
        part([s * 0.436, 1.16, -2.637], [0.603, 0.292, 0.014], color, 'paint'),
        part([s * 0.089, 1.18, -2.658], [0.052, 0.266, 0.056], trim, 'rubber'),
        part([s * 0.922, 1.236, -2.564], [0.099, 0.588, 0.07], trim, 'rubber'),
        part([s * 0.922, 1.265, -2.603], [0.065, 0.394, 0.034], 0xb7352b, 'glow'),
        part([s * 0.89, 0.963, -2.562], [0.127, 0.091, 0.051], 0xf59a4c, 'paint'),
        part([s * 0.651, 2.349, -0.961], [0.084, 0.125, 2.731], iron, 'metal'),
        part([s * 0.651, 2.448, -0.961], [0.067, 0.079, 2.769], chrome, 'metal'),
      )
      for (const y of [0.959, 1.894]) {
        parts.push(part([s * 0.842, y, -2.64], [0.158, 0.055, 0.051], chrome, 'metal'))
      }
    }
    for (let i = 0; i < 7; i++) {
      parts.push(
        part([0, 2.436, 0.186 - 0.391 * i], [1.264, 0.056, 0.092], chrome, 'metal'),
        part([(i - 3) * 0.219, 0.758, -2.655], [0.104, 0.125, 0.016], white, 'paint', { q: euler(0, 0, 0.46) }),
      )
    }
  }
  return parts
}

export function parkVehicles(physics: Physics) {
  function park(x: number, z: number, yaw: number, model: Model, color: number) {
    const truck = model === 'service' || model === 'flatbed'
    const plate = 'BW ' + (100 + Math.round(Math.abs(x * 1387 + z * 413)) % 900)
    const parts = truck ? commercial(model === 'flatbed', color, plate) : passenger(model, color, plate)
    const h = truck ? (model === 'service' ? 2.34 : 2.11) : model === 'wagon' ? 1.59 : 1.48
    place(physics, [x, 0, z], truck ? [2.02, h, 5.22] : [1.82, h, 4.44], parts,
      { kind: 'car', mass: truck ? 2020 : 1210 }, yaw)
  }
  park(-5.28, 19.89, 0.124, 'cab', yellow)
  park(5.42, 22.09, halfTurn - 0.08, 'service', 0xe5e6db)
  park(-5.38, 36.44, -0.041, 'sedan', 0x46688a)
  park(5.41, 39.05, halfTurn, 'wagon', 0xa73928)
  park(-5.55, -8.57, 0.04, 'wagon', 0x327775)
  park(5.62, -18.85, halfTurn + 0.038, 'sedan', 0xc64b34)
  park(-5.06, -57.58, 0.2, 'flatbed', 0xf4a43d)
  park(-40.31, -53.78, halfTurn, 'wagon', 0x4c5560)
  park(-48.52, -14.17, 0.11, 'sedan', 0xc3d0d5)
  park(-39.52, 28.85, halfTurn, 'service', 0xe4e5e3)
  park(-48.44, 35.24, -0.095, 'wagon', 0xc15342)
  park(40.04, -17.31, 0.08, 'cab', yellow)
  park(48.31, 34.7, halfTurn, 'sedan', 0x347996)
  park(39.79, 24.7, 0.04, 'flatbed', 0x548295)
  park(-23.06, -41.46, -rightAngle, 'sedan', 0xdfdad0)
  park(22.84, -32.92, rightAngle, 'wagon', 0x9cadbe)
  park(20.3, 10.96, rightAngle + 0.03, 'sedan', 0xe46337)
  park(-19.1, 2.97, -rightAngle, 'wagon', 0x6c829c)
  park(-19.44, 55.26, rightAngle, 'cab', yellow)
  park(26.47, 46.49, -rightAngle + 0.024, 'service', 0xcdd2cb)
}
