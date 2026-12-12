import { euler, rng } from '../math'
import { part, type Part } from '../types'
import { black, brass, pearl, slab, turnParts, type Space, type Storey } from './site'

const stairWidth = 2.2

export function floorPlates(floor: Storey) {
  const { plan, space, dx, dz, level, deck, walls, stairX, stairZ } = floor
  for (let x = deck.left; x < deck.right; ++x) {
    for (let z = deck.back; z < deck.front; ++z) {
      const roof = level === plan.levels || x < walls.left || x >= walls.right || z < walls.back || z >= walls.front
      const hole = level > 0 && x === stairX && z === stairZ
      const depth = hole ? (dz - stairWidth) / 2 : dz
      const finish = roof ? 0x716e67 : plan.style === 'works' ? 0x938e82 : level ? 0xb9ae9e : 0xe7d8bd
      const sides = hole ? [depth / 2, dz - depth / 2] : [dz / 2]
      for (const offset of sides) {
        const parts = [
          part([0, -0.02, 0], [dx, slab - 0.04, depth], 0xc3bcae, 'concrete'),
          part([0, slab / 2 - 0.02, 0], [dx, 0.04, depth], finish, roof ? 'roof' : 'tile'),
        ]
        if (level === 1 && !hole && (x + z) % 2 === 0 && plan.style !== 'works') {
          parts.push(
            part([0, -0.5, 0], [0.048, 0.79, 0.048], black, 'metal'),
            part([0, -0.93, 0], [0.65, 0.26, 0.65], plan.colors[2], 'metal', { shape: 'octagon' }),
            part([0, -1.05, 0], [0.68, 0.06, 0.68], brass, 'metal', { shape: 'octagon' }),
            part([0, -1.15, 0], [0.46, 0.16, 0.46], 0xffdc95, 'glow', { shape: 'octagon' }),
          )
        } else if (level && !hole && (x + z) % 2 === 0) {
          parts.push(
            part([0, -0.175, 0], [1.62, 0.07, 0.36], 0x67696a, 'metal'),
            part([0, -0.22, 0], [1.51, 0.032, 0.28], 0xffecd5, 'glow'),
          )
        }
        space.body('slab', [(x + 0.5) * dx, -slab / 2, z * dz + offset], [dx, slab, depth], parts)
      }
    }
  }
  if (level === plan.levels) {
    for (const side of [-1, 1]) {
      const rail = [
        part([0, 0.46, 0], [dx, 0.08, 0.085], 0xe9a33f, 'paint'),
        part([0, 0, 0], [dx, 0.05, 0.06], black, 'metal'),
      ]
      for (let i = -2; i <= 2; ++i) {
        rail.push(part([i * (dx - 0.1) / 4, -0.02, 0], [0.065, 0.96, 0.065], black, 'metal'))
      }
      const z = (stairZ + 0.5) * dz + side * (stairWidth / 2 + 0.06)
      space.body('prop', [(stairX + 0.5) * dx, 0.5, z], [dx, 1, 0.085], rail)
    }
  }
}

function stairs({ space, stairX, stairZ, dx, dz, rise, level, plan }: Storey) {
  const flight = space.at([stairX * dx, 0, (stairZ + 0.5) * dz])
  const count = Math.ceil(rise / 0.31)
  const run = dx / (count - 1)
  const step = rise / count
  const incline = Math.atan2(step, run)
  for (let i = 0; i < count - 1; ++i) {
    const parts = [
      part([0, -0.035, 0], [run, step - 0.07, stairWidth], 0x7d817d, 'concrete'),
      part([0, step / 2 - 0.035, 0], [run, 0.07, stairWidth], 0xd5c8ae, 'stone'),
      part([0, -step * 0.74, 0], [Math.hypot(run, step), 0.18, stairWidth - 0.06], 0x9a9689, 'concrete',
        { q: euler(0, 0, incline) }),
      part([0, 0.75 + step / 2, -1.02], [Math.hypot(run, step), 0.07, 0.08], brass, 'metal',
        { q: euler(0, 0, incline) }),
    ]
    if (i % 3 === 0 || i === count - 2) {
      parts.push(part([0, step / 2 + 0.375, -1.02], [0.045, 0.75, 0.045], black, 'metal'))
    }
    flight.body('prop', [(i + 0.5) * run, (i + 0.5) * step, 0],
      [run, step, stairWidth], parts, { hp: 72 })
  }

  const number = String(level + 1).padStart(2, '0')
  const sign = [
    part([0, 0.08, 0.15], [2.67, 0.78, 0.07], black, 'metal'),
    part([-0.91, 0.08, 0.19], [0.67, 0.68, 0.05], plan.colors[4], 'paint', { label: number, ink: pearl }),
    part([0.15, 0.08, 0.19], [1.29, 0.37, 0.04], black, 'paint', { label: 'STAIRS', ink: pearl }),
    part([0.99, -0.015, 0.21], [0.31, 0.063, 0.04], brass, 'metal', { q: euler(0, 0, Math.PI / 4) }),
    part([0.99, 0.175, 0.21], [0.31, 0.063, 0.04], brass, 'metal', { q: euler(0, 0, -Math.PI / 4) }),
    part([0, 0.51, 0.17], [2.41, 0.047, 0.064], 0xffdfae, 'glow'),
  ]
  turnParts(sign, 2)
  const height = rise - slab
  flight.body('wall', [dx / 2, height / 2, -1.2], [dx, height, 0.18], [
    part([0, 0, 0], [dx, height, 0.18], 0xd1c8b3, 'concrete'),
    part([0, 0, -0.115], [dx, 0.3, 0.05], plan.colors[4], 'paint'),
    part([-dx / 2 + 0.6, 0, 0.102], [0.86, 0.86, 0.046], plan.colors[4], 'paint',
      { label: number, ink: pearl }),
    ...sign,
  ])
}

function desk(room: Space, accent: number) {
  room.body('prop', [0, 0.58, 0], [2.4, 1.16, 0.92], [
    part([0, 0.19, 0], [2.4, 0.1, 0.92], 0x975a37, 'wood'),
    part([-0.81, -0.22, 0], [0.58, 0.72, 0.83], 0x555c5a, 'metal'),
    part([1.01, -0.22, 0], [0.14, 0.72, 0.83], black, 'metal'),
    part([0, -0.08, 0.32], [2.1, 0.49, 0.08], accent, 'paint'),
    part([0, 0.34, 0], [0.08, 0.2, 0.1], black, 'metal'),
    part([0, 0.54, 0], [0.71, 0.41, 0.056], black, 'rubber'),
    part([0, 0.54, -0.031], [0.67, 0.37, 0.01], 0x162c3a, 'glass'),
    part([0, 0.251, -0.27], [0.55, 0.031, 0.16], 0x313840, 'rubber'),
    part([0.42, 0.254, -0.28], [0.08, 0.035, 0.12], black, 'rubber', { shape: 'octagon' }),
    part([-0.84, 0.31, 0], [0.42, 0.14, 0.33], 0xdec7a4, 'plain'),
  ])
  room.body('prop', [0, 0.47, -0.91], [0.6, 0.94, 0.61], [
    part([0, 0, 0], [0.56, 0.14, 0.56], accent, 'fabric'),
    part([0, 0.25, -0.26], [0.56, 0.48, 0.1], accent, 'fabric'),
    part([0, -0.24, 0], [0.09, 0.4, 0.09], black, 'metal'),
    part([0, -0.44, 0], [0.56, 0.06, 0.56], black, 'metal', { shape: 'octagon' }),
  ])
}

function counter(room: Space, accent: number, name: string) {
  room.body('prop', [0, 0.53, 0], [2.95, 1.06, 0.97], [
    part([0, -0.03, 0], [2.8, 1, 0.82], accent, 'paint'),
    part([0, 0.47, 0], [2.95, 0.12, 0.97], 0xd8c6aa, 'stone'),
    part([0, -0.39, 0.43], [2.85, 0.12, 0.04], black, 'metal'),
    part([0, 0.28, 0.43], [2.85, 0.035, 0.04], brass, 'metal'),
    part([0, -0.02, 0.42], [1.65, 0.4, 0.03], accent, 'paint', { label: name, ink: pearl }),
    part([-0.8, 0.65, 0.1], [0.61, 0.24, 0.47], black, 'metal'),
    part([-0.8, 0.85, 0.04], [0.42, 0.17, 0.08], 0x4d635e, 'paint'),
    part([0.77, 0.59, 0], [0.34, 0.12, 0.47], 0xe7dcbf, 'plain'),
    part([0.78, 0.658, 0], [0.32, 0.016, 0.43], accent, 'paint', { q: euler(0, 0.21, 0) }),
  ])
}

function storage(room: Space, height: number) {
  const parts: Part[] = []
  for (const x of [-1.22, 1.22]) {
    parts.push(part([x, 0, 0], [0.1, height, 0.66], 0x595049, 'metal'))
  }
  for (let row = 0; row < 3; ++row) {
    const y = -height / 2 + row * height / 3 + 0.09
    parts.push(part([0, y, 0], [2.4, 0.085, 0.66], black, 'metal'))
    for (let i = 0; i <= 2; ++i) {
      const h = 0.34 + 0.07 * ((i + row) % 3)
      parts.push(part([(i - 1) * 0.74, y + h / 2 + 0.04, 0],
        [0.66, h, 0.56], [0x966742, 0x986551, 0xb48050][i], 'wood'))
    }
  }
  room.body('prop', [0, height / 2, 0], [2.54, height, 0.66], parts)
}

function lounge(room: Space, accent: number) {
  room.body('prop', [0, 0.44, 0], [2.4, 0.88, 0.93], [
    part([0, -0.18, 0], [2.4, 0.45, 0.9], accent, 'fabric'),
    part([0, 0.14, -0.34], [2.4, 0.6, 0.25], accent, 'fabric'),
    part([-1.1, 0.08, 0], [0.2, 0.36, 0.93], accent, 'fabric'),
    part([1.1, 0.08, 0], [0.2, 0.36, 0.93], accent, 'fabric'),
    part([0, -0.41, 0], [2.27, 0.06, 0.77], black, 'metal'),
  ])
  room.body('prop', [0, 0.19, 1.3], [1.5, 0.38, 0.68], [
    part([0, 0.15, 0], [1.5, 0.08, 0.68], 0xad7245, 'wood'),
    part([0, -0.04, 0], [1.13, 0.3, 0.46], black, 'metal'),
    part([-0.32, 0.212, 0], [0.44, 0.043, 0.32], accent, 'paint', { q: euler(0, 0.14, 0) }),
  ])
}

function plant(room: Space) {
  const parts: Part[] = [
    part([0, -0.48, 0], [0.59, 0.67, 0.59], 0xc98b58, 'tile', { shape: 'octagon' }),
    part([0, -0.16, 0], [0.67, 0.1, 0.67], 0xe6b382, 'tile', { shape: 'octagon' }),
    part([0, -0.1, 0], [0.57, 0.055, 0.57], 0x544235, 'plain', { shape: 'octagon' }),
  ]
  for (let i = 0; i < 7; ++i) {
    const a = i * 2.4
    parts.push(part([Math.sin(a) * 0.18, 0.3, Math.cos(a) * 0.18],
      [0.23, i % 2 ? 1.12 : 0.93, 0.11], i % 2 ? 0x608039 : 0x3e613b, 'leaves',
      { shape: 'octagon', q: euler(0.27 + i * 0.084, a, 0) }))
  }
  room.body('prop', [0, 0.81, 0], [0.68, 1.62, 0.68], parts)
}

export function interior(floor: Storey) {
  const { plan, space, walls, stairX, stairZ, level, rise, dx, dz } = floor
  const { left, right, back, front } = walls
  const random = rng(33 * plan.x[0] + 147 * plan.z[0] + level)
  stairs(floor)
  const h = rise - slab
  for (let x = left + 1; x < right; ++x) {
    for (let z = back + 1; z < front; ++z) {
      const column = [
        part([0, 0, 0], [0.46, h, 0.46], plan.colors[1], 'concrete'),
        part([0, h / 2 - 0.11, 0], [0.81, 0.22, 0.81], plan.colors[0], 'stone'),
      ]
      if (!level) {
        column.push(
          part([0, -h / 2 + 0.41, 0], [0.57, 0.82, 0.57], plan.colors[2], 'tile'),
          part([0, -h / 2 + 0.83, 0], [0.59, 0.064, 0.59], brass, 'metal'),
          part([0, h / 2 - 0.3, 0], [0.59, 0.16, 0.59], plan.colors[2], 'tile'),
        )
      }
      space.body('column', [x * dx, h / 2, z * dz], [0.46, h, 0.46], column)
    }
  }

  // Leave both landings and the central path between doors clear.
  for (let x = left; x < right; ++x) {
    for (let z = back; z < front; ++z) {
      if (x === stairX || z === stairZ) continue
      // On even grids the opposite doorways differ by one bay.
      if (!level && ((right > 3 && x === right - 1 - stairX) ||
        (z === front - 1 - stairZ && (front > 2 || x === right - 1)))) continue
      if (plan.style === 'lumen' && level === plan.levels - 1 && x === right - 1 && z === front - 1) continue
      const room = space.at([(x + 0.5) * dx, 0, (z + 0.5) * dz],
        !level && z > back && z < front - 1 ? (x < stairX ? 1 : 3) : z < stairZ ? 0 : 2)
      if (random() < 0.35) {
        if (!level || random() < 0.3) plant(room.at([dx * 0.28, 0, -dz * 0.23]))
        continue
      }
      if (plan.style === 'works' || (plan.style === 'loft' && random() < 0.5)) storage(room, 2.01)
      else if (level && random() > 0.37) desk(room, plan.colors[4])
      else if (!level && random() > 0.5) counter(room, plan.colors[4], plan.name)
      else lounge(room, plan.colors[4])
    }
  }
}
