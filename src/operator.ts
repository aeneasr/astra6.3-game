import { walkSpeed } from './hero/gait'
import { add, clamp, dist, dot, forward, lerp, mul } from './math'
import { boomFraction } from './operator/collision'
import { Motion } from './operator/motion'
import { Toolkit } from './operator/tools'
import { floodHeight } from './transit/water'
import type { Camera, Input, Player, V3, World } from './types'

const yaw = -.405
const pitch = .32
const radians = Math.PI / 180

export function createPlayer(): Player {
  return {
    p: [.8, 0, 28], v: [0, 0, 0], yaw, pitch, grounded: true, gait: 0,
    tool: 'pulse', cooldown: 0, kick: 0, aim: 0, grapple: null, tether: null,
    firing: false, firstPerson: false,
  }
}

export function createCamera(): Camera {
  return { p: [0, 0, 0], yaw, pitch, roll: 0, fov: 63 * radians }
}

export class Operator {
  private readonly motion = new Motion()
  private readonly toolkit = new Toolkit()
  private firstPerson = false
  private reach = 1
  private offset = 1
  private rush = 0
  private chase = 0
  private chaseSpeed = 0
  private wideUntil = 0
  private lean = 0
  private shake = 0
  private stairOffset = 0
  private ratio = 16 / 9

  constructor(private readonly world: World, aspect = 16 / 9) {
    this.aspect = aspect
  }

  set aspect(value: number) {
    this.ratio = value
    if (!this.world.aerial) this.view(0)
  }

  cancelGrip() {
    this.world.player.firing = false
    this.toolkit.release(this.world)
  }

  private view(dt: number) {
    const { physics, camera, player, time } = this.world
    camera.aspect = this.ratio
    const { aim, kick, v, gait } = player
    const right: V3 = [Math.cos(player.yaw), 0, Math.sin(player.yaw)]
    const pace = Math.hypot(v[0], v[2])
    const speed = clamp((pace - walkSpeed) / 5.2, 0, 1)
    const stride = player.grounded ? clamp(pace / 6, 0, 1) : 0
    this.rush = lerp(this.rush, speed, 1 - Math.exp(-7 * dt))
    // Keep a wide shot across short stops and reversals. Taps that barely
    // move the camera do not latch it open. Aiming overrides the hold.
    const moving = player.grounded ? clamp(pace / walkSpeed, 0, 1) : 1
    if (aim > .1) this.wideUntil = 0
    else if (moving > .7 && this.chase > .5) this.wideUntil = time + .7
    const target = (time < this.wideUntil ? 1 : moving) * (1 - aim)
    // A critically damped spring eases back more slowly than it pulls away.
    const rate = aim > .1 ? 15 : !player.grounded ? 11 : target > this.chase ? 7.3 : 3.8
    const error = this.chase - target
    const change = this.chaseSpeed + rate * error
    const decay = Math.exp(-rate * dt)
    this.chase = target + (error + change * dt) * decay
    this.chaseSpeed = (this.chaseSpeed - rate * change * dt) * decay
    this.lean = lerp(this.lean, clamp(dot(v, right) / 9, -1, 1), 1 - Math.exp(-10 * dt))
    this.shake *= Math.exp(-9 * dt)
    const bob = -.018 * Math.cos(gait * 2) * stride * (1 - .7 * aim)
    const dip = this.motion.landing * .074
    const eye = add(player.p, [0, 1.65 + bob - dip + this.stairOffset, 0])
    const tremor = this.shake * .012
    camera.yaw = player.yaw + tremor * Math.sin(time * 83)
    camera.pitch = player.pitch + .022 * kick - dip * .07 + tremor * Math.cos(time * 107)
    camera.roll = -.016 * this.lean + .005 * kick + tremor * Math.sin(time * 73)

    // Orbit a point above the right shoulder. Keep the centre line nearly
    // fixed when aiming so zooming does not walk the reticle off its target.
    const narrow = clamp((1.45 - this.ratio) / .95, 0, 1)
    const back = 2.28 + this.chase * (2.12 + this.rush * .24) - aim * .67 + kick * .065 + narrow * .34
    const shoulder = .92 - aim * .18 - narrow * (.5 - .07 * aim)
    const center = mul(forward(camera.yaw, camera.pitch), -back)
    center[1] += .38 - .09 * aim - .1 * this.chase
    const side = mul(right, shoulder)
    // At steep angles, sweep to the raised camera position. Raising it only
    // after the sweep can lift it through the underside of a parked car.
    const surface = floodHeight(this.world, eye[0] + center[0] + side[0], eye[2] + center[2] + side[2])
    center[1] = Math.max(center[1], surface + .26 - eye[1])
    let arm = add(center, side)
    let limit = boomFraction(physics, eye, arm)
    // Along a side wall, slide toward the centre before pulling forward.
    // Snap inward, but ease outward to avoid a jump when passing a doorway.
    const ease = 1 - Math.exp(-8 * dt)
    this.offset = lerp(this.offset, 1, ease)
    if (limit < .99 && boomFraction(physics, eye, center) > limit + .02) {
      this.offset = Math.min(this.offset, boomFraction(physics, add(eye, center), side))
    }
    if (this.offset < .999) {
      arm = add(center, mul(side, this.offset))
      limit = boomFraction(physics, eye, arm)
    }
    // As the feet pass a roof edge, test the boom from the landing spot.
    // Ease toward the expected clearance without relaxing the current sweep.
    const arrival = this.motion.roofArrival
    if (arrival && time < arrival.at + .62 && !this.firstPerson && aim < .1) {
      const t = Math.min(1, (time - arrival.at) / .38)
      const reach = boomFraction(physics, add(arrival.p, [0, 1.65, 0]), arm)
      limit = Math.min(limit, lerp(1, Math.max(reach, 1.4 / back), t * t * (3 - 2 * t)))
    }
    this.reach = Math.min(limit, lerp(this.reach, 1, ease))
    const clearance = this.reach * back
    player.firstPerson = this.firstPerson || clearance < (player.firstPerson ? 1.26 : .91)
    const p = this.firstPerson ? eye : add(eye, mul(arm, this.reach))
    p[1] = Math.max(p[1], floodHeight(this.world, p[0], p[2]) + .26)
    camera.p = p
    const close = this.firstPerson ? 1 : clamp((1.26 - clearance) * 2, 0, 1)
    const wide = this.chase * 3 + this.rush * 3.5
    camera.fov = (63 + narrow * 8 + wide - 17 * aim + kick + close * 4) * radians
  }

  step(input: Input, dt: number) {
    const { player, physics, aerial } = this.world
    const sensitivity = lerp(.00245, .00165, player.aim)
    if (!aerial) {
      player.yaw += input.dx * sensitivity
      player.pitch = clamp(player.pitch - input.dy * sensitivity, -1.42, 1.43)
    }
    if (input.pressed.has('KeyV')) this.firstPerson = !player.firstPerson
    player.aim = lerp(player.aim, Number(input.down.has('Mouse2')), 1 - Math.exp(-15 * dt))
    const y = player.p[1]
    const grounded = player.grounded
    this.motion.step(this.world, input, dt)
    if (grounded && player.grounded) this.stairOffset += y - player.p[1]
    this.stairOffset = clamp(this.stairOffset, -.31, .18) * Math.exp(-17 * dt)
    this.view(dt)
    this.motion.catchLine(this.world, input)
    this.toolkit.step(this.world, input, dt)
    for (const event of physics.events) {
      if (event.type === 'blast') {
        const strength = event.power / (1 + dist(player.p, event.p) * .045)
        this.shake = Math.max(this.shake, Math.min(1.5, strength))
      }
    }
  }
}
