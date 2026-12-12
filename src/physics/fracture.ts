import { add, clamp, euler, IDENTITY, qmul, rotate } from '../math'
import { part, type Body, type BodySpec, type Kind, type Part, type V3 } from '../types'

export const health: Record<Kind, number> = {
  terrain: Infinity, decor: Infinity, cell: Infinity,
  wall: 95, column: 116, slab: 108, window: 38,
  prop: 48, tree: 68, car: 150, rail: 110, train: 400, gate: 100, rubble: 34,
}

function volume([x, y, z]: V3) {
  return x * y * z
}

export function mass(spec: BodySpec) {
  const v = volume(spec.size)
  switch (spec.kind) {
    case 'car': return 1200
    case 'train': return 18000
    case 'tree': return 160
    case 'prop': return clamp(v * 90, 20, 350)
    case 'window': return clamp(v * 95, 20, 260)
    default: return clamp(v * 460, 5, 8000)
  }
}

function area({ size: [x, y, z] }: Part) {
  return x*y + y*z + z*x
}

export function surface(body: Body) {
  let main = body.parts[0]
  for (const piece of body.parts) {
    if (area(piece) > area(main)) main = piece
  }
  return main ?? part([0, 0, 0], body.size, 0x918b82, 'concrete')
}

/** Split a model part in its own frame, preserving its original placement. */
function cut(piece: Part, axis: number, fraction: number): Part[] {
  const length = piece.size[axis]
  return [fraction, 1 - fraction].map((share, i) => {
    const size: V3 = [...piece.size], offset: V3 = [0, 0, 0]
    size[axis] *= share
    offset[axis] = (length - size[axis]) * (i ? 0.5 : -0.5)
    const p = add(piece.p, piece.q ? rotate(piece.q, offset) : offset)
    return { ...piece, p, size }
  })
}

const aggregate = [0x514b47, 0x7d7770, 0x76614e, 0x585f62, 0x988b78, 0xc3bcae]
const diagonal = euler(0, 0, -Math.PI / 2)
const pane = euler(0, Math.PI / 2, 0)
const bolt = euler(Math.PI / 2, 0, 0)

/** Leave part of a sawn edge and expose a diagonal fracture in plan view. */
function brokenPlate(size: V3, random: () => number): Part[] {
  const [x, h, z] = size
  const color = aggregate[Math.floor(random() * aggregate.length)]
  const edge = x * (0.25 + 0.62 * random())
  const parts = [
    part([-edge / 2, 0, 0], [x - edge, h, z], color, 'concrete'),
    part([(x - edge) / 2, 0, 0], [h, edge, z], color, 'concrete', { shape: 'wedge', q: diagonal }),
  ]
  if (random() < 0.56) {
    const tile = random() < 0.5 ? 0xb9ae9e : 0x504b49
    parts.push(part([-edge * 0.5, h * 0.5, 0], [(x - edge) * 0.95, 0.045, z * 0.87], tile, 'tile'))
  }
  return parts
}

function brokenWindow([x, y, z]: V3, color: number, frame: boolean) {
  const parts = [part([0, 0, 0], [z, y, x], color, 'glass', { shape: 'wedge', q: pane })]
  if (frame) {
    parts.push(
      part([x / 2, 0, 0], [0.09, y, 0.14], 0x243b41, 'metal'),
      part([0, -y / 2, 0], [x, 0.09, 0.14], 0x53676d, 'metal'),
    )
  }
  return parts
}

/** A torn lock leaf keeps its steel web, bolted edge and strips of enamel.
 * Orient the cut across the broad face of each piece, including crossbars. */
function brokenGate([x, y, z]: V3, color: number, index: number) {
  const d = Math.min(x, y, z), w = Math.max(x, y, z)
  const h = x + y + z - d - w
  let face = d === x ? pane : d === y ? bolt : IDENTITY
  if ((d === x ? z : x) < w) face = qmul(face, diagonal)
  const cut = h * (0.17 + (index % 4) * 0.065)
  const rib = Math.min(0.14, h * 0.22)
  const steel = index % 2 ? 0x61787a : 0x79625a
  const enamel = color === 0x29414a ? 0x28686b : color
  const parts = [
    part([0, -cut / 2, 0], [w, h - cut, d], color, 'metal'),
    part([0, (h - cut) / 2, 0], [d, cut, w], steel, 'metal', { shape: 'wedge', q: pane }),
    part([0, rib - h / 2, 0], [w + 0.02, rib, d + 0.07], 0x39464a, 'metal'),
    part([0, (h - rib) / 2 - cut, 0], [w + 0.01, rib * 0.55, d + 0.04], steel, 'metal'),
  ]
  for (const sign of [-1, 1]) {
    parts.push(part([0, -cut / 2, sign * d / 2], [w * 0.92, h * 0.34, 0.026], enamel, 'paint'))
    if (d > 0.45) {
      // The deep box sections expose ribs where the lower seam split.
      parts.push(
        part([0, -h / 2, sign * d * 0.36], [w, 0.064, 0.085], steel, 'metal'),
        part([sign * w * 0.32, -h / 2, 0], [rib, 0.08, d * 0.91], 0xbd782b, 'paint'),
      )
    }
    for (const side of [-1, 1]) {
      parts.push(part([side * w * 0.39, rib - h / 2, sign * (d / 2 + 0.045)],
        [rib * 0.69, 0.045, rib * 0.69], 0xb8b4a1, 'metal', { shape: 'octagon', q: bolt }))
    }
  }
  for (const piece of parts) {
    piece.p = rotate(face, piece.p)
    piece.q = piece.q ? qmul(face, piece.q) : face
  }
  return parts
}

/**
 * Salvage the largest visible panels, frames and trim. Vary the split lines
 * so a brick wall, a narrow post and a glazed shopfront fail differently.
 */
export function fragments(body: Body, budget: number, random: () => number): BodySpec[] {
  if (!budget || body.kind === 'rubble') return []
  const main = surface(body)
  const count = Math.min(budget, clamp(Math.ceil(2.4 * Math.sqrt(area(main))), 3, 15))
  const pieces = body.parts.slice().sort((a, b) => area(b) - area(a))
    .filter(piece => area(piece) > 0.12 && piece.mat !== 'glow' && piece.mat !== 'leaves')
    .slice(0, Math.max(1, Math.floor(count * 0.52)))
  if (!pieces.length) {
    if (main.mat === 'leaves') return []
    pieces.push(main)
  }
  while (pieces.length < count) {
    let largest = 0, index = 0, axis = 0
    for (let i = 0; i < pieces.length; i++) {
      const piece = pieces[i]
      for (let j = 0; j < 3; j++) {
        const score = piece.size[j] * Math.sqrt(area(piece))
        if (score > largest) {
          largest = score
          index = i
          axis = j
        }
      }
    }
    if (pieces[index].size[axis] < 0.38) break
    pieces.splice(index, 1, ...cut(pieces[index], axis, 0.32 + random() * 0.36))
  }

  return pieces.map((piece, index) => {
    const mat = piece.mat === 'glow' ? 'metal' : piece.mat
    const glass = mat === 'glass'
    const stone = mat === 'stone' || mat === 'concrete' || mat === 'brick'
    const scale = glass ? 0.5 + random() * 0.22 : 0.88 + 0.08 * random()
    const plate = body.kind === 'slab' && mat === 'concrete'
    const maxSide = glass ? 1.35 : plate ? 2.5 + random() : 2.45
    const size = piece.size.map(side => clamp(side * scale, 0.07, maxSide)) as V3
    if (plate) {
      size[random() < 0.5 ? 0 : 2] *= 0.46 + 0.54 * random()
      size[1] *= 1 + random() * 0.42
    }
    if (body.kind === 'column') size[1] *= 0.44 + random() * 0.56
    const shape = piece.shape === 'coachwork' || (stone && random() < 0.42) ? 'wedge' : piece.shape
    let parts: Part[]
    if (plate) parts = brokenPlate(size, random)
    else if (glass) parts = brokenWindow(size, piece.color, count === 1 || random() < 0.4)
    else if (body.kind === 'gate' && (mat === 'metal' || mat === 'paint')) {
      parts = brokenGate(size, piece.color, body.id + index)
    }
    else parts = [part([0, 0, 0], size, piece.color, mat, { shape })]
    // Exposed reinforcing bars on broken concrete. Keep one box collider.
    if (mat === 'concrete' && volume(size) > 0.12 && random() < 0.48) {
      const axis = plate ? 2 : size.indexOf(Math.max(...size))
      const rod: V3 = [0.038, 0.038, 0.038], tip: V3 = [0, 0, 0]
      rod[axis] = 0.35 + random() * 0.4
      tip[axis] = size[axis] * 0.44
      parts.push(part(tip, rod, 0x503b32, 'metal'))
    }
    return {
      kind: 'rubble', parts, size, p: add(body.p, rotate(body.q, piece.p)),
      q: piece.q ? qmul(body.q, piece.q) : body.q,
      mass: clamp(volume(size) * (stone ? 470 : 160), 2, 620),
      hp: glass ? 12 : stone ? 50 : 34,
    }
  })
}
