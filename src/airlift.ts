import { drawHelicopter, podParts } from './aircrew'
import { drawRig, liftingEye, radius } from './airlift/markers'
import { add, axisAngle, clamp, dist, euler, IDENTITY, lerp, mix3, mul, norm, qmul, rotate, sub } from './math'
import { floodHeight } from './transit/water'
import type { AirliftState, Body, Frame, Input, Q4, V3, World } from './types'

export const airliftTiming = { approach: 3, descent: 2.5, latch: .48, hoist: 3.3, departure: 6 }
const { approach, descent, latch, hoist, departure } = airliftTiming
const west = -43
const tideStreet = -37
const up: V3 = [0, 1, 0]
const directions: V3[] = [up, [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]

function ease(t: number) {
  const u = clamp(t, 0, 1)
  return u * u * (3 - 2 * u)
}

function substantial(b: Body) {
  return b.solid && (b.kind !== 'rubble' || b.mass >= 85)
}

/** Search inside the two intersections. Keep the rotor clear of both rows
 * of buildings even if a collapse has filled the original pickup zone. */
function site(world: World, center: number, width: number): V3 {
  let best: V3 = [center, 0, tideStreet]
  let score = Infinity
  for (const dx of [0, -3, 3, -6, 6, -9, 9]) {
    for (const dz of [0, 1.65, -1.65]) {
      const x = center + dx, z = tideStreet + dz
      const solids = world.physics.query([x, 7.3, z], [width, 14, width]).filter(substantial)
      const cost = solids.length * 3 + Math.abs(dx) * .22 + Math.abs(dz)
      if (cost >= score) continue
      const floor = world.physics.ray([x, 32, z], [0, -1, 0], 32, substantial)?.p[1] ?? 0
      if (cost + floor * 3 >= score) continue
      score = cost + floor * 3
      best = [x, floor, z]
      if (!score) return best
    }
  }
  return best
}

function deploy(world: World) {
  const [x, y, z] = site(world, west, 4)
  const height = Math.max(y, floodHeight(world, x, z))
  const pod = world.physics.add({
    p: [x, height + 1.92, z], size: [2.4, 1.8, 1.8], q: euler(0, .28, 0),
    kind: 'prop', tag: 'airlift', parts: podParts(), mass: 850, hp: 1e6,
  })
  world.physics.release(pod)
  return pod
}

function buried(world: World, pod: Body) {
  if (world.player.tether === pod.p || Math.hypot(...pod.v) > 2.4) return false
  let blocked = 0
  for (const dir of directions) {
    if (world.physics.ray(pod.p, dir, 3.4, b => b !== pod && substantial(b))) blocked++
  }
  return blocked >= 4
}

function blendRotation(from: Q4, to: Q4, t: number): Q4 {
  const sign = from.reduce((dot, v, i) => dot + v * to[i], 0) < 0 ? -1 : 1
  const q = from.map((v, i) => lerp(v, to[i] * sign, t))
  const length = Math.hypot(...q)
  return [q[0] / length, q[1] / length, q[2] / length, q[3] / length]
}

function cableTilt(axis: V3) {
  return axisAngle([-axis[2], 0, axis[0]], Math.acos(clamp(-axis[1], -1, 1)))
}

export class Airlift {
  private ground = 0
  private check = 0
  private blocked = 0
  private attitude: Q4 = [0, 0, 0, 1]
  private winch: V3 = [0, 0, 0]
  private hook: V3 = [0, 0, 0]
  private velocity: V3 = [0, 0, 0]
  private lineLength = 0

  constructor(private readonly world: World) {}

  private start() {
    const target = site(this.world, 0, 9)
    this.ground = target[1]
    this.blocked = this.check = 0
    const job: AirliftState = {
      phase: 'inbound', elapsed: 0, pod: deploy(this.world), target, helicopter: add(target, [98, 36, 0]),
    }
    this.world.airlift = job
    this.enter(job, 'inbound')
  }

  private enter(job: AirliftState, phase: AirliftState['phase']) {
    job.phase = phase
    job.elapsed = 0
    const p = phase === 'hoist' ? job.pod.p : job.helicopter
    this.world.physics.events.push({ type: 'airlift', text: phase, p: [...p], power: 1 })
  }

  private finish(job: AirliftState, success: boolean) {
    const { physics, player } = this.world
    physics.remove(job.pod)
    this.world.airlift = null
    if (success) physics.events.push({ type: 'airlift', text: 'success', p: [...player.p], power: 2 })
    else physics.events.push({ type: 'message', text: 'Airlift cancelled', p: [...player.p], power: 1 })
  }

  private fly(job: AirliftState) {
    const { time } = this.world
    const { target, phase } = job
    const arrive = phase === 'inbound' ? clamp(job.elapsed / (approach + 1.7), 0, 1) : 1
    const incoming = (1 - arrive) ** 2 * (1 + arrive * .65)
    const depart = phase === 'depart' ? job.elapsed / departure : 0
    const outgoing = depart * depart
    // Bank across the waterfront only after clearing the eastern buildings.
    const offshore = ease((depart - .64) / .56)
    const turn = phase === 'hoist' ? ease(job.elapsed / hoist) : phase === 'depart' ? 1 : 0
    const bank = Math.sin(Math.PI * turn)
    job.helicopter = add(target, [
      98 * incoming + 168 * outgoing + .43 * Math.sin(time * 1.23),
      13.78 + 22 * incoming + 28 * outgoing + .29 * Math.sin(time * 1.86),
      21 * offshore + .36 * Math.sin(time * .98),
    ])
    const pitch = .025 * Math.sin(time) + .13 * Math.sin(arrive * Math.PI) - .16 * ease(depart * 3)
    const yaw = Math.PI * (.5 - turn) - .21 * ease((depart - .57) * 4)
    this.attitude = euler(pitch, yaw, .16 * bank + .03 * Math.cos(time * 1.37))
    this.winch = add(job.helicopter, rotate(this.attitude, [0, -1.62, 0]))
    const lower = phase === 'inbound' ? ease((job.elapsed - approach) / descent) : 1
    const tip = add(target, [.32 * Math.sin(2.6 * time), 2.6 + .22 * Math.cos(time * 2), .33 * Math.cos(1.7 * time)])
    this.hook = mix3(add(this.winch, [0, -.38, 0]), tip, lower)
  }

  private collect(job: AirliftState) {
    const { physics } = this.world
    const { pod } = job
    this.velocity = mul(pod.v, .1)
    this.lineLength = 0
    // Drop the solver body and its tether. The winch now carries the same model.
    physics.remove(pod)
    job.pod = physics.add({
      kind: 'decor', kinematic: true, p: [...pod.p], q: [...pod.q], size: pod.size, parts: pod.parts,
    })
  }

  private cargo(job: AirliftState, dt: number) {
    const { pod, target } = job
    const [x, y, z] = pod.p
    if (Math.hypot(x - target[0], z - target[2]) <= radius && y >= -.1 && y < target[1] + 7.5) {
      this.collect(job)
      return
    }
    this.check -= dt
    if (this.check <= 0) {
      this.check = .42
      this.blocked = buried(this.world, pod) ? this.blocked + 1 : 0
    }
    if (pod.dead || Math.abs(x) > 74 || Math.abs(z) > 76 || y < -2 || this.blocked >= 6) {
      this.world.physics.remove(pod)
      job.pod = deploy(this.world)
      this.blocked = 0
      this.world.physics.events.push({ type: 'message', p: [...job.pod.p], text: 'Pod returned to Tide Street', power: 1 })
    }
  }

  private lift(job: AirliftState, previousWinch: V3, dt: number) {
    const { pod } = job
    const air = job.phase === 'depart'
    if (job.phase === 'inbound' || (!air && job.elapsed < latch)) {
      this.velocity[1] -= 16 * dt
      this.velocity = mul(this.velocity, Math.exp(-7 * dt))
      pod.p = add(pod.p, mul(this.velocity, dt))
      pod.p[1] = Math.max(pod.p[1], job.target[1] + .58)
      const alignment = job.phase === 'hoist' ? cableTilt(norm(sub(pod.p, this.winch))) : IDENTITY
      pod.q = blendRotation(pod.q, alignment, 1 - Math.exp(-8 * dt))
      if (job.phase === 'hoist') {
        this.hook = mix3(this.hook, liftingEye(pod), ease(job.elapsed / latch))
      }
      return
    }
    // A shortening line constrains the load. Aircraft acceleration produces
    // real swing, which decays under drag as the pilot levels out.
    if (!this.lineLength) this.lineLength = dist(this.winch, pod.p)
    const fraction = air ? 1 : ease((job.elapsed - latch) / (hoist - latch))
    const length = lerp(this.lineLength, 5.32, fraction)
    this.velocity[1] -= 16 * dt
    const old = pod.p
    const drop = sub(add(old, mul(this.velocity, dt)), this.winch)
    const axis = norm(drop)
    pod.p = add(this.winch, mul(axis, Math.min(length, Math.hypot(...drop))))
    pod.p[1] = Math.max(pod.p[1], job.target[1] + .58)
    // Damp motion relative to the aircraft. World-space drag alone can
    // swing the load up towards the tail rotor as the aircraft gains speed.
    const motion = mix3(sub(this.winch, previousWinch), sub(pod.p, old), Math.exp(-1.22 * dt))
    this.velocity = mul(motion, 1 / dt)
    pod.q = qmul(cableTilt(axis), euler(0, fraction * .37, 0))
    this.hook = liftingEye(pod)
  }

  step(input: Input, dt: number) {
    if (!this.world.complete) return
    if (input.pressed.has('KeyB')) {
      if (this.world.airlift) return this.finish(this.world.airlift, false)
      this.start()
    }
    const job = this.world.airlift
    if (!job) return
    job.elapsed += dt
    if (job.phase === 'inbound' && job.elapsed >= approach + descent) this.enter(job, 'ready')
    if (job.phase === 'hoist' && job.elapsed >= hoist) this.enter(job, 'depart')
    if (job.phase === 'depart' && job.elapsed >= departure) return this.finish(job, true)
    job.target[1] = Math.max(this.ground, floodHeight(this.world, job.target[0], job.target[2]))
    const previousWinch = this.winch
    this.fly(job)
    if (job.pod.dynamic) this.cargo(job, dt)
    if (job.pod.kinematic) {
      if (job.phase === 'ready') this.enter(job, 'hoist')
      this.lift(job, previousWinch, dt)
    }
  }

  draw(frame: Frame) {
    const job = this.world.airlift
    if (!job) return
    drawHelicopter(frame, job.helicopter, this.attitude, this.world.time)
    drawRig(this.world, frame, job, this.winch, this.hook)
  }
}
