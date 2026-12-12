import { emitter } from '../hero'
import { add, clamp, cross, dist, forward, len, mul, norm, sub } from '../math'
import { limit } from '../physics/contact'
import { tagLimit, tools, type Body, type Hit, type Input, type V3, type World } from '../types'
import { Anchor } from './anchor'

interface Pulse {
  p: V3
  dir: V3
  range: number
}

interface Tag {
  anchor: Anchor
  velocity?: V3
}

function sight(world: World, range: number) {
  const { camera } = world
  return world.physics.ray(camera.p, forward(camera.yaw, camera.pitch), range)
}

function movable(b: Body) {
  if (b.kind === 'train') return b.dynamic && !b.kinematic
  return !b.kinematic && Number.isFinite(b.hp) && b.mass <= 4000 &&
    b.kind !== 'gate' && b.kind !== 'slab'
}

export class Toolkit {
  private pulses: Pulse[] = []
  private links: Tag[] = []
  private held: Anchor | null = null
  private lostGrip = false
  private chain = 0
  private nextBlast = 0

  private pulse(world: World) {
    const { physics, camera, player } = world
    const target = sight(world, 160)?.p ?? add(camera.p, mul(forward(camera.yaw, camera.pitch), 160))
    const start = emitter(world)
    const eye = add(player.p, [0, 1.48, 0])
    // At point-blank range the tool may extend through a wall. Move the
    // origin back to the operator's shoulder if the muzzle is obstructed.
    const blocked = physics.ray(eye, norm(sub(start, eye)), dist(eye, start))
    const p: V3 = blocked ? eye : start
    const dir = norm(sub(target, p))
    this.pulses.push({ p, dir, range: 160 })
    world.projectiles.push(p)
    physics.events.push({ type: 'pulse', p: [...p], dir, power: 1 })
    player.cooldown = .38
    player.kick = 1
  }

  private advance(world: World, dt: number) {
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const pulse = this.pulses[i]
      const travel = Math.min(112 * dt, pulse.range)
      const hit = world.physics.ray(pulse.p, pulse.dir, travel)
      pulse.range -= travel
      if (hit) world.physics.blast(hit.p, 5.2, 135, pulse.dir)
      if (hit || pulse.range <= 0) {
        this.pulses.splice(i, 1)
        world.projectiles.splice(i, 1)
      } else {
        for (let j = 0; j < 3; j++) pulse.p[j] += pulse.dir[j] * travel
      }
    }
  }

  private tag(world: World, hit: Hit) {
    const anchor = new Anchor(hit)
    this.links.push({ anchor })
    world.tags.push(anchor.p)
    world.player.kick = .45
    world.player.cooldown = .34
    world.physics.events.push({ type: 'tag', p: hit.p, dir: hit.normal, power: 1 })
  }

  private trigger(world: World, input: Input, dt: number) {
    for (const [i, tag] of this.links.entries()) {
      const { body, p } = tag.anchor
      if (!body.dead) {
        tag.anchor.follow()
        continue
      }
      // When the host breaks apart, keep the tag live and let it stick to
      // the first fragment or surface it touches on the way down.
      if (p[1] < -1.6) continue
      const v = tag.velocity ??= [...body.v]
      v[1] -= 26 * dt
      const hit = world.physics.ray(p, norm(v), len(v) * dt)
      if (hit) {
        tag.anchor = new Anchor(hit)
        tag.velocity = undefined
        world.tags[i] = tag.anchor.p
      } else {
        for (let j = 0; j < 3; j++) p[j] += v[j] * dt
      }
    }
    if (input.pressed.has('KeyE') && !this.chain && this.links.length) {
      this.chain = this.links.length
      this.nextBlast = 0
      world.physics.events.push({ type: 'trigger', p: emitter(world), power: 1 })
    }
    this.nextBlast -= dt
    if (this.chain && this.nextBlast <= 0) {
      this.links.shift()
      world.physics.blast(world.tags.shift()!, 9, 235)
      this.chain--
      this.nextBlast = .095
    }
  }

  private catchBody(world: World) {
    const { physics, player, camera } = world
    let hit = sight(world, 60)
    if (hit && !movable(hit.body) && (hit.body.kind === 'train' || hit.body.kind === 'slab')) {
      return 'Too heavy for the tether'
    }
    // A small cone helps acquire thin poles and loose chunks from the street.
    if (!hit || !movable(hit.body)) {
      for (const [x, y] of [[0, -.024], [-.024, 0], [.024, 0], [0, .024]]) {
        const ray = forward(camera.yaw + x, camera.pitch + y)
        const near = physics.ray(camera.p, ray, 60)
        if (near && movable(near.body)) {
          hit = near
          break
        }
      }
    }
    if (!hit || !Number.isFinite(hit.body.hp)) return 'Aim at a car or loose object'
    if (!movable(hit.body)) return 'Too heavy for the tether'
    this.held = new Anchor(hit)
    physics.release(hit.body)
    player.kick = .27
    physics.events.push({ type: 'tether', p: hit.p, power: 1, body: hit.body })
  }

  private tow(world: World, anchor: Anchor, dt: number) {
    const { player, camera } = world
    const { body } = anchor
    anchor.follow()
    player.tether = anchor.p
    // The winch can drag a coach along the road but cannot lift it. Limit
    // the pull per tick so a turn never snaps the coach through an obstacle.
    const offset = sub(body.p, player.p)
    offset[1] = 0
    // On a sharp turn, lead the coach around the operator's position.
    const yaw = Math.atan2(offset[0], -offset[2])
    const turn = camera.yaw - yaw
    const heading = yaw + clamp(Math.atan2(Math.sin(turn), Math.cos(turn)), -.66, .66)
    const delta = sub(mul(forward(heading, 0), 8), offset)
    const target = limit(mul(delta, 1.7), 5)
    const change = sub(target, body.v)
    change[1] = 0
    const pull = limit(change, 16 * dt)
    body.v = add(body.v, pull)
    // A pull near an end turns the carriage. Pulling high rocks it sideways.
    const twist = cross(sub(anchor.p, body.p), pull)
    body.spin = add(mul(body.spin, Math.exp(-1.6 * dt)), [twist[0] * .12, twist[1] * .034, twist[2] * .12])
  }

  private carry(world: World, body: Body, dt: number) {
    const { player, camera } = world
    const dir = forward(camera.yaw, camera.pitch)
    const reach = 3.3 + .8 * Math.max(...body.size)
    const goal = add(add(player.p, [0, 1.65, 0]), mul(dir, reach))
    goal[1] = Math.max(body.size[1] / 2 + .75, goal[1] + .58)
    const delta = sub(goal, body.p)
    const pull = limit(mul(delta, 7.5), 37)
    const response = 1 - Math.exp(-19 * dt)
    body.v = add(body.v, mul(sub(add(pull, player.v), body.v), response))
    body.spin = mul(body.spin, Math.exp(-5 * dt))
    player.tether = body.p
  }

  release(world: World, input?: Input) {
    const body = this.held?.body
    if (!body) return
    const { player, camera, physics } = world
    const launch = input && player.tool === 'tether' && body.kind !== 'train'
    player.tether = null
    this.held = null
    if (body.dead) return
    const dir = forward(camera.yaw, camera.pitch)
    if (launch) {
      const speed = add(mul(dir, 49), mul(player.v, .5))
      speed[1] += 5.5
      physics.release(body, speed, [dir[2] * 2.4, 1.5, -dir[0] * 2.4])
      player.kick = 1
      player.cooldown = .28
    } else if (!input && body.kind !== 'train') {
      // Pausing during the pull must not turn its momentum into a throw.
      body.v = limit(body.v, 3)
    }
    physics.events.push({
      type: 'release', p: body.p, dir, power: launch ? 1 : .25,
      material: body.kind === 'car' ? 'metal' : body.parts[0]?.mat,
      text: body.kind,
      body: launch && body.kind === 'car' && input.down.has('Mouse2') ? body : undefined,
    })
  }

  step(world: World, input: Input, dt: number) {
    const { player, physics } = world
    player.cooldown = Math.max(0, player.cooldown - dt)
    player.kick *= Math.exp(-13 * dt)
    player.firing = input.down.has('Mouse0') || input.pressed.has('Mouse0')
    if (!player.firing || player.tool !== 'tether') this.lostGrip = false
    const digit = tools.findIndex((_, i) => input.pressed.has('Digit' + (i + 1)))
    const wheel = (tools.indexOf(player.tool) + Math.sign(input.wheel) + tools.length) % tools.length
    const selected = tools[digit < 0 ? wheel : digit]
    if (selected !== player.tool) {
      player.tool = selected
      player.cooldown = 0
      physics.events.push({ type: 'switch', p: player.p, power: 1 })
    }
    this.advance(world, dt)
    this.trigger(world, input, dt)
    if (player.firing && !player.cooldown && !this.held && !this.lostGrip) {
      let hint: string | undefined
      if (selected === 'pulse') this.pulse(world)
      else if (selected === 'tag') {
        const hit = sight(world, 140)
        if (this.links.length === tagLimit) hint = 'Trigger the linked tags'
        else if (!hit) hint = 'Aim at a surface'
        else this.tag(world, hit)
      } else {
        hint = this.catchBody(world)
      }
      if (hint) {
        player.cooldown = .13
        if (input.pressed.has('Mouse0')) {
          physics.events.push({ type: 'hint', p: player.p, power: 1, text: hint })
        }
      }
    }
    if (this.held) {
      const { body } = this.held
      if (body.dead || !player.firing || selected !== 'tether') {
        // A broken object should not make the tether grab whatever was behind it.
        this.lostGrip = body.dead && player.firing
        this.release(world, input)
      } else if (body.kind === 'train') {
        this.tow(world, this.held, dt)
      } else {
        this.carry(world, body, dt)
      }
    }
  }
}
