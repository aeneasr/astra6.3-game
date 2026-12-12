import { add, clamp, dot, lerp, mul, sub } from './math'
import type { Body, Camera, Input, V3, World } from './types'

interface Block {
  p: V3
  supports: Body[]
  height: number
  at: number
}

const returnKeys = [
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyF', 'AltLeft', 'AltRight',
  'Digit1', 'Digit2', 'Digit3', 'KeyV', 'KeyX', 'KeyB', 'Mouse0', 'Mouse2',
]

export function cameraInterrupted(input: Input, includeHeld: boolean) {
  return input.wheel !== 0 || Math.hypot(input.moveX, input.moveY) > 0.1
    || returnKeys.some(key => input.pressed.has(key) || (includeHeld && input.down.has(key)))
}

function standing(body: Body) {
  return !body.dead && !body.dynamic
}

/** Find the most intact avenue parallel to the operator's line of sight.
 * The two rows on either side of it fail in a diagonal wave. */
function survey({ physics, player }: World) {
  const groups = new Map<number, Block>()
  for (const body of physics.bodies) {
    if (!body.building || !standing(body)) continue
    let block = groups.get(body.building)
    if (!block) {
      block = { p: [0, 0, 0], supports: [], height: 0, at: 0 }
      groups.set(body.building, block)
    }
    if (body.kind === 'slab') block.height = Math.max(block.height, body.p[1])
    if (body.floor === 0 && (body.kind === 'wall' || body.kind === 'column')) {
      block.supports.push(body)
      block.p = add(block.p, body.p)
    }
  }
  const blocks = [...groups.values()].filter(block => block.supports.length)
  for (const block of blocks) block.p = mul(block.p, 1 / block.supports.length)

  const yaw = Math.round(player.yaw / (Math.PI / 2)) * (Math.PI / 2)
  const along: V3 = [Math.sin(yaw), 0, -Math.cos(yaw)]
  const across: V3 = [Math.cos(yaw), 0, Math.sin(yaw)]
  const wave = add(along, mul(across, 0.3))
  const order = (axis: V3) => (a: { p: V3 }, b: { p: V3 }) => dot(a.p, axis) - dot(b.p, axis)

  // The actual street centers, projected onto the drone's right axis.
  const streets = Math.abs(across[0]) > 0.5 ? [-44, 0, 44] : [-37, 7, 51].map(z => z * across[2])
  const offset = dot(player.p, across)
  streets.sort((a, b) => Math.abs(a - offset) - Math.abs(b - offset))
  let center = 0, targets: Block[] = []
  for (const street of streets) {
    const row = blocks.filter(block => Math.abs(dot(block.p, across) - street) < 30)
    if (row.length > targets.length) {
      targets = row
      center = street
    }
  }
  if (!targets.length) return null
  targets.sort(order(wave))
  // Nearby buildings fall in pairs. Leave more time to see a tall one fail.
  for (let i = 1; i < targets.length; ++i) {
    const previous = targets[i - 1]
    const gap = dot(sub(targets[i].p, previous.p), wave)
    targets[i].at = previous.at + clamp(gap / 24 + previous.height * 0.008, 0.52, 1.58)
  }
  const span = targets[targets.length - 1].at
  for (const block of targets) {
    block.at = 0.7 + block.at * (span > 6.6 ? 6.6 / span : 1)
    // Let taller structures lean away from the rescue route. Their outer
    // bearings give way first, while the near side still carries weight.
    const side = Math.sign(dot(block.p, across) - center)
    const failure = block.height > 22 ? add(along, mul(across, -1.65 * side)) : wave
    block.supports.sort(order(failure))
  }
  const depths = targets.map(block => dot(block.p, along))
  const start = Math.min(...depths), end = Math.max(...depths)
  const duration = Math.max(9, targets[targets.length - 1].at + 4.2)
  return { targets, along, across, center, start, end, duration }
}

type Route = NonNullable<ReturnType<typeof survey>>

function fly(camera: Camera, route: Route, elapsed: number) {
  const { along, across, center, start, end, duration } = route
  const t = elapsed / duration
  const travel = t * t * (3 - 2 * t)
  const arc = Math.sin(travel * Math.PI)
  const depth = lerp(start, end, travel)
  // Track the wave, then fall behind as it clears, keeping the wreckage in view.
  const side = center - 25 * Math.cos(travel * Math.PI)
  const eye = add(mul(across, side), mul(along, depth - lerp(60, 94, travel)))
  eye[1] = 40 + 10 * arc + 10 * travel
  const aim = add(mul(across, center), mul(along, depth + lerp(10, -10, travel)))
  aim[1] = 8 + 4 * arc
  const dir = sub(aim, eye)
  const aspect = camera.aspect ?? 16 / 9
  camera.p = eye
  camera.yaw = Math.atan2(dir[0], -dir[2])
  camera.pitch = Math.atan2(dir[1], Math.hypot(dir[0], dir[2]))
  camera.fov = Math.max(0.995 + 0.04 * Math.exp(-elapsed * 3), 2 * Math.atan(0.59 / aspect))
  camera.roll = -0.012 * Math.sin(2 * Math.PI * travel)
}

export class Cascade {
  private route: Route | null = null
  private watching = false
  private elapsed = 0
  private next = 0
  private cursor = -1
  private cooldown = 0

  constructor(private world: World) {}

  step(input: Input, dt: number) {
    const { world } = this
    const { physics, player } = world
    this.cooldown = Math.max(0, this.cooldown - dt)
    if (input.pressed.has('KeyK')) {
      if (world.aerial) this.watching = world.aerial = false
      else if (this.cooldown > 0) {
        physics.events.push({ type: 'message', p: player.p, power: 1, text: 'Cascade charging' })
      } else {
        this.route = survey(world)
        if (!this.route) {
          physics.events.push({ type: 'message', p: player.p, power: 1, text: 'No buildings left' })
          return
        }
        this.elapsed = this.next = 0
        this.cursor = -1
        this.cooldown = this.route.duration + 2
        this.watching = world.aerial = true
        physics.events.push({ type: 'trigger', p: player.p, power: 2 })
      }
    }
    const route = this.route
    if (!route) return
    this.elapsed += dt
    if (this.elapsed >= route.duration) {
      if (this.watching) this.watching = world.aerial = false
      this.route = null
      return
    }

    // Leaving the drone returns control of the camera only. Damage keeps propagating.
    if (this.watching) {
      if (input.pressed.has('KeyE') || input.down.has('KeyE') || cameraInterrupted(input, true)) {
        this.watching = world.aerial = false
      } else fly(world.camera, route, this.elapsed)
    }

    const block = route.targets[this.next]
    if (!block || this.elapsed < block.at) return
    const age = this.elapsed - block.at
    const supports = block.supports
    if (this.cursor < 0) {
      const first = supports.find(standing)
      const size = clamp((block.height - 4) / 30, 0, 1)
      if (first) physics.blast(first.p, lerp(7.2, 11.5, size), lerp(185, 305, size), route.along)
      this.cursor = 0
    }
    // Spread failure across the footprint. The normal load solver takes over above it.
    const finish = Math.floor(supports.length * clamp(age / 0.32, 0, 1))
    while (this.cursor < finish) {
      const body = supports[this.cursor++]
      if (standing(body)) physics.damage(body, body.hp, body.p)
    }
    if (finish === supports.length) {
      this.next++
      this.cursor = -1
    }
  }
}
