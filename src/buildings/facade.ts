import { euler } from '../math'
import { part, type Mat, type Part } from '../types'
import { black, brass, pearl, slab, type Plan, type Space, type Storey } from './site'

function wallFinish(style: Plan['style']): Mat {
  if (style === 'loft' || style === 'arches' || style === 'works') return 'brick'
  if (style === 'terrace') return 'stone'
  return 'metal'
}

function pier(at: Space, { plan, level, rise }: Storey, corner: boolean, lamp: boolean) {
  const { style, colors: [wall, trim, steel] } = plan
  const masonry = wallFinish(style)
  const h = rise
  const pieces: Part[] = [
    part([0, 0, 0], [0.56, h, 0.56], style === 'lumen' ? trim : wall, masonry === 'metal' ? 'stone' : masonry),
  ]
  if (style === 'lumen') {
    // Tall stone fins cast shadows into the deeply recessed curtain wall.
    pieces.push(
      part([0, 0, 0.32], [corner ? 0.46 : 0.32, h, 0.22], trim, 'stone'),
      part([0, 0, 0.46], [0.17, h, 0.11], steel, 'metal'),
      part([0, 0, 0.53], [0.065, h, 0.05], brass, 'metal'),
    )
    if (level === 1 || level === 4 || level === plan.levels - 1) {
      for (const x of [-0.16, 0.16]) {
        pieces.push(part([x, h / 2 - 0.41, 0.36], [0.085, 0.82, 0.27], brass, 'metal'))
      }
    }
  } else if (style === 'arches' || style === 'terrace' || !level) {
    pieces.push(
      part([0, h / 2 - 0.3, 0], [0.78, 0.26, 0.79], trim, 'stone'),
      part([0, h / 2 - 0.49, 0], [0.66, 0.12, 0.67], trim, 'stone'),
      part([0, -h / 2 + 0.18, 0], [0.68, 0.36, 0.68], trim, 'stone'),
    )
    if (corner || !level) {
      for (let y = -h / 2 + 0.62; y < h / 2 - 0.55; y += 0.57) {
        pieces.push(part([0, y, 0], [0.64, 0.39, 0.64], trim, 'stone'))
      }
    } else {
      pieces.push(part([0, -0.08, 0.28], [0.14, h - 1.12, 0.075], trim, 'stone'))
    }
  } else if (style === 'loft') {
    pieces.push(
      part([0, h / 2 - 0.19, 0], [0.69, 0.23, 0.69], trim, 'stone'),
      part([0, 0, 0.32], [0.31, h, 0.08], wall, 'brick'),
    )
  } else {
    pieces.push(part([0, 0, 0.28], [0.37, h, 0.08], steel, 'metal'))
  }
  if (!level && lamp) {
    pieces.push(
      part([0, 0.21, 0.51], [0.28, 0.81, 0.22], steel, 'metal'),
      part([0, 0.21, 0.65], [0.19, 0.62, 0.14], 0xffdb94, 'glow'),
      part([0, 0.59, 0.6], [0.4, 0.09, 0.4], brass, 'metal'),
    )
  }
  at.body('column', [0, h / 2, 0], [0.56, h, 0.56], pieces)
}

/** Elliptical stone arches with a projecting centre keystone. */
function arch(parts: Part[], width: number, spring: number, radius: number, trim: number) {
  const segments = 11
  const half = width / 2
  for (let i = 0; i < segments; ++i) {
    const t = (i + 0.5) * Math.PI / segments
    const x = half * Math.cos(t)
    const y = radius * Math.sin(t)
    const angle = Math.atan2(-radius * Math.cos(t), half * Math.sin(t))
    const length = Math.hypot(half * Math.sin(t), radius * Math.cos(t)) * Math.PI / segments
    const key = i === 5
    parts.push(part([x, spring + y, key ? 0.36 : 0.27],
      [length + (key ? 0.018 : 0.055), key ? 0.51 : 0.28, key ? 0.41 : 0.33],
      trim, 'stone', { q: euler(0, 0, angle) }))
  }
}

function shopfront(at: Space, parts: Part[], plan: Plan, width: number, half: number, index: number, side: number) {
  const { style, colors: [wall, , steel, , paint] } = plan
  const busy = side === (plan.x[0] < 0 ? 1 : 3) || side === (plan.z[0] > 0 ? 2 : 0)
  if (style === 'works') {
    parts.push(part([0, -0.58, 0.19], [width, 2 * half - 1.17, 0.07], steel, 'metal'))
    for (let y = -half + 0.05; y < half - 1.17; y += 0.23) {
      parts.push(part([0, y, 0.24], [width, 0.035, 0.045], wall, 'metal'))
    }
    parts.push(part([0, 0.33, 0.28], [0.94, 0.47, 0.05], 0xf2bd4b, 'paint',
      { label: 'BAY ' + (index + 1), ink: black }))
    return
  }
  const shade = style === 'terrace' || (style !== 'ribbon' && style !== 'lumen' && index % 2 === 0)
  if (shade) {
    const awning = [
      part([0, 0.1, 0], [width - 0.08, 0.09, 1.52], paint, 'fabric', { q: euler(0.35, 0, 0) }),
      part([0, -0.25, 0.7], [width - 0.08, 0.23, 0.1], paint, 'fabric'),
      part([0, -0.31, 0.76], [width - 0.08, 0.036, 0.025], pearl, 'paint'),
    ]
    if (style === 'terrace' || (style === 'loft' && busy)) {
      for (let i = -3; i <= 3; ++i) {
        awning.push(part([i * width / 7, 0.15, 0.02], [width / 15, 0.02, 1.51], pearl, 'fabric', { q: euler(0.35, 0, 0) }))
      }
    }
    for (const sign of [-1, 1]) {
      awning.push(part([sign * (width / 2 - 0.12), -0.35, -0.03], [0.055, 0.05, 1.39], steel, 'metal',
        { q: euler(-0.31, 0, 0) }))
    }
    at.body('prop', [0, style === 'arches' ? 3.03 : 3.49, 0.83], [width - 0.08, 0.76, 1.52], awning)
  }
  if (!busy || !plan.signs) return

  // Suspend enamel and brass shop signs from the transom. Leave the other
  // panes clear so there are glimpses into the illuminated shop displays.
  const count = side % 2 ? plan.z[2] : plan.x[2]
  if (index === 0 || index === count - 1) {
    const word = plan.signs[index === 0 ? 0 : 1]
    const w = Math.min(width * 0.78, 0.26 * word.length + 0.51)
    const y = style === 'arches' ? -0.42 : -0.19
    parts.push(
      part([0, y, 0.23], [w + 0.11, 0.69, 0.12], brass, 'metal'),
      part([0, y, 0.31], [w, 0.59, 0.065], paint, 'paint', { label: word, ink: pearl }),
    )
    for (const sign of [-1, 1]) {
      parts.push(
        part([sign * (w * 0.34), y + 0.62, 0.21], [0.029, 0.74, 0.038], black, 'metal'),
        part([sign * (w / 2 - 0.017), y, 0.35], [0.038, 0.038, 0.02], pearl, 'paint'),
      )
    }
    if (style === 'lumen') {
      parts.push(
        part([0, y + 0.7, 0.24], [0.43, 0.43, 0.12], brass, 'metal', { q: euler(0, 0, Math.PI / 4) }),
        part([0, y + 0.7, 0.33], [0.14, 0.77, 0.08], 0xffc867, 'glow'),
      )
    }
  } else if (index === count - 2) {
    const x = width * 0.22
    parts.push(
      part([x, -0.58, 0.21], [0.97, 1.45, 0.1], 0xa5794d, 'wood'),
      part([x, -0.58, 0.27], [0.85, 1.31, 0.07], 0x222e30, 'paint'),
      part([x, -0.17, 0.32], [0.69, 0.25, 0.05], 0x222e30, 'paint', { label: plan.name, ink: brass }),
      part([x, -0.37, 0.32], [0.67, 0.02, 0.02], brass, 'metal'),
      part([x, -0.59, 0.32], [0.76, 0.18, 0.03], 0x222e30, 'paint', { label: plan.signs[0], ink: pearl }),
      part([x, -0.83, 0.32], [0.76, 0.18, 0.03], 0x222e30, 'paint', { label: plan.signs[1], ink: pearl }),
      part([x, -1.03, 0.32], [0.67, 0.02, 0.02], brass, 'metal'),
    )
  }
}

function windowBay(at: Space, { plan, rise, level }: Storey, width: number, index: number, side: number) {
  const { style, colors: [wall, trim, steel, glass, paint] } = plan
  const shop = !level
  const full = style === 'lumen' || style === 'ribbon'
  const attic = level === plan.levels - 1
  const curved = style === 'arches' && (shop || attic)
  const sill = shop ? 0.37 : style === 'lumen' ? 0.24 : full ? 0.61 : 0.82
  const height = rise - sill - slab
  const half = height / 2
  const finish = wallFinish(style)
  const base = [
    part([0, 0, 0], [width, sill, 0.39], shop ? steel : wall, shop ? 'tile' : finish),
    part([0, sill / 2 - 0.06, 0.12], [width, 0.12, 0.43], full ? steel : trim, full ? 'metal' : 'stone'),
  ]
  if (style === 'lumen') {
    base.push(part([0, 0.01, 0.34], [width - 0.14, 0.038, 0.035], brass, 'metal'))
  } else if (!shop && style === 'arches') {
    base.push(
      part([0, -0.065, 0.21], [width - 0.57, 0.44, 0.13], trim, 'stone'),
      part([0, -0.065, 0.29], [width - 0.75, 0.27, 0.05], wall, 'brick'),
      part([0, -0.065, 0.32], [0.23, 0.23, 0.12], trim, 'stone', { q: euler(0, 0, Math.PI / 4) }),
    )
  }
  at.body('wall', [0, sill / 2, 0], [width, sill, 0.39], base, { hp: 72 })

  const head = curved ? 0.19 : shop ? 0.55 : full ? 0.1 : 0.35
  const pieces: Part[] = [
    part([0, -head / 2, -0.06], [width, height - head, 0.18], glass, 'glass'),
    part([0, half - head / 2, 0], [width, head, 0.36], shop ? paint : wall, shop ? 'paint' : finish),
    part([0, half + slab / 2, 0.1], [width, slab, 0.29], full ? trim : wall, full ? 'metal' : finish),
  ]
  const panes = style === 'works' || style === 'loft' ? 4 : 3
  for (let i = 0; i <= panes; ++i) {
    const u = (width - 0.11) * (i / panes - 0.5)
    pieces.push(part([u, -head / 2, 0.085], [i === 0 || i === panes ? 0.11 : 0.074, height - head, 0.18], steel, 'metal'))
    if (style === 'lumen' && i > 0 && i < panes) {
      pieces.push(part([u, -head / 2, 0.203], [0.04, height - head, 0.085], brass, 'metal'))
    }
  }
  const transom = half - head - (curved ? 0.85 : 0.6)
  pieces.push(part([0, transom, 0.106], [width, 0.075, 0.16], steel, 'metal'))
  if (style === 'works' || style === 'loft') {
    pieces.push(part([0, -0.48, 0.106], [width, 0.06, 0.15], steel, 'metal'))
  }
  if (curved) arch(pieces, width, transom, 0.86, trim)
  else if (!full && !shop) {
    pieces.push(
      part([0, half - head + 0.05, 0.17], [width, 0.14, 0.25], trim, 'stone'),
      part([0, half - 0.19, 0.24], [0.37, 0.39, 0.19], trim, 'stone'),
    )
  } else if (style === 'ribbon') {
    pieces.push(part([0, half + 0.03, 0.22], [width + 0.56, 0.115, 0.65], trim, 'metal'))
  }
  if (shop) shopfront(at, pieces, plan, width, half, index, side)
  at.body('window', [0, sill + half, 0], [width, height, 0.23], pieces)
}

function entry(at: Space, { plan, rise }: Storey, width: number) {
  const { colors: [, trim, steel, glass, paint] } = plan
  const height = 2.97
  const side = (width - 2.24) / 2
  for (const sign of [-1, 1]) {
    at.body('window', [sign * (width - side) / 2, height / 2, 0], [side, height, 0.27], [
      part([0, 0, 0], [side, height, 0.18], glass, 'glass'),
      part([-sign * (side - 0.12) / 2, 0, 0], [0.12, height, 0.34], steel, 'metal'),
      part([0, -0.05, 0.11], [side, 0.13, 0.09], brass, 'metal'),
      part([0, -1.32, 0.08], [side, 0.33, 0.13], steel, 'metal'),
    ])
  }
  const head = rise - height
  const parts: Part[] = [
    part([0, 0, 0], [width, head, 0.38], steel, 'paint'),
    part([0, -0.5, -0.21], [0.87, 0.35, 0.09], 0x116c51, 'paint',
      { label: 'EXIT', ink: pearl, q: euler(0, Math.PI, 0) }),
    part([0, 0.12, 0.22], [width - 0.12, 0.88, 0.14], paint, 'paint'),
    part([0, head / 2 - 0.062, 0.15], [width + 0.05, 0.124, 0.26], trim, 'stone'),
  ]
  at.body('wall', [0, height + head / 2, 0], [width, head, 0.38], parts)
  at.body('prop', [0, height + head / 2 - 0.22, 1.05], [width + 0.28, 0.97, 2.1], [
    part([0, -0.36, -0.1], [width + 0.25, 0.23, 2.02], steel, 'metal'),
    part([0, 0, 0.91], [width + 0.28, 0.93, 0.14], brass, 'metal'),
    part([0, 0, 0.99], [width + 0.16, 0.82, 0.12], paint, 'paint', { label: plan.name, ink: pearl }),
    part([0, -0.48, 0.61], [width - 0.12, 0.06, 0.12], 0xffdb96, 'glow'),
  ])
}

function balcony(at: Space, width: number, { plan, rise, level }: Storey) {
  const iron = plan.style === 'loft'
  const color = iron ? black : plan.colors[1]
  const rail = iron ? width - 1.88 : width
  const parts = [
    part([0, 0, 0], [width, 0.18, 1.18], color, iron ? 'metal' : 'stone'),
    part([0, 1.02, 0.55], [rail, 0.085, 0.07], black, 'metal'),
    part([0, 0.27, 0.55], [rail, 0.056, 0.055], black, 'metal'),
  ]
  for (let i = 0; i < 10; ++i) {
    parts.push(part([(rail - 0.1) * (i / 9 - 0.5), 0.54, 0.55], [0.054, 0.95, 0.06], black, 'metal'))
  }
  for (const sign of [-1, 1]) {
    parts.push(part([sign * (width - 0.1) / 2, 1.02, 0], [0.07, 0.08, 1.15], black, 'metal'))
  }
  at.body('prop', [0, -0.08, 0.76], [width, 0.18, 1.18], parts)
  if (!iron) return

  // The outside flight runs parallel to the balcony. A short landing at
  // either end connects them without putting a platform through the stairs.
  for (const sign of [-1, 1]) {
    at.body('prop', [sign * (width - 0.94) / 2, -0.04, 1.88], [0.94, 0.1, 1.08], [
      part([0, 0, 0], [0.94, 0.1, 1.08], black, 'metal'),
      part([0, 0.98, 0.5], [0.94, 0.08, 0.07], black, 'metal'),
      part([sign * 0.42, 0.98, 0], [0.07, 0.08, 1.08], black, 'metal'),
      part([sign * 0.42, 0.51, 0.5], [0.06, 0.94, 0.06], black, 'metal'),
    ])
  }
  if (level === plan.levels - 1) return
  const step = rise / 12
  const run = rail / 11
  const q = euler(0, 0, Math.atan2(step, run))
  for (let i = 0; i < 11; ++i) {
    const tread = [
      part([0, step / 2 - 0.036, 0], [run, 0.072, 1.08], black, 'metal'),
      part([0, step / 2 + 0.94, 0.5], [Math.hypot(run, step), 0.062, 0.062], black, 'metal', { q }),
    ]
    for (const z of [-0.5, 0.5]) {
      tread.push(part([0, 0, z], [Math.hypot(run, step), 0.16, 0.065], black, 'metal', { q }))
      if (i === 10) {
        tread.push(part([run / 2, step / 2, z], [0.09, step * 2, 0.07], black, 'metal'))
      }
    }
    if (i % 2 === 0) tread.push(part([0, step / 2 + 0.47, 0.5], [0.06, 0.94, 0.06], black, 'metal'))
    at.body('prop', [(i - 5) * run, (i + 0.5) * step + 0.01, 1.88], [run, step, 1.08], tread)
  }
}

function blade(at: Space, side: number, name: string, color: number) {
  const h = 1.13 * name.length + 0.54
  const parts: Part[] = [
    part([0, 0, 0], [1.32, h, 0.36], color, 'paint'),
  ]
  for (let i = 0; i < name.length; ++i) {
    const y = 1.13 * ((name.length - 1) * 0.5 - i)
    parts.push(part([0, y, 0.19], [1.07, 1.06, 0.05], color, 'paint', { label: name[i], ink: pearl }))
  }
  for (const sign of [-1, 1]) {
    parts.push(
      part([sign * 0.62, 0, 0.19], [0.055, h - 0.08, 0.08], brass, 'metal'),
      part([0, sign * (h / 2 - 0.12), 0.19], [1.22, 0.06, 0.08], 0xffcd6f, 'glow'),
      part([side === 1 ? -0.95 : 0.95, sign * (h / 2 - 0.64), 0], [0.74, 0.1, 0.18], black, 'metal'),
    )
  }
  const elevation = side === 1 ? 4.93 : 3.33
  at.at([0, 0, 1.22], 4 - side).body('prop', [0, elevation, 0], [1.32, h, 0.36], parts)
}

function lumenSign(at: Space, name: string) {
  const parts = [
    part([0, 0, 0], [9.5, 1.86, 0.37], 0x103538, 'metal'),
    part([0, 0, 0.21], [6.8, 1.58, 0.09], 0x103538, 'paint', { label: name, ink: 0xffe6a3 }),
  ]
  for (const sign of [-1, 1]) {
    parts.push(
      part([0, sign * 0.83, 0.22], [9.35, 0.065, 0.09], brass, 'metal'),
      part([sign * 4.13, 0, 0.24], [0.58, 0.58, 0.12], brass, 'metal', { q: euler(0, 0, Math.PI / 4) }),
      part([sign * 4.13, 0, 0.31], [0.21, 0.99, 0.07], 0xffd989, 'glow'),
    )
  }
  at.body('prop', [0, 2.48, 0.67], [9.5, 1.86, 0.37], parts)
}

export function facade(floor: Storey) {
  const { plan, walls, dx, dz, space, level } = floor
  const { left, right, back, front } = walls
  const tower = plan.style === 'lumen'
  const main = plan.x[0] < 0 ? 1 : 3
  const starts = [
    space.at([left * dx, 0, front * dz]),
    space.at([right * dx, 0, front * dz], 1),
    space.at([right * dx, 0, back * dz], 2),
    space.at([left * dx, 0, back * dz], 3),
  ]
  for (const [side, edge] of starts.entries()) {
    const span = side % 2 ? dz : dx
    const count = side % 2 ? front - back : right - left
    // Narrow quayside lots need the back door beside the flight of stairs.
    const door = Math.floor(count / 2) - (side === 0 && plan.z[2] === 2 ? 1 : 0)
    for (let i = 0; i < count; ++i) {
      const corner = tower && level === plan.levels - 1 && side === 1 && i === 0
      if (corner) continue
      const start = edge.at([i * span, 0, 0])
      pier(start, floor, i === 0, i % 2 === 1)
      if (tower && level === plan.levels - 1 && side === 0 && i === count - 1) continue
      const at = start.at([span / 2, 0, 0])
      if (!level && i === door) entry(at, floor, span - 0.56)
      else windowBay(at, floor, span - 0.56, i, side)

      if (level && plan.style === 'terrace' && i % 2 === 0) balcony(at, span - 0.38, floor)
      if (level && plan.style === 'loft' && side === main && i === count - 1) balcony(at, span - 0.24, floor)
    }
    if (level === 1 && plan.blade && side === main) {
      const offset = side === 1 || plan.style === 'arches' ? count - 1 : 1
      blade(edge.at([offset * span - 0.24, 0, 0]), side, plan.blade, plan.colors[4])
    }
    if (tower && level === 6 && side < 2) lumenSign(edge.at([count * span / 2, 0, 0]), plan.name)
  }
}
