import { sprintSpeed, stepContact, stepLength, walkSpeed } from '../hero/gait'
import { add, clamp, dot, forward, len, lerp, mul, norm, sub } from '../math'
import { crestZ, floodHeight } from '../transit/water'
import type { Body, Input, V3, World } from '../types'
import { Anchor } from './anchor'
import { districtX, districtZ, move } from './collision'

function holdingLine(input: Input) {
  return input.down.has('KeyF') || input.down.has('AltLeft') || input.down.has('AltRight')
}

function movement(input: Input, yaw: number): V3 {
  const right = input.moveX + Number(input.down.has('KeyD')) - Number(input.down.has('KeyA'))
  const ahead = input.moveY + Number(input.down.has('KeyW')) - Number(input.down.has('KeyS'))
  const scale = 1 / Math.max(1, Math.hypot(right, ahead))
  const f = forward(yaw, 0)
  return [(f[0] * ahead - f[2] * right) * scale, 0, (f[2] * ahead + f[0] * right) * scale]
}

interface Hook {
  anchor: Anchor
  normal: V3
  crest: number
  roof?: V3
  over: boolean
}

export class Motion {
  private deck: Body | null = null
  private hook: Hook | null = null
  private retry = 0
  private jumpBuffer = 0
  private grace = 0
  private wet = false
  private harborHint = false
  landing = 0
  roofArrival?: { at: number; p: V3 }

  // Acquire after the view update so a quick turn and a grapple in the same
  // frame use exactly the same sight line as a pulse.
  catchLine(world: World, input: Input) {
    if (!holdingLine(input) || this.hook || this.retry > 0) return
    const { physics, player, camera } = world
    const hit = physics.ray(camera.p, forward(camera.yaw, camera.pitch), 100)
    if (hit && hit.distance > 1) {
      const { body } = hit
      let normal = hit.normal
      // When looking up at an eave from the street, catch the visible edge
      // instead of hanging from a thin strip on the underside.
      if (normal[1] < -.5 && body.building && !body.dynamic && hit.p[1] > player.p[1] + 4) {
        const x = body.size[0] / 2 - Math.abs(hit.p[0] - body.p[0])
        const z = body.size[2] / 2 - Math.abs(hit.p[2] - body.p[2])
        const edge: V3 = x < z ? [Math.sign(hit.p[0] - body.p[0]), 0, 0] : [0, 0, Math.sign(hit.p[2] - body.p[2])]
        if (Math.min(x, z) < .7 && dot(edge, sub(player.p, hit.p)) > .4) normal = edge
      }
      const anchor = new Anchor(hit)
      let crest = body.size[1] / 2
      let roof: V3 | undefined
      // On an outside wall, find the actual roof or setback at this bay.
      // Aim just above the parapet before trying to cross the edge.
      if (body.building && !body.dynamic && Math.abs(normal[1]) < .5) {
        const above = sub(hit.p, mul(normal, .86))
        above[1] += 50
        const deck = physics.ray(above, [0, -1, 0], 51, b =>
          b.building === body.building && b.kind === 'slab' && !b.dynamic)
        if (deck && deck.p[1] + .74 > body.p[1] + crest) {
          roof = deck.p
          crest = roof[1] + .74 - body.p[1]
        }
      }
      this.hook = { anchor, normal, crest, roof, over: false }
      player.grapple = anchor.p
    }
    this.retry = .13
  }

  private detach(world: World) {
    this.hook = null
    world.player.grapple = null
    this.retry = Infinity
  }

  private reel(world: World, hook: Hook, wish: V3, dt: number) {
    const { player } = world
    const { anchor, normal } = hook
    const { body } = anchor
    anchor.follow()
    const goal = add(anchor.p, mul(normal, .46))
    const top = body.p[1] + hook.crest
    const side = Math.abs(normal[1]) < .5
    if (normal[1] > .5) {
      goal[1] = anchor.p[1] - .1
    } else if (side) {
      // Route the feet above the lip, then steer in onto the roof. Leave
      // room for the overhanging rail deck on the approach to a moving car.
      anchor.p[1] = Math.min(top, Math.max(anchor.p[1], player.p[1] + 1.9))
      if (!hook.over && player.p[1] >= top - .08) {
        hook.over = true
        if (hook.roof) this.roofArrival = { at: world.time, p: hook.roof }
      }
      const offset = hook.over ? -1.02 : body.kinematic ? 1.65 : .85
      goal[0] = anchor.p[0] + normal[0] * offset
      goal[2] = anchor.p[2] + normal[2] * offset
      goal[1] = top + (hook.over ? -.1 : .95)
    } else {
      goal[1] -= 1.35
    }

    const delta = sub(goal, player.p)
    const distance = len(delta)
    const landed = player.grounded && distance < (hook.over ? 1.4 : .48)
    if (body.dead || distance > 125 || landed || (hook.over && distance < .48)) {
      this.detach(world)
      return
    }
    // Pull along the cable. Preserve transverse speed for swings, then
    // match the velocity of the landing surface near the end of the line.
    const axis = norm(delta)
    const relative = sub(player.v, body.v)
    const inward = dot(relative, axis)
    const tangent = sub(relative, mul(axis, inward))
    const right: V3 = [Math.cos(player.yaw), 0, Math.sin(player.yaw)]
    const swing = dot(wish, right)
    const forwardInput = dot(wish, forward(player.yaw, 0))
    const speed = Math.min(28 + Math.min(0, forwardInput) * 18, distance * 5.4)
    const pull = clamp((speed - inward) * 14, -110, 82)
    const damping = distance < 6 ? 12 : body.kinematic ? 5 : lerp(2.4, .9, Math.abs(swing))
    player.v = add(player.v, mul(axis, pull * dt))
    player.v = sub(player.v, mul(tangent, Math.min(1, damping * dt)))
    player.v = add(player.v, mul(right, swing * dt * 21 * clamp((distance - 2) / 5, 0, 1)))
    player.v[1] -= 7 * dt
  }

  step(world: World, input: Input, dt: number) {
    const { player, physics } = world
    const wish = movement(input, player.yaw)
    const water = floodHeight(world, player.p[0], player.p[2])
    const wet = water > player.p[1] + .12
    if (wet && !this.wet) {
      if (crestZ(world, player.p[0]) - player.p[2] < 6) player.v[2] += 6
      physics.events.push({ type: 'splash', p: [player.p[0], water, player.p[2]], power: 1.4 })
    }
    this.wet = wet
    this.landing *= Math.exp(-13 * dt)
    this.retry -= dt
    if (!holdingLine(input)) {
      this.detach(world)
      this.retry = 0
    }
    this.grace = player.grounded ? .105 : this.grace - dt
    this.jumpBuffer = input.pressed.has('Space') ? .14 : this.jumpBuffer - dt
    const jumped = this.jumpBuffer > 0 && (this.grace > 0 || this.hook)
    if (jumped) {
      this.roofArrival = undefined
      if (this.hook) {
        player.v = add(player.v, mul(forward(player.yaw, 0), 5))
        player.v[1] = Math.max(11, player.v[1])
        this.detach(world)
      } else {
        player.v[1] = wet ? 7.5 : 8.9
      }
      player.grounded = false
      this.grace = this.jumpBuffer = 0
      physics.events.push({ type: 'jump', p: player.p, power: 1 })
    }
    if (this.deck && (!player.grounded || this.deck.dead || this.hook)) {
      if (!this.deck.dead) player.v = add(player.v, this.deck.v)
      this.deck = null
    }
    if (this.hook) {
      this.reel(world, this.hook, wish, dt)
    } else {
      const sprint = input.down.has('ShiftLeft') || input.down.has('ShiftRight')
      const speed = (sprint ? sprintSpeed : walkSpeed) * (1 - .38 * player.aim) * (wet ? .77 : 1)
      const v = player.v
      if (player.grounded) {
        const change: V3 = [wish[0] * speed - v[0], 0, wish[2] * speed - v[2]]
        const amount = Math.min(1, dt * (wet ? 21 : 47) / Math.max(.001, len(change)))
        v[0] += amount * change[0]
        v[2] += amount * change[2]
      } else {
        // Steering in mid-air does not cancel momentum from a moving train.
        const accel = clamp(speed - dot(v, wish), 0, dt * 19)
        v[0] = v[0] * (1 - .32 * dt) + wish[0] * accel
        v[2] = v[2] * (1 - .32 * dt) + wish[2] * accel
      }
      v[1] -= (v[1] > 0 && input.down.has('Space') ? 21 : 26) * dt
    }
    player.v[1] = clamp(player.v[1], -34, 30)
    const descending = -player.v[1]
    const wasGrounded = player.grounded
    const floor = move(physics, player, dt, this.deck, water)
    // At the quay, stop outward motion but let the player walk along the edge.
    // Show one cue per approach, only for deliberate movement toward the sea.
    const [x, , z] = player.p
    const edgeX = Math.abs(x) >= districtX
    const edgeZ = Math.abs(z) >= districtZ
    if (edgeX && x * player.v[0] > 0) player.v[0] = 0
    if (edgeZ && z * player.v[2] > 0) player.v[2] = 0
    if (Math.abs(x) < districtX - 2 && Math.abs(z) < districtZ - 2) this.harborHint = false
    const outward = (edgeX && Math.sign(x) * wish[0] > .25) || (edgeZ && Math.sign(z) * wish[2] > .25)
    if (outward && !this.harborHint && !this.hook) {
      physics.events.push({ type: 'hint', p: player.p, power: 1, text: 'Harbor limit' })
      this.harborHint = true
    }
    const deck = floor?.kinematic ? floor : null
    if (deck !== this.deck) {
      if (this.deck && !deck) player.v = add(player.v, this.deck.v)
      if (deck && !this.deck) player.v = mul(sub(player.v, deck.v), .18)
      this.deck = deck
    }
    if (player.grounded && !wasGrounded && descending > 3) {
      const power = clamp(descending / 10, .45, 2)
      this.landing = power
      const p: V3 = [...player.p]
      if (wet) p[1] = floodHeight(world, p[0], p[2])
      physics.events.push({ type: wet ? 'splash' : 'land', p, power })
    }
    if (player.grounded) {
      const pace = Math.hypot(player.v[0], player.v[2])
      const last = Math.floor(player.gait / Math.PI)
      player.gait += Math.PI * dt * pace / stepLength(pace)
      if (Math.floor(player.gait / Math.PI) !== last) {
        const p = stepContact(player)
        if (wet) p[1] = floodHeight(world, p[0], p[2])
        physics.events.push({
          type: wet ? 'splash' : 'step', p, power: clamp(pace / sprintSpeed, .4, 1),
          material: floor?.parts[0]?.mat ?? 'asphalt',
        })
      }
    }
  }
}
