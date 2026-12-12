import { cameraInterrupted } from './cascade'
import { add, clamp, dist, dot, len, mul, norm, rotate, sub } from './math'
import { boomFraction } from './operator/collision'
import type { Body, Camera, Input, Physics, V3, World } from './types'

const minimumDistance = 4.5

interface Flight {
  car: Body
  direction: V3
  arm: V3
  age: number
  freezeAt: number
  view?: Pick<Camera, 'p' | 'yaw' | 'pitch'>
}

/** Prefer a broadside view. Compare the first few metres once, before the
 * camera cuts in, so passing a tree never flips the shot mid-flight. */
function chaseArm(physics: Physics, car: Body, direction: V3) {
  const heading = norm([direction[0], 0, direction[2]])
  const right: V3 = [-heading[2], 0, heading[0]]
  const axis = rotate(car.q, [0, 0, 1])
  const side = dot(axis, right) * dot(axis, heading) > 0 ? 1 : -1
  const behind = mul(heading, -5.7)
  behind[1] = 2.4 - 2 * direction[1]
  const offset = mul(right, 3.8 * side)

  // Only trunks are solid. Approximate each crown with a sphere scaled
  // to the tree, and test the full line from vehicle to camera.
  const trees = physics.query(add(car.p, mul(car.v, 0.15)), [36, 36, 36]).filter(b => b.kind === 'tree')
  function clearViews(arm: V3) {
    let visible = 0
    for (const t of [0.055, 0.11, 0.165, 0.22, 0.275]) {
      const p = add(car.p, mul(car.v, t))
      p[1] -= 8 * t * t
      const reach = boomFraction(physics, p, arm, car)
      if (reach * len(arm) < minimumDistance) break
      const covered = trees.some(tree => {
        const height = tree.size[1]
        const crown = sub(add(tree.p, rotate(tree.q, [0, height * 0.32, 0])), p)
        const along = clamp(dot(crown, arm) / dot(arm, arm), 0, reach)
        return dist(crown, mul(arm, along)) < height * 0.42
      })
      if (!covered) visible++
    }
    return visible
  }
  const preferred = add(behind, offset)
  const alternate = sub(behind, offset)
  return clearViews(preferred) >= clearViews(alternate) ? preferred : alternate
}

/** Optional chase view. Only aimed throws supply the vehicle on release. */
export class VehicleFollow {
  private flight?: Flight

  constructor(private world: World) {}

  step(input: Input, dt: number) {
    const { world } = this
    const { physics, camera } = world
    let flight = this.flight
    if (!flight) {
      if (world.aerial || !physics.events.length || input.pressed.has('KeyK')) return
      const car = physics.events.find(event => event.type === 'release')?.body
      if (!car || car.kind !== 'car' || car.dead || len(car.v) < 20) return
      const direction = norm(car.v)
      const arm = chaseArm(physics, car, direction)
      this.flight = flight = { car, direction, arm, age: 0, freezeAt: Infinity }
    } else {
      // Firing a tag follows the same action through to the detonation.
      const exit = input.pressed.has('KeyE') && !physics.events.some(event => event.type === 'trigger')
      if (exit || input.pressed.has('KeyK') || cameraInterrupted(input, false)) return this.stop()
    }

    const { car, direction, arm } = flight
    flight.age += dt
    const contact = physics.events.some(event => event.type === 'impact' && event.body === car)
    const stopped = car.dead || dot(car.v, direction) < 15 || car.p[1] < -1
    if ((!flight.view && (contact || stopped)) || flight.age > 2.2) return this.stop()
    // Let a throw travel a few metres before cutting away from the player.
    if (flight.age < 0.066) return
    // A pole can catch the corner of a tumbling car. When the path up to
    // one car length ahead is crowded, wait for the first contact to resolve.
    if (!flight.view && flight.age < 0.16) {
      const length = Math.max(...car.size)
      const ahead = mul(direction, length / 2)
      const span: V3 = [length + Math.abs(ahead[0]), length + Math.abs(ahead[1]), length + Math.abs(ahead[2])]
      if (physics.query(add(car.p, mul(ahead, 0.5)), span).some(b => b !== car)) return
    }

    // Let a ricochet play out briefly. Keep the last clear angle on the
    // impact site, widening it a little as fragments spread.
    if (stopped || contact) flight.freezeAt = Math.min(flight.freezeAt, flight.age + (stopped ? 0 : 0.2))
    const hold = flight.age - flight.freezeAt
    if (hold >= 0 && flight.view) {
      if (hold > 0.4 || !boomFraction(physics, flight.view.p, [0, 0, 0])) return this.stop()
      Object.assign(camera, flight.view)
    } else {
      const reach = boomFraction(physics, car.p, arm, car)
      if (reach * len(arm) < minimumDistance || car.p[1] + arm[1] * reach < world.waterLevel + 0.5) return this.stop()
      camera.p = add(car.p, mul(arm, reach))
      const look = sub(add(car.p, mul(direction, 1.1)), camera.p)
      camera.yaw = Math.atan2(look[0], -look[2])
      camera.pitch = Math.atan2(look[1], Math.hypot(look[0], look[2]))
      flight.view = { p: camera.p, yaw: camera.yaw, pitch: camera.pitch }
    }
    camera.roll = 0
    camera.fov = Math.max(0.98, 2 * Math.atan(0.53 / (camera.aspect ?? 16 / 9)))
    if (hold > 0) camera.fov += 0.1 * (1 - Math.exp(-7 * hold))
    world.aerial = true
  }

  private stop() {
    if (this.flight?.view) this.world.aerial = false
    this.flight = undefined
  }
}
