import { euler } from '../math'
import { beam } from '../streets/model'
import { part, type Part, type V3 } from '../types'
import { hullSize, windshield } from './meshes'

const orange = 0xff5418, ochre = 0xfcb72b, red = 0xbd351b, ivory = 0xfff6df
const graphite = 0x1e303d, rubber = 0x0d1822, steel = 0x93a7ae, alloy = 0x485c68, glass = 0x054657
const sides = [-1, 1]
const rightAngle = Math.PI / 2
const along = euler(rightAngle, 0, 0), across = euler(0, 0, rightAngle)
const shell = { shape: 'shell' } as const
const drum = { shape: 'cylinder' } as const

export function podParts(): Part[] {
  const parts: Part[] = [
    part([0, -.05, 0], [2.26, 1.53, 1.68], orange, 'paint', shell),
    part([0, -.72, 0], [2.31, .29, 1.71], graphite, 'rubber', shell),
    part([0, .36, 0], [2.31, .33, 1.73], graphite, 'paint', shell),
    part([0, .36, 0], [2.34, .15, 1.75], 0xffc333, 'glow', { ...shell, glow: 2.4 }),
    part([0, .64, 0], [2.19, .23, 1.55], orange, 'paint', shell),
    part([0, .739, 0], [1.73, .065, 1.11], red, 'paint', shell),
    part([0, .76, 0], [1.66, .05, 1.06], orange, 'paint', shell),
    part([0, .78, 0], [.65, .115, .49], graphite, 'metal', { shape: 'octagon' }),
    part([0, .84, 0], [.47, .09, .29], steel, 'metal', { shape: 'octagon' }),
    part([0, 1.02, 0], [.082, .32, .082], ochre, 'paint', { shape: 'capsule', q: across }),
    // Keep the rescue mark visible when the load passes overhead.
    part([0, -.854, 0], [1.50, .055, 1.13], orange, 'paint', { shape: 'octagon', glow: .23 }),
    part([0, -.884, 0], [.67, .015, .225], ivory, 'paint', { glow: .47 }),
    part([0, -.884, 0], [.225, .015, .67], ivory, 'paint', { glow: .47 }),
  ]
  for (const s of sides) {
    const face = euler(0, s < 0 ? Math.PI : 0, 0)
    parts.push(
      beam([s*.12, .84, 0], [s*.12, 1.02, 0], .08, ochre, 'paint', 'cylinder'),
      part([0, -.20, s*.832], [1.46, .62, .08], red, 'paint', shell),
      part([0, -.20, s*.864], [1.40, .56, .055], orange, 'paint', shell),
      part([s*.19, -.19, s*.895], [.89, .252, .012], graphite, 'paint', { label: 'RESCUE', q: face }),
      part([s*-.437, -.19, s*.896], [.26, .096, .009], ivory, 'paint'),
      part([s*-.437, -.19, s*.896], [.096, .26, .009], ivory, 'paint'),
      part([s*1.127, -.17, 0], [.09, .69, .91], graphite, 'rubber', shell),
      part([s*1.168, -.17, 0], [.04, .57, .81], alloy, 'metal', shell),
      part([s*1.19, -.17, 0], [.026, .15, .41], ivory, 'paint'),
      part([s*1.19, -.17, 0], [.026, .41, .15], ivory, 'paint'),
      part([s*.86, .65, 0], [.13, .29, 1.43], graphite, 'metal', shell),
      part([s*.86, .772, 0], [.085, .06, .83], ivory, 'paint'),
      part([0, -.69, s*.851], [.58, .13, .031], rubber, 'rubber'),
      part([s*.6, -.884, 0], [.092, .019, .56], 0xffc333, 'glow', { glow: 1.5 }),
    )
    for (const t of sides) {
      const x = s*.96, z = t*.61
      parts.push(
        part([x, -.76, z], [.46, .28, .53], rubber, 'rubber', { shape: 'octagon' }),
        part([x, -.04, z], [.45, 1.49, .52], graphite, 'paint', { shape: 'octagon' }),
        part([x, .36, z], [.47, .12, .54], 0xffe6a3, 'glow', { shape: 'octagon', glow: 1.8 }),
        part([x, -.18, t*.875], [.185, .435, .038], steel, 'metal'),
        part([x, -.15, t*.891], [.135, .23, .025], rubber, 'rubber'),
        part([x, -.13, t*.902], [.082, .205, .034], ochre, 'paint', { q: euler(t*.13, 0, 0) }),
        part([x, -.255, t*.90], [.057, .161, .057], alloy, 'metal', { ...drum, q: across }),
        part([x, .625, z], [.46, .22, .536], alloy, 'metal', { shape: 'octagon' }),
        part([x, .735, z], [.092, .04, .092], steel, 'metal', { shape: 'octagon' }),
        part([s*.48, -.705, t*.85], [.21, .075, .027], ivory, 'paint'),
      )
    }
    for (let i = -1; i <= 1; i++) {
      parts.push(part([i*.155, -.69, s*.871], [.075, .103, .018], ochre, 'paint', { q: euler(0, 0, -.45) }))
    }
  }
  return parts
}

export const tipLight: V3 = [0, 2.28, 6.66]
export const bellyLight: V3 = [0, -.81, 1.7]
export const searchPivot: V3 = [0, -1.02, -2.17]
export const mainHub: V3 = [0, 2.00, -.15]
export const tailHub: V3 = [.31, 1.01, 6.35]

export const airframe: Part[] = [
  part([0, 0, 0], hullSize, orange, 'paint', { shape: 'fuselage' }),
  part([0, 0, 0], hullSize, glass, 'glass', { shape: 'canopy', repeat: -1 }),
  part([0, -.48, -3.08], [.86, .27, .32], graphite, 'paint', shell),
  part([0, -.50, -3.229], [.44, .086, .034], ivory, 'glow', { ...shell, glow: .37 }),
  part([0, 1.05, -.68], [1.78, .23, 1.53], ivory, 'paint', shell),
  part([0, 1.21, .29], [1.33, .57, 2.82], graphite, 'metal', shell),
  part([0, 1.49, -.15], [.79, .29, .79], alloy, 'metal', drum),
  part([0, 1.75, -.15], [.25, .48, .25], steel, 'metal', drum),
  part([0, 1.79, -.15], [.53, .10, .53], graphite, 'metal', drum),
  part(mainHub, [.68, .21, .68], graphite, 'metal', drum),
  part([0, 2.12, -.15], [.58, .24, .58], orange, 'paint', { shape: 'sphere' }),

  // Skid crossmember, belly plate and hoist drum. The cable leaves at y = -1.62.
  part([0, -.93, -.34], [1.79, .33, 3.17], graphite, 'paint', shell),
  part([0, -1.09, -1.10], [1.40, .455, .032], graphite, 'paint',
    { q: euler(rightAngle, 0, Math.PI), label: 'RESCUE', ink: ivory, glow: .32 }),
  part([0, -1.17, 0], [1.03, .37, .82], alloy, 'metal', { shape: 'octagon' }),
  part([0, -1.33, 0], [.51, .79, .51], graphite, 'rubber', { ...drum, q: across }),
  part([0, -1.55, 0], [.33, .14, .33], ochre, 'paint', drum),
  part(searchPivot, [.64, .50, .58], graphite, 'paint', { shape: 'sphere' }),

  // Tapered boom, horizontal stabilizer and swept fin.
  part([0, .51, 4.52], [1.01, 4.40, 1.055], ivory, 'paint',
    { shape: 'cone', q: euler(rightAngle - .10, 0, 0) }),
  part([0, .38, 3.19], [.891, .137, .915], graphite, 'paint', { ...drum, q: euler(rightAngle - .10, 0, 0) }),
  part([0, .65, 5.53], [.38, 1.91, .43], orange, 'paint',
    { ...drum, q: euler(rightAngle - .10, 0, 0) }),
  part([0, .59, 5.07], [3.04, .12, .61], ivory, 'paint', shell),
  part([0, 1.06, 6.36], [.24, 2.44, .76], orange, 'paint',
    { ...shell, q: euler(.255, 0, 0) }),
  part([0, 1.92, 6.59], [.254, .26, .737], ivory, 'paint', { ...shell, q: euler(.255, 0, 0) }),
  part([0, 2.13, 6.65], [.25, .21, .66], graphite, 'paint', { ...shell, q: euler(.255, 0, 0) }),
  part([0, 1.01, 6.35], [.41, .57, .41], alloy, 'metal', { ...drum, q: across }),
  part(tailHub, [.27, .26, .27], ivory, 'paint', { ...drum, q: across }),
]

// Follow the glass surface along the centre post, side posts and lower seal.
function gasket(path: V3[], width: number, color: number) {
  for (let i = 1; i < path.length; i++) {
    const trim = beam(path[i - 1], path[i], width, color, 'paint', 'octagon')
    trim.size[1] += .23*width
    airframe.push(trim)
  }
}
const centre = (windshield[0].length - 1) / 2
gasket(windshield.map(ring => ring[centre]), .083, graphite)
gasket(windshield[4], .081, graphite)
gasket(windshield[windshield.length - 1], .12, ivory)
for (const s of sides) {
  gasket(windshield.map(ring => ring[centre*(1 + s)]), .071, graphite)
  const side = euler(0, s*rightAngle, 0)
  const aft = euler(0, s*1.29, 0)
  const nav = s > 0 ? 0x2dffc1 : 0xff3820
  airframe.push(
    // Sliding door, window seals and cabin livery.
    part([1.13*s, .06, .14], [.20, 1.31, 1.89], red, 'paint', shell),
    part([1.152*s, .08, .14], [.17, 1.22, 1.83], orange, 'paint', shell),
    part([1.232*s, -.326, .14], [1.74, .322, .030], ivory, 'paint', { q: side, label: 'RESCUE', ink: graphite }),
    part([1.227*s, -.54, .14], [.045, .066, 1.68], graphite, 'paint'),
    part([1.216*s, .312, .14], [.132, .844, 1.72], graphite, 'rubber', shell),
    part([1.258*s, .314, .14], [.078, .701, 1.57], glass, 'glass', shell),
    part([1.30*s, .314, .14], [.022, .738, .067], graphite, 'paint'),
    part([1.15*s, .756, .14], [.10, .094, 1.87], ivory, 'paint', shell),
    part([1.246*s, -.03, 1.015], [.081, .11, .234], alloy, 'metal', shell),
    part([1.073*s, .214, 1.55], [.645, .65, .089], graphite, 'paint', { ...shell, q: aft }),
    part([1.119*s, .214, 1.563], [.43, .14, .025], ivory, 'paint', { q: aft }),
    part([1.119*s, .214, 1.563], [.14, .43, .025], ivory, 'paint', { q: aft }),
    part([1.102*s, -.177, 1.559], [.42, .11, .016], graphite, 'paint', { q: aft, label: 'SAR • 17' }),

    // Turbine nacelles and exhaust nozzles.
    part([.654*s, 1.086, .68], [.78, .80, 2.66], ivory, 'paint', shell),
    part([.65*s, 1.17, -.482], [.624, .535, .47], graphite, 'rubber', shell),
    part([.68*s, 1.10, 1.98], [.56, .60, .51], alloy, 'metal', { ...drum, q: along }),
    part([.68*s, 1.10, 2.27], [.505, .087, .455], steel, 'metal', { ...drum, q: along }),
    part([.68*s, 1.10, 2.315], [.414, .027, .367], rubber, 'rubber', { ...drum, q: along }),

    // Crew steps and curved skid noses.
    part([1.405*s, -1.53, .04], [.143, 3.89, .143], graphite, 'paint', { shape: 'capsule', q: along }),
    beam([1.405*s, -1.53, -1.85], [1.405*s, -1.46, -2.21], .14, graphite, 'paint', 'cylinder'),
    beam([1.405*s, -1.46, -2.21], [1.405*s, -1.28, -2.53], .14, ochre, 'paint', 'cylinder'),
    part([1.405*s, -1.28, -2.53], [.14, .14, .14], graphite, 'rubber', { shape: 'sphere' }),
    part([1.248*s, -1.17, -.08], [.317, .073, 2.24], alloy, 'metal'),
    part([1.404*s, -1.17, -.08], [.018, .061, 2.21], ochre, 'paint'),
    part([.68*s, -1.068, -.27], [.128, .075, 2.40], ivory, 'paint', { ...shell, glow: .15 }),
    part([.39*s, -1.33, 0], [.58, .081, .58], ochre, 'paint', { ...drum, q: across }),

    part([1.48*s, .65, 5.07], [.112, .41, .70], orange, 'paint', { ...shell, q: euler(.18, 0, 0) }),
    part([1.50*s, .66, 4.746], [.14, .15, .15], nav, 'glow', { shape: 'sphere', glow: 3 }),
    part([.129*s, 1.58, 6.49], [.54, .36, .014], orange, 'paint', { label: '17', q: side }),
  )
  for (const z of [-1.17, 1.02]) {
    airframe.push(
      beam([.78*s, -.76, z], [1.405*s, -1.51, z], .144, ivory, 'paint', 'cylinder'),
      part([1.118*s, -1.17, z], [.28, .10, .208], graphite, 'metal'),
      part([1.405*s, -1.515, z], [.193, .25, .183], alloy, 'metal', { ...drum, q: along }),
      part([1.405*s, -1.515, z - .19], [.15, .14, .15], ivory, 'paint', { ...drum, q: along }),
    )
  }
  for (let i = 0; i < 4; i++) {
    airframe.push(
      part([.65*s, 1.072 + i*.067, -.706], [.46, .021, .051], alloy, 'metal'),
      part([1.039*s, 1.12, .718 + i*.148], [.031, .33, .081], graphite, 'rubber', { q: euler(.29, 0, 0) }),
    )
  }
}
for (const z of [3.51, 3.84]) {
  const d = 1.01 * (6.72 - z) / 4.4
  airframe.push(part([0, .51 + (z - 4.52)*.10, z], [d+.04, .20, d+.07], orange, 'paint',
    { ...drum, q: euler(rightAngle - .10, 0, 0) }))
}

export const blade = [
  part([.47, 0, 0], [.22, .72, .22], steel, 'metal', { ...drum, q: across }),
  part([.77, 0, 0], [.43, .15, .27], alloy, 'metal'),
  part([3.17, .078, 0], [4.78, .075, .313], graphite, 'paint', { q: euler(.12, 0, .033) }),
  part([5.35, .151, 0], [.15, .082, .32], ivory, 'paint', { q: euler(.12, 0, .033) }),
  part([5.67, .16, .025], [.37, .076, .31], ochre, 'paint', { ...shell, q: euler(.12, -.14, .033) }),
]
export const tailBlade = [
  part([0, .47, 0], [.069, .89, .151], graphite, 'paint'),
  part([0, .806, 0], [.071, .096, .154], ivory, 'paint'),
  part([0, .93, 0], [.071, .15, .154], orange, 'paint'),
]
