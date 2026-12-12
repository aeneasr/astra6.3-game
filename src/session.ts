import { Airlift } from './airlift'
import { buildBuildings } from './buildings'
import { Cascade } from './cascade'
import { Effects } from './effects'
import { VehicleFollow } from './follow'
import { Hero } from './hero'
import { Operator, createCamera, createPlayer } from './operator'
import { RigidWorld } from './physics'
import { buildStreets } from './streets'
import { Transit } from './transit'
import type { Frame, Input, World } from './types'

export const tick = 1 / 90

export function createInput(): Input {
  return {
    down: new Set(), pressed: new Set(), dx: 0, dy: 0, moveX: 0, moveY: 0, wheel: 0,
  }
}

/** Keep held controls active across simulation steps. */
export function drainInput(input: Input) {
  input.pressed.clear()
  input.dx = input.dy = input.wheel = 0
}

/** All state that must restart when the district is rebuilt. */
export class Session {
  readonly world: World = {
    physics: new RigidWorld(), player: createPlayer(), camera: createCamera(),
    time: 0, slow: false, aerial: false, cells: [], tags: [], projectiles: [], train: null,
    derailed: false, floodFront: -69, waterLevel: 0, complete: false, airlift: null,
  }
  readonly operator: Operator
  private readonly transit: Transit
  private readonly airlift: Airlift
  private readonly cascade: Cascade
  private readonly follow: VehicleFollow
  private readonly effects = new Effects()
  private readonly hero = new Hero()

  constructor(aspect: number) {
    buildStreets(this.world)
    buildBuildings(this.world)
    this.transit = new Transit(this.world)
    this.airlift = new Airlift(this.world)
    this.operator = new Operator(this.world, aspect)
    this.cascade = new Cascade(this.world)
    this.follow = new VehicleFollow(this.world)
  }

  /** Events stay available until sound and HUD have consumed this tick. */
  step(input: Input) {
    const { world } = this
    if (input.pressed.has('KeyQ')) {
      world.slow = !world.slow
      world.physics.events.push({ type: 'slow', p: world.player.p, power: world.slow ? 1 : 0 })
    }
    world.time += tick
    this.operator.step(input, tick)
    this.transit.step(tick)
    this.airlift.step(input, tick)
    world.physics.step(tick)
    this.cascade.step(input, tick)
    this.follow.step(input, tick)
    this.effects.step(world, tick)
  }

  draw(frame: Frame) {
    frame.parts.length = frame.sprites.length = frame.lights.length = 0
    frame.water = undefined
    frame.grappleOrigin = undefined
    this.hero.draw(this.world, frame)
    this.transit.draw(frame)
    this.airlift.draw(frame)
    this.effects.draw(this.world, frame)
  }
}
