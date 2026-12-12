import { euler } from '../math'
import { part, type Part } from '../types'
import { black, brass, pearl, turnParts, type Space, type Storey } from './site'

/** The capsule itself belongs to Transit. Keep the centre and the street
 * side of the cradle clear, including the view from below. */
export function cabinet({ walls, dx, dz, space }: Storey) {
  const pieces = [
    part([0, 0, -0.75], [1.8, 2.58, 0.22], 0x143535, 'metal'),
    part([0, 0, -0.6], [1.57, 2.24, 0.11], 0x805429, 'metal'),
    part([0, 0, -0.51], [1.43, 2.05, 0.12], black, 'metal'),
  ]
  for (const sign of [-1, 1]) {
    pieces.push(
      part([sign * 0.88, 0, -0.23], [0.23, 2.32, 1.21], brass, 'metal'),
      part([sign * 0.84, 0, 0.39], [0.12, 1.98, 0.09], 0xffc448, 'glow'),
      part([sign * 0.72, 0, -0.37], [0.08, 1.96, 0.09], 0xffaa23, 'glow'),
      part([0, sign * 1.18, 0], [2.12, 0.28, 1.85], black, 'metal'),
      part([0, sign * 1.19, 0.95], [1.9, 0.09, 0.07], 0xffb637, 'glow'),
      part([0, sign * 0.98, 0], [1.35, 0.16, 1.35], brass, 'metal', { shape: 'octagon' }),
      part([0, sign * 0.88, 0], [1, 0.05, 1], 0xffd340, 'glow', { shape: 'octagon' }),
      part([sign * 1.01, 0, -0.03], [0.12, 1.62, 1.24], 0x2d4143, 'metal'),
      part([sign * 0.99, 0, 0.62], [0.16, 1.48, 0.11], 0xd97c1f, 'paint'),
      part([sign * 0.92, 0.58, 0.54], [0.27, 0.15, 0.28], black, 'metal'),
      part([sign * 0.92, -0.58, 0.54], [0.27, 0.15, 0.28], black, 'metal'),
    )
    for (let i = 0; i < 6; ++i) {
      pieces.push(part([sign * 1.08, i * 0.17 - 0.42, 0.01], [0.075, 0.055, 0.83], 0x718d89, 'metal'))
    }
  }
  space.body('prop', [walls.right * dx - 1.05, 1.32, walls.front * dz - 0.93],
    [2.12, 2.64, 1.85], pieces, { tag: 'tower-core', hp: 54 })
}

function parapet(edge: Space, count: number, span: number, { plan }: Storey) {
  const [wall, trim, steel] = plan.colors
  const deco = plan.style === 'arches' || plan.style === 'loft'
  const stone = deco || plan.style === 'terrace'
  const top = stone ? trim : steel
  for (let i = 0; i < count; ++i) {
    const pieces: Part[] = [
      part([0, 0, 0], [span, 0.62, 0.38], wall, stone ? 'brick' : 'metal'),
      part([0, 0.3, 0.035], [span, 0.16, 0.58], top, 'stone'),
      part([0, -0.38, 0.26], [span, 0.18, 0.62], top, 'stone'),
      part([0, -0.21, 0.23], [span, 0.12, 0.38], deco ? steel : trim, 'metal'),
    ]
    if (deco) {
      for (let j = 0; j < 8; ++j) {
        pieces.push(part([(j - 3.5) * span / 8, 0.02, 0.23], [0.22, 0.33, 0.21], trim, 'stone'))
      }
      if (plan.style === 'arches') {
        pieces.push(
          part([0, 0.49, 0], [1.32, 0.24, 0.49], trim, 'stone'),
          part([0, 0.69, 0], [0.85, 0.21, 0.48], trim, 'stone'),
          part([0, 0.65, 0.28], [0.26, 0.26, 0.11], steel, 'metal', { q: euler(0, 0, Math.PI / 4) }),
        )
      }
    } else if (plan.style === 'lumen') {
      pieces.push(part([0, 0.09, 0.24], [span, 0.061, 0.12], brass, 'metal'))
      if (i !== 0 || count > 3) {
        pieces.push(
          part([-span / 2, 0.38, 0.09], [0.6, 1.01, 0.56], trim, 'stone'),
          part([-span / 2, 0.88, 0.09], [0.36, 0.34, 0.38], steel, 'metal'),
          part([-span / 2, 0.54, 0.4], [0.12, 0.93, 0.08], brass, 'metal'),
        )
      }
    }
    edge.body('wall', [(i + 0.5) * span, 0.31, 0], [span, 0.62, 0.38], pieces)
  }
}

function beacon(at: Space) {
  const teal = 0x23665e
  const parts: Part[] = [
    part([0, -1.42, 0], [5.82, 1.83, 3.62], 0xddd2bb, 'stone'),
    part([0, -0.57, 0], [6.15, 0.24, 3.79], brass, 'metal'),
    part([0, 0.29, 0], [4.03, 1.65, 3.47], teal, 'metal'),
    part([0, 1.25, 0], [2.68, 0.59, 2.68], 0x243b3d, 'metal'),
    part([0, 1.89, 0], [1.84, 0.92, 1.84], 0xffdd9b, 'glow', { shape: 'octagon' }),
    part([0, 2.38, 0], [2.31, 0.15, 2.31], brass, 'metal', { shape: 'octagon' }),
    part([0, 3.29, 0], [2.19, 1.72, 2.19], teal, 'metal', { shape: 'cone' }),
    part([0, 6.37, 0], [0.14, 5.24, 0.14], brass, 'metal', { shape: 'octagon' }),
    part([0, 9.02, 0], [0.22, 0.3, 0.22], 0xff3620, 'glow', { shape: 'octagon' }),
  ]
  for (let i = -4; i <= 4; ++i) {
    const h = 4.13 - Math.abs(i) * 0.54
    for (const sign of [-1, 1]) {
      parts.push(
        part([i * 0.64, h / 2 - 2.3, sign * 1.82], [0.32, h, 0.42], teal, 'metal'),
        part([i * 0.64, h / 2 - 2.3, sign * 2.06], [0.075, h, 0.085], brass, 'metal'),
      )
    }
  }
  at.body('prop', [0, 2.34, 0], [5.82, 4.68, 3.71], parts)
}

function clock(at: Space, wall: number, trim: number) {
  const teal = 0x396861
  const parts = [
    part([0, -0.94, 0], [3.95, 4.5, 3.95], wall, 'brick'),
    part([0, -2.95, 0], [4.23, 0.62, 4.23], trim, 'stone'),
    part([0, 1.14, 0], [4.47, 0.43, 4.47], trim, 'stone'),
    part([0, 1.46, 0], [4.67, 0.22, 4.67], black, 'metal'),
    part([0, 2.66, 0], [5.01, 2.47, 5.01], teal, 'metal', { shape: 'cone' }),
    part([0, 3.96, 0], [0.26, 1.55, 0.26], brass, 'metal', { shape: 'octagon' }),
    part([0, 4.66, 0], [0.39, 0.39, 0.39], brass, 'metal', { shape: 'sphere' }),
  ]
  for (const x of [-1.86, 1.86]) {
    for (const z of [-1.86, 1.86]) {
      parts.push(part([x, -0.96, z], [0.38, 4.41, 0.38], trim, 'stone'))
    }
  }
  for (let side = 0; side < 4; ++side) {
    const dial: Part[] = [
      part([0, 0, 0], [3.16, 0.24, 3.16], brass, 'metal', { shape: 'cylinder', q: euler(Math.PI / 2, 0, 0) }),
      part([0, 0, 0.1], [2.95, 0.17, 2.95], black, 'metal', { shape: 'cylinder', q: euler(Math.PI / 2, 0, 0) }),
      part([0, 0, 0.2], [2.77, 0.1, 2.77], pearl, 'paint', { shape: 'cylinder', q: euler(Math.PI / 2, 0, 0) }),
      part([-0.37, 0.19, 0.32], [0.98, 0.14, 0.09], black, 'metal', { q: euler(0, 0, -0.49) }),
      part([0.38, 0.38, 0.33], [1.22, 0.1, 0.1], black, 'metal', { q: euler(0, 0, 0.79) }),
    ]
    for (let i = 0; i < 12; ++i) {
      const t = i * Math.PI / 6
      dial.push(part([Math.sin(t) * 1.19, Math.cos(t) * 1.19, 0.27], [0.084, 0.24, 0.05], black, 'metal',
        { q: euler(0, 0, -t) }))
    }
    for (const piece of dial) {
      piece.p[1] -= 0.48
      piece.p[2] += 1.99
    }
    turnParts(dial, side)
    parts.push(...dial)
  }
  at.body('prop', [0, 3.2, 0], [3.95, 6.4, 3.95], parts)
}

function waterTank(at: Space) {
  const parts = [
    part([0, 0.43, 0], [3, 2.6, 3], 0xa96434, 'wood', { shape: 'cylinder' }),
    part([0, 2.2, 0], [3.42, 1, 3.42], 0x514b42, 'metal', { shape: 'cone' }),
    part([0, -0.98, 0], [3.17, 0.23, 3.17], black, 'metal', { shape: 'cylinder' }),
    part([1.68, -1, 0], [0.18, 3.44, 0.18], 0x58402f, 'metal', { shape: 'octagon' }),
  ]
  for (let i = 0; i < 4; ++i) {
    parts.push(part([0, -0.72 + 0.75 * i, 0], [3.09, 0.087, 3.09], black, 'metal', { shape: 'cylinder' }))
  }
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      parts.push(
        part([x, -1.85, z], [0.15, 1.72, 0.15], black, 'metal'),
        part([0, -1.85, z], [2.43, 0.09, 0.09], black, 'metal', { q: euler(0, 0, x * 0.6) }),
      )
    }
  }
  at.body('prop', [0, 2.7, 0], [3.01, 5.4, 3.01], parts)
}

function mast(at: Space) {
  const parts: Part[] = [
    part([0, -3.58, 0], [1.6, 0.85, 1.6], 0xa49684, 'concrete'),
    part([0, 0, 0], [0.17, 8, 0.17], black, 'metal'),
    part([0, 4.11, 0], [0.21, 0.26, 0.21], 0xff432a, 'glow'),
  ]
  for (let i = 0; i < 5; ++i) {
    const color = i % 2 ? pearl : 0xb9402f
    for (const side of [-1, 1]) {
      parts.push(
        part([side * 0.39, i * 1.15 - 2.66, 0], [0.085, 1.15, 0.085], color, 'metal'),
        part([0, i * 1.15 - 2.66, 0], [1.34, 0.065, 0.07], color, 'metal', { q: euler(0, 0, side * 0.97) }),
      )
    }
  }
  at.body('prop', [0, 4, 0], [1, 8, 1], parts)
}

function stack(at: Space, h: number) {
  const parts = [
    part([0, 0, 0], [1.68, h, 1.68], 0xad5139, 'brick', { shape: 'cylinder' }),
    part([0, h / 2 - 0.07, 0], [1.94, 0.18, 1.94], black, 'metal', { shape: 'cylinder' }),
  ]
  for (const offset of [1, 3, 5]) {
    parts.push(part([0, h / 2 - offset, 0], [1.72, 1, 1.72], 0xe7d8ba, 'paint', { shape: 'cylinder' }))
  }
  at.body('prop', [0, h / 2, 0], [1.7, h, 1.7], parts)
}

function condenser(at: Space) {
  const parts = [
    part([0, 0, 0], [2.65, 1.45, 1.57], 0xb7b6ac, 'metal'),
    part([0, 0, 0.79], [2.33, 1, 0.049], black, 'metal'),
    part([0, -0.59, 0], [2.93, 0.27, 1.81], 0x666760, 'metal'),
  ]
  for (let i = 0; i < 5; ++i) {
    parts.push(part([0, 0.19 * i - 0.4, 0.82], [2.34, 0.046, 0.07], 0x989d9a, 'metal'))
  }
  for (const x of [-0.65, 0.65]) {
    parts.push(
      part([x, 0.75, 0], [1.06, 0.09, 1.06], black, 'metal', { shape: 'cylinder' }),
      part([x, 0.8, 0], [0.88, 0.07, 0.88], 0x797875, 'metal', { shape: 'octagon' }),
      part([x, 0.85, 0], [0.29, 0.05, 0.29], black, 'metal', { shape: 'octagon' }),
    )
  }
  at.body('prop', [0, 0.73, 0], [2.65, 1.55, 1.57], parts)
}

function skylight(at: Space, width: number) {
  const parts: Part[] = [
    part([0, -0.5, 0], [width, 0.31, 2.78], 0x726f68, 'concrete'),
    part([0, -0.04, 0], [width - 0.09, 0.86, 2.59], 0x536369, 'metal', { shape: 'wedge' }),
    part([0, 0.08, 0], [width - 0.16, 0.13, 2.72], 0x365764, 'glass', { q: euler(-0.32, 0, 0) }),
    part([0, 0.56, 1.26], [width, 0.16, 0.18], black, 'metal'),
    part([0, 0.03, 1.33], [width - 0.3, 0.72, 0.07], 0x628084, 'glass'),
  ]
  const sections = Math.ceil(width / 1.16)
  for (let i = 0; i <= sections; ++i) {
    const x = (width - 0.13) * (i / sections - 0.5)
    parts.push(
      part([x, 0.14, 0], [0.085, 0.13, 2.8], 0x25383d, 'metal', { q: euler(-0.32, 0, 0) }),
      part([x, 0.1, 1.365], [0.087, 0.83, 0.09], black, 'metal'),
    )
  }
  at.body('prop', [0, 0.66, 0], [width, 1.32, 2.78], parts)
}

function garden(at: Space, width: number, color: number) {
  const planter: Part[] = [
    part([0, -0.43, 0], [width, 0.95, 1.22], color, 'stone'),
    part([0, 0.03, 0], [width + 0.16, 0.16, 1.39], 0xe9dabc, 'stone'),
    part([0, 0.12, 0], [width - 0.14, 0.1, 1.1], 0x554435, 'plain'),
  ]
  for (let i = 0; i < 7; ++i) {
    const x = (width - 0.88) * (i / 6 - 0.5)
    const height = i % 3 === 0 ? 1.41 : 0.61
    planter.push(part([x, height / 2 + 0.11, 0], [width / 5.3, height, 1.17],
      i % 2 ? 0x53752e : 0x49692f, 'leaves', { shape: 'octagon', q: euler(0, i * 0.73, 0) }))
  }
  at.body('prop', [0, 0.9, 0], [width, 1.8, 1.25], planter)
}

function plantRoom(at: Space, width: number, color: number) {
  const parts = [
    part([0, 0, 0], [width, 2.46, 3.06], color, 'concrete'),
    part([0, 1.19, 0], [width + 0.36, 0.2, 3.37], 0x606666, 'metal'),
    part([0, 0, 1.54], [width - 0.62, 1.79, 0.1], black, 'metal'),
    part([0, 0.92, 1.61], [width - 0.55, 0.08, 0.16], 0xffc481, 'glow'),
  ]
  for (let i = 0; i < 8; ++i) {
    parts.push(part([0, i * 0.2 - 0.78, 1.61], [width - 0.67, 0.075, 0.16], 0x7e8183, 'metal'))
  }
  for (const sign of [-1, 1]) {
    const x = sign * (width / 2 - 0.44)
    parts.push(
      part([x, 1.67, -0.6], [0.47, 1.21, 0.47], black, 'metal', { shape: 'octagon' }),
      part([x, 2.23, -0.6], [0.68, 0.19, 0.68], 0xb9ac98, 'metal', { shape: 'octagon' }),
    )
  }
  at.body('prop', [0, 1.23, 0], [width, 2.46, 3.06], parts)
}

export function roofscape(floor: Storey) {
  const { space, deck, walls, dx, dz, level, plan } = floor
  const { left, right, back, front } = deck
  const top = level === plan.levels
  if (top || front > walls.front) parapet(space.at([left * dx, 0, front * dz]), right - left, dx, floor)
  if (top || right > walls.right) parapet(space.at([right * dx, 0, front * dz], 1), front - back, dz, floor)
  if (top || back < walls.back) parapet(space.at([right * dx, 0, back * dz], 2), right - left, dx, floor)
  if (top || left < walls.left) parapet(space.at([left * dx, 0, back * dz], 3), front - back, dz, floor)
  if (!top) {
    if (plan.style === 'terrace' && front > walls.front) {
      for (let x = left; x < right; x += 2) {
        garden(space.at([(x + 0.5) * dx, 0, front * dz - 1.2]), dx - 0.51, plan.colors[0])
      }
    }
    return
  }

  const nw = space.at([(left + 0.56) * dx, 0, (back + 0.58) * dz])
  const ne = space.at([(right - 0.56) * dx, 0, (back + 0.58) * dz])
  if (plan.roof === 'beacon') {
    beacon(space.at([(left + right) * dx / 2, 0, (front - 0.55) * dz]))
    return
  }
  if (plan.roof === 'clock') {
    clock(space.at([(left + 0.68) * dx, 0, (front - 0.68) * dz]), plan.colors[0], plan.colors[1])
  }
  if (plan.roof === 'tanks') waterTank(ne)
  else if (plan.roof === 'radio') mast(ne)
  else if (plan.roof === 'stacks') {
    stack(ne, 11)
    stack(ne.at([-dx, 0, 0]), 8.5)
  } else condenser(ne)
  condenser(nw)

  // Keep the entire row across the stair landing available on narrow roofs.
  const middle = space.at([(left + right) * dx / 2, 0, (back + 0.58) * dz])
  const span = (right - left - 2) * dx - 0.62
  if (plan.style === 'loft' || plan.style === 'works') skylight(middle, span)
  else plantRoom(middle, span, plan.colors[0])
  if (front - 1 > floor.stairZ) {
    const terrace = space.at([(left + right) * dx / 2, 0, (front - 0.57) * dz])
    if (plan.style === 'terrace') garden(terrace, span, plan.colors[0])
    else if (plan.style !== 'ribbon') skylight(terrace, span)
  }
}
