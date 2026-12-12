import { add, clamp, dist, euler, lerp, mix3 } from './math'
import { TidalGate } from './transit/gate'
import { Rail } from './transit/rail'
import { floodHeight } from './transit/water'
import { part, type Body, type Cell, type Frame, type V3, type World } from './types'

const names = { tower: 'Tower cell', train: 'Train cell', gate: 'Gate cell' }
const enamel = { tower: 0x218187, train: 0xf04e28, gate: 0x3f89b1 }
const amber = 0xffb625

/** Hide the train's socket and its marker while it is in a covered approach. */
export function cellVisible(cell: Cell) {
  return !cell.collected && (cell.free || Math.abs(cell.p[0]) <= 75)
}

interface Recovery extends Cell {
  origin: V3
  goal: V3
  flight: number
  age: number
  nextCheck: number
  trail: V3[]
}

function socket(kind: Cell['kind'], p: V3): Recovery {
  return { kind, p, collected: false, free: false, origin: p, goal: p, flight: 0, age: 0, nextCheck: 0, trail: [] }
}

function clear(world: World, x: number, z: number) {
  return !world.physics.query([x, 1.65, z], [2, 2.76, 2]).some(b => b.kind !== 'rubble' || b.mass >= 180)
}

/** Recheck the landing site as falling structures and drifting cars can cover it later. */
function landing(world: World, cell: Recovery, touchdown = false): V3 {
  const [x, , z] = cell.goal
  const towardPlayer = Math.atan2(world.player.p[2] - z, world.player.p[0] - x)
  // An overturned car can block the whole street even if the socket itself
  // is clear. On touchdown, look for a spot on the near side of the wreck.
  if (touchdown && cell.kind === 'train') {
    const dx = Math.cos(towardPlayer), dz = Math.sin(towardPlayer)
    const distance = Math.hypot(world.player.p[0] - x, world.player.p[2] - z)
    const span = Math.min(10, distance - 4)
    const hit = span > 0 && world.physics.ray([x, 1.35, z], [dx, 0, dz], span,
      body => body.kind === 'train' || body.kind === 'rail')
    if (hit) {
      for (let r = hit.distance + 1.2; r <= span; r += .8) {
        const px = x + dx * r, pz = z + dz * r
        if (Math.abs(px) <= 66 && clear(world, px, pz)) return [px, 1.27, pz]
      }
    }
  }
  if (clear(world, x, z)) return cell.goal
  for (let radius = 2; radius <= 14; radius += 2) {
    for (let i = 0; i < 12; i++) {
      const angle = towardPlayer + i * Math.PI / 6
      const px = x + radius * Math.cos(angle), pz = z + radius * Math.sin(angle)
      if (Math.abs(px) > 66 || Math.abs(pz) > 67) continue
      if (clear(world, px, pz)) return [px, 1.27, pz]
    }
  }
  return cell.goal
}

function unlock(world: World, cell: Recovery) {
  cell.free = true
  cell.origin = [...cell.p]
  if (cell.kind === 'tower') {
    cell.goal = [-4.25, 1.27, -5]
    cell.flight = 2.52
  } else if (cell.kind === 'train') {
    const crash = world.physics.events.find(event => event.type === 'derail')
    // Steer the capsule toward the operator's side of the wreck. A distant
    // derailment still requires a trip across the district.
    const impact = lerp(cell.p[0] + 11, crash?.p[0] ?? cell.p[0], .65)
    const [px, , pz] = world.player.p
    const near = clamp(impact, px - 3.4, px + 3.4)
    const x = clamp(clamp(near, impact - 30, impact + 30), -63, 63)
    cell.goal = [x, 1.27, pz >= 7 ? 12.35 : 1.65]
    cell.flight = 1.58 + Math.abs(cell.p[0] - x) * .03
  } else {
    cell.goal = [1.73, 1.27, -49]
    cell.flight = 1.42
  }
  cell.goal = landing(world, cell)
  cell.nextCheck = cell.flight
  world.physics.events.push({ type: 'message', p: [...cell.p], power: 1, text: names[cell.kind] + ' released' })
}

function drift(world: World, cell: Recovery, dt: number) {
  if (cell.age > cell.nextCheck) {
    cell.goal = landing(world, cell, cell.age - dt <= cell.flight)
    cell.nextCheck = cell.age + .44
  }
  const [x, , z] = cell.goal
  const target: V3 = [x, 1.27 + .14 * Math.sin(3.6 * world.time) + floodHeight(world, x, z), z]
  if (cell.age <= cell.flight) {
    // Let the cell clear the ledge before it descends to street level.
    const t = cell.age / cell.flight
    cell.p = mix3(cell.origin, target, 1 - (1 - t) ** 2)
    const arc = cell.kind === 'gate' ? 1.4 : 2.9
    cell.p[1] = lerp(cell.origin[1], target[1], t * t * (3 - 2 * t)) + arc * Math.sin(t * Math.PI)
  } else {
    cell.p = mix3(cell.p, target, 1 - Math.exp(-5 * dt))
  }
}

function recover(world: World, cell: Recovery, dt: number) {
  const { player } = world
  const chest = add(player.p, [0, 1.17, 0])
  const reeling = player.reeling === cell
  const previous = cell.p
  cell.age += dt
  if (reeling) {
    const distance = dist(cell.p, chest)
    const travel = 23 * dt
    cell.p = mix3(cell.p, chest, distance > travel ? travel / distance : 1)
    player.tether = cell.p
    // Interrupt the ejection arc. On release the cell settles where it was
    // held and checks for obstructions before descending to the pavement.
    cell.age = Math.max(cell.age, cell.flight + dt)
    cell.nextCheck = cell.age
    cell.goal = [clamp(cell.p[0], -67, 67), 1.27, clamp(cell.p[2], -68, 68)]
  } else drift(world, cell, dt)
  if (reeling || cell.age <= cell.flight) {
    cell.trail.push(previous)
    if (cell.trail.length > 23) cell.trail.shift()
  } else if (cell.trail.length) cell.trail.shift()
  if (dist(chest, cell.p) <= 3.8) {
    if (reeling) {
      player.reeling = undefined
      player.tether = null
    }
    cell.collected = true
    world.physics.events.push({ type: 'pickup', p: [...cell.p], power: 1.4, text: names[cell.kind], color: amber })
    if (world.cells.every(c => c.collected)) {
      world.complete = true
      world.physics.events.push({ type: 'complete', p: chest, power: 2, color: amber })
    }
  }
}

function drawCell(frame: Frame, cell: Recovery, time: number) {
  const [x, y, z] = cell.p
  const pulse = .5 + .5 * Math.sin(time * 4.7)
  const angle = time * (cell.free ? 2.25 : .72)
  const q = euler(0, angle, 0)
  const casing = enamel[cell.kind]
  for (let i = 0; i < cell.trail.length; i += 2) {
    const fade = (i + 1) / 23
    frame.sprites.push({ kind: 'light', p: cell.trail[i], color: amber, alpha: .58 * fade, size: .3 + fade * .51 })
  }
  frame.parts.push(part(cell.p, [.46, .87, .46], 0xffce36, 'glow', { shape: 'octagon', q, glow: 1.6 + pulse }))
  for (const sign of [-1, 1]) {
    frame.parts.push(
      part([x, y + sign * .46, z], [.73, .21, .73], 0x212e39, 'metal', { shape: 'octagon', q }),
      part([x, y + sign * .48, z], [.74, .087, .74], amber, 'glow', { shape: 'octagon', q, glow: 1.7 }),
      part([x, y + sign * .59, z], [.52, .11, .52], casing, 'metal', { shape: 'octagon', q }),
      part([x, y + sign * .66, z], [.37, .04, .37], 0xffe189, 'glow', { shape: 'octagon', q }),
    )
  }
  for (let i = 0; i < 4; i++) {
    const a = angle + i * Math.PI / 2
    const dx = Math.sin(a), dz = Math.cos(a)
    frame.parts.push(
      part([x + dx * .316, y, z + dz * .316], [.085, .82, .11], 0x454239, 'metal', { q }),
      part([x + dx * .31, y, z + dz * .31], [.12, .17, .14], amber, 'glow', { q }),
    )
    if (cell.free) {
      const rise = (time * .65 + i * .25) % 1
      frame.sprites.push({ kind: 'spark', p: [x + dx * .64, y + rise * 2 - .53, z + dz * .64],
        size: .13, color: 0xffda73, alpha: Math.sin(Math.PI * rise) })
    }
  }
  frame.sprites.push({ kind: 'light', p: cell.p, color: amber, alpha: .58 + pulse * .21, size: cell.free ? 3.45 : 2.54 })
  frame.lights.push({ p: cell.p, color: amber, radius: cell.free ? 4.38 : 2.8, power: 1.64 + .82 * pulse })
}

export class Transit {
  private readonly rail: Rail
  private readonly gate: TidalGate
  private readonly cabinet: Body
  private readonly cells: Recovery[]

  constructor(private readonly world: World) {
    const cabinet = world.physics.bodies.find(b => b.tag === 'tower-core')
    if (!cabinet) throw new Error('The tower cell needs its cabinet')
    this.cabinet = cabinet
    this.rail = new Rail(world)
    this.gate = new TidalGate(world)
    this.cells = [
      socket('tower', [...cabinet.p]),
      socket('train', this.rail.socket),
      socket('gate', [...this.gate.socket]),
    ]
    world.cells = this.cells
  }

  step(dt: number) {
    this.rail.step(dt)
    this.gate.step(dt)
    const world = this.world
    for (const cell of this.cells) {
      if (cell.collected) continue
      if (!cell.free) {
        if (cell.kind === 'train') {
          cell.p = this.rail.socket
          if (!world.derailed) continue
        } else if (cell.kind === 'tower') {
          if (!this.cabinet.dead && !this.cabinet.dynamic) continue
        } else if (!this.gate.breached) continue
        unlock(world, cell)
      }
      recover(world, cell, dt)
    }
  }

  draw(frame: Frame) {
    this.rail.draw(frame)
    this.gate.draw(frame)
    for (const cell of this.cells) {
      if (cellVisible(cell)) drawCell(frame, cell, this.world.time)
    }
  }
}
