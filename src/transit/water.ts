import { clamp, euler, lerp } from '../math'
import { part, type Body, type Frame, type World } from '../types'

const sea = 0x167386
const foam = 0xd5fcf4
const reverse = euler(0, Math.PI, 0)
// Put the most sample points in the steep front face, with one long, flat row
// for the entire pool behind it. The outermost row and column close each edge.
const profile = [0, .04, .13, .27, .49, .76, 1.07, 1.41, 1.8, 2.2, 2.66, 3.2, 3.97, 5, 6.36, 8, 10.1, 12.7, 16, 20, 240]
const rows = profile.length + 2
const columns = 353

/** The current fills the boulevard before spilling sideways along the side streets. */
export function crestZ(world: World, x: number): number {
  const front = world.floodFront
  const spread = Math.max(0, Math.abs(x) - 7) * .81
  const ripple = Math.sin(.47 * x + .27 * front) * .48 + Math.cos(x * .18 - .14 * front)
    + .15 * Math.sin(1.43 * x - .56 * front)
  return front - spread + ripple * clamp((front + 69) * .25, 0, 1)
}

function wave(world: World, x: number, behind: number): number {
  if (behind <= 0) return 0
  if (behind >= 20) return world.waterLevel
  const t = world.time
  const crest = 2.53 - world.floodFront * .007 + .33 * Math.sin(.84 * x + 3 * t)
  const chop = .17 * Math.sin(1.62 * x + 1.2 * behind - 6 * t)
    + .135 * Math.sin(3.13 * x - .73 * behind - 8 * t) + .086 * Math.cos(4.4 * x + 1.14 * behind + 8.6 * t)
  const peak = 2.45 + .5 * Math.sin(.79 * x - 4 * t)
  if (behind < peak) {
    const u = behind / peak
    return (crest + world.waterLevel + chop) * Math.sqrt(u * (2 - u))
  }
  const v = (behind - peak) / (20 - peak)
  return world.waterLevel + (crest + chop) * (1 - v) ** 5 * (1 + 5 * v)
}

export function floodHeight(world: World, x: number, z: number): number {
  if (world.waterLevel === 0 || Math.abs(x) > 70 || Math.abs(z) > 72) return 0
  return wave(world, x, crestZ(world, x) - z)
}

function surface() {
  const vertices = new Float32Array(columns * rows * 6)
  const indices = new Uint16Array((columns - 1) * (rows - 1) * 6)
  let k = 0
  for (let x = 0; x < columns - 1; x++) {
    for (let z = 0; z < rows - 1; z++) {
      const a = x * rows + z
      indices[k++] = a
      indices[k++] = a + rows
      indices[k++] = a + 1
      indices[k++] = a + rows
      indices[k++] = a + rows + 1
      indices[k++] = a + 1
    }
  }
  return { vertices, indices, color: sea }
}

function drawCrest(frame: Frame, world: World, x: number, front: number) {
  if (front < -69 || front > 74) return
  const t = world.time
  const phase = x * 4.77 + 3.7 * Math.sin(x * 1.04) + t * 5.2
  const behind = 1.27 + .65 * Math.cos(phase)
  const y = wave(world, x, behind)
  frame.sprites.push(
    { kind: 'spray', p: [x, y + .38, front - behind + .27], color: foam, alpha: .53,
      size: 3.72 + Math.sin(phase), angle: .39 * Math.sin(phase), stretch: .61 },
    { kind: 'spray', p: [x, .3, front + .32 * Math.sin(phase)], color: foam,
      alpha: .41, size: 2.55 + .72 * Math.sin(phase + .3), stretch: .58, angle: .1 * Math.cos(phase) },
  )
  const rise = .5 + .5 * Math.sin(phase * 1.52)
  if (rise > .1) {
    frame.sprites.push({ kind: 'spray', p: [x + .26 * Math.cos(phase), y + rise * 1.46, front - 1.17],
      color: 0xfaffff, size: 2.16, alpha: .4 * (1.1 - rise), stretch: 1.36, angle: phase })
  }
}

function drawSurface(world: World, frame: Frame, sheet: NonNullable<Frame['water']>) {
  const v = sheet.vertices
  frame.water = sheet
  for (let c = 0; c < columns; c++) {
    const x = clamp(140 * (c - 1) / (columns - 3) - 70, -70, 70)
    const front = crestZ(world, x)
    const side = c === 0 || c === columns - 1
    if (c % 2 === 1) drawCrest(frame, world, x, front)
    for (let r = 0; r < rows; r++) {
      const i = (c * rows + r) * 6
      const edge = side || r === 0 || r === rows - 1
      const z = clamp(front - profile[clamp(r - 1, 0, profile.length - 1)], -72, 72)
      v[i] = x
      v[i + 1] = edge ? -.24 : wave(world, x, front - z)
      v[i + 2] = z
      if (edge) {
        v[i + 3] = side ? Math.sign(x) : 0
        v[i + 5] = side ? 0 : r === 0 ? 1 : -1
      }
    }
  }
  // Smooth normals from the cross product of the two surface tangents. The
  // longitudinal tangent has no X component because each column follows Z.
  for (let c = 1; c < columns - 1; c++) {
    for (let r = 1; r < rows - 1; r++) {
      const i = (c * rows + r) * 6
      const left = i - rows * 6, right = i + rows * 6
      const dx = v[right] - v[left]
      const dy = v[right + 1] - v[left + 1]
      const dz = v[right + 2] - v[left + 2]
      const sy = v[i + 7] - v[i - 5]
      const sz = v[i + 8] - v[i - 4]
      const nx = dy * sz - dz * sy, ny = -dx * sz, nz = dx * sy
      const length = Math.sqrt(nx * nx + ny * ny + nz * nz)
      v[i + 3] = length ? nx / length : 0
      v[i + 4] = length ? ny / length : 1
      v[i + 5] = length ? nz / length : 0
    }
  }
}

export class Flood {
  private readonly afloat = new Set<Body>()
  private readonly sheet = surface()
  private scan = 0

  constructor(private readonly world: World) {}

  step(dt: number) {
    const world = this.world
    const speed = 21 - clamp((world.floodFront + 69) / 20, 0, 7)
    world.floodFront = Math.min(148, world.floodFront + speed * dt)
    world.waterLevel = 1.18 * clamp((world.floodFront + 69) / 5, 0, 1)
    this.scan -= dt
    if (this.scan <= 0) {
      this.scan = .12
      // Check the wave and the player's vicinity, including rubble dropped after the flood.
      if (world.floodFront < 136) {
        for (let x = -60; x <= 60; x += 20) {
          const z = crestZ(world, x) - 3
          if (Math.abs(z) < 86) this.wet(x, z, 22, 27)
        }
      }
      const [x, , z] = world.player.p
      this.wet(x, z, 38, 38)
      const pod = world.airlift?.pod
      if (pod?.dynamic && !this.afloat.has(pod)) this.wet(pod.p[0], pod.p[2], 3, 3)
    }
    for (const body of this.afloat) {
      const [x, y, z] = body.p
      const water = floodHeight(world, x, z)
      if (body.dead || !water || y > water + 3) {
        this.afloat.delete(body)
        continue
      }
      const surge = clamp((water - world.waterLevel) * .38, 0, 1)
      const phase = world.time * 2.7 + body.id
      const pod = body.tag === 'airlift'
      const draft = body.kind === 'car' ? .13 : pod ? -.46 : -.09
      const immersion = water - y - draft + .085 * Math.sin(phase)
      if (immersion < -body.size[1] * .6) continue
      // Displacement, drag and current act on the same bodies that collide and can be towed.
      const force = clamp(16 + immersion * 28 - body.v[1] * 6.5, 0, 66)
      body.v[1] += force * dt
      const drift = pod ? .1 : 1
      const push = .74 * drift + surge * 9 + Math.cos(phase) * .32
      const cross = Math.sin(z * .2 + world.time * .7) * .6 * drift + clamp(x / 28, -1, 1) * surge * 4
      body.v[0] += (cross - body.v[0]) * dt * 1.3
      body.v[2] += (push - body.v[2]) * dt * 1.6
      body.spin[0] += (.23 * Math.cos(phase) - body.spin[0]) * dt * 2
      body.spin[1] += (.11 * Math.sin(phase * .37) - body.spin[1]) * dt
      body.spin[2] += (.2 * Math.sin(phase) - body.spin[2]) * dt * 2
    }
  }

  private wet(x: number, z: number, width: number, depth: number) {
    const world = this.world
    for (const body of world.physics.query([x, 2, z], [width, 5, depth])) {
      const car = body.kind === 'car'
      if (!car && body.kind !== 'rubble' && body.kind !== 'prop') continue
      if (this.afloat.has(body) || (!car && body.tag !== 'airlift' && this.afloat.size >= 74) || body.hp === Infinity) continue
      const [bx, by, bz] = body.p
      const water = floodHeight(world, bx, bz)
      if (!water || by - body.size[1] * .4 > water) continue
      if (!car && !body.dynamic && (body.size[1] > 2 || water < 1.6)) continue
      if (!body.dynamic) world.physics.release(body)
      this.afloat.add(body)
      const surge = Math.max(0, water - world.waterLevel)
      if (car || Math.abs(body.v[1]) > 7 || surge > 1.2) {
        world.physics.events.push({
          type: 'splash', p: [bx, water, bz], power: car ? 1.35 : .42,
          dir: [0, .5, 1], material: 'water',
        })
      }
      body.v[2] += 3 * surge
      body.v[1] += 1.7 * surge
      body.spin[1] += .35 * surge * Math.cos(body.id)
    }
  }

  draw(frame: Frame) {
    const world = this.world
    const drained = clamp((world.floodFront + 67) / 104, 0, 1)
    const level = lerp(7.85, 1.18, drained)
    frame.parts.push(part([0, (level - 2) * .5, -85.8], [41.6, level + 2, 28.4], sea, 'water'))
    if (!world.waterLevel) return
    const drop = level - Math.max(1.18, floodHeight(world, 0, -67))
    if (drop > 0) frame.parts.push(part([0, level - drop * .5, -69.3], [14.4, drop, 4.6], sea, 'water', { shape: 'wedge', q: reverse }))
    if (world.floodFront < 148) drawSurface(world, frame, this.sheet)
    else frame.parts.push(part([0, .47, 0], [140, 1.42, 144], sea, 'water'))
    for (const body of this.afloat) {
      if (body.kind !== 'car' || body.dead) continue
      const [x, , z] = body.p
      const speed = Math.hypot(body.v[0], body.v[2])
      const h = floodHeight(world, x, z)
      for (let i = 0; i < 5; i++) {
        const trail = ((world.time + i * .2) % 1)
        const px = x - body.v[0] * trail + 1.18 * Math.sin(body.id + i * 5)
        const pz = z - body.v[2] * trail + Math.cos(body.id + i * 5)
        frame.sprites.push({
          p: [px, h + .09, pz], kind: 'spray', color: foam, size: 1.6 + trail,
          stretch: .31, alpha: clamp(.1 * speed + .13, 0, .52) * (1 - trail),
        })
      }
    }
  }
}
