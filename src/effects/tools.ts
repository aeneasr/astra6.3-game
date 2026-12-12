import { emitter } from '../hero'
import { bone } from '../hero/rig'
import { add, clamp, cross, dist, IDENTITY, mix3, mul, norm, rng, sub } from '../math'
import { part, type Body, type Frame, type V3, type World } from '../types'
import type { Particles } from './particles'

const ion = 0x42eefc
const amber = 0xffb13c
const violet = 0xb686ff

function segment(frame: Frame, a: V3, b: V3, width: number, color: number, glow: number) {
  const length = dist(a, b)
  if (length < 0.001) return
  const q = bone(a, b, IDENTITY).q
  frame.parts.push(part(mix3(a, b, 0.5), [width, length + width * 0.2, width],
    color, 'glow', { q, glow }))
}

// Pull the luminous part of the contact towards the viewer. Otherwise a soft
// particle centered on the tagged surface would fade out at the depth plane.
function marker(frame: Frame, eye: V3, p: V3, color: number, size: number, beat: number) {
  const position = add(p, mul(norm(sub(eye, p)), size * 0.29))
  frame.sprites.push(
    { kind: 'light', p: position, color, size: size * 1.8, alpha: 0.9 + 0.7 * beat },
    { kind: 'ring', p: position, color, size: size * (0.86 + beat * 0.14), alpha: 1.4 },
  )
}

function grapple(world: World, frame: Frame, start: V3, end: V3) {
  const length = dist(start, end)
  const segments = clamp(Math.ceil(length * 0.8), 8, 24)
  const sag = Math.min(0.42, length * 0.009)
  let a = start
  for (let i = 1; i <= segments; i++) {
    const t = i / segments
    const b = mix3(start, end, t)
    b[1] -= 4 * t * (1 - t) * sag
    const width = 0.024 + t * Math.min(0.055, length * 0.0018)
    segment(frame, a, b, width, 0xde5e21, 0.24)
    const band = (world.time * 3.8 + i * 0.5) % 1
    segment(frame, mix3(a, b, band * 0.63), mix3(a, b, band * 0.63 + 0.34), width * 1.34, amber, 0.85)
    a = b
  }
  marker(frame, world.camera.p, end, amber, 0.47 + length * 0.017, 0.7)
}

function tether(world: World, frame: Frame, end: V3, towing: boolean) {
  const start = emitter(world)
  const axis = norm(sub(end, start))
  const side = norm(cross(axis, Math.abs(axis[1]) < 0.95 ? [0, 1, 0] : [1, 0, 0]))
  const up = cross(side, axis)
  const length = dist(start, end)
  const segments = clamp(Math.ceil(length * 3), 18, 38)
  const width = clamp(length * 0.002, 0.015, 0.042) * (towing ? 1.4 : 1)
  const slack = towing ? clamp(1 - length * 0.036, 0.24, 0.85) : 1
  segment(frame, start, end, width, 0xe9ddff, 2.8)
  for (let j = 0; j < 2; j++) {
    let a = start
    for (let i = 1; i <= segments; i++) {
      const t = i / segments
      const phase = t * 15 + world.time * 18 + j * Math.PI
      const bend = Math.sin(i * 19.7 + world.time * 33)
      const radius = Math.sin(Math.PI * t) * (0.13 + 0.056 * bend) * clamp(length * 0.18, 0, 2.6) * slack
      const radial = add(mul(side, Math.sin(phase)), mul(up, Math.cos(phase + bend * 0.56)))
      const b = add(mix3(start, end, t), mul(radial, radius))
      segment(frame, a, b, width * 0.7, 0x9f4cff, 1.5)
      if (i % 3 === 0) frame.sprites.push({ kind: 'light', p: b, size: 0.54, alpha: 0.32, color: violet })
      a = b
    }
  }
  frame.sprites.push({ kind: 'light', p: start, size: 0.65, alpha: 0.42, color: violet })
  frame.lights.push({ p: end, color: violet, radius: 4.2, power: 3.3 })
  if (towing) marker(frame, world.camera.p, end, violet, 0.54 + length * 0.024, 1 - slack)
}

export class ToolEffects {
  tow?: Body
  private random = rng(44274)
  private launches = new WeakMap<V3, V3>()
  private lastHook: V3 | null = null
  private tagShot: { p: V3, start: V3, time: number } | null = null

  step(world: World, fx: Particles) {
    for (const { type, p, dir, power, body } of world.physics.events) {
      if (type === 'pulse') {
        fx.wave('light', p, 0.88, 0.11, ion, 0.68)
        fx.wave('ring', p, 0.61, 0.16, ion, 0.84)
        fx.light(p, 2.65, 0.16, ion, 3.65)
      }
      if (type === 'tag') {
        this.tagShot = { p: world.tags.at(-1) ?? p, start: emitter(world), time: world.time }
      }
      if (type === 'tether') this.tow = body?.kind === 'train' ? body : undefined
      if (type === 'tag' || type === 'trigger' || type === 'tether' || type === 'release') {
        const color = type === 'tag' || type === 'trigger' ? amber : violet
        const send = type === 'release' && power > 0.5
        fx.wave('ring', p, send ? 4.6 : 1.4, 0.28, color, 0.91)
        fx.light(p, send ? 5 : 2.8, 0.28, color, 2.7)
        for (let i = 0; i < (send ? 24 : 9); i++) {
          const velocity: V3 = [this.random() * 7 - 3.5, this.random() * 7 - 2, this.random() * 7 - 3.5]
          const v = dir ? add(velocity, mul(dir, send ? 20 + this.random() * 21 : 4)) : velocity
          fx.spark(p, v, 0.075, 0.16 + this.random() * 0.26, color, 5)
        }
      }
    }

    if (!world.player.tether) this.tow = undefined
    const hook = world.player.grapple
    if (hook && this.lastHook !== hook) {
      fx.wave('ring', hook, 1.9, 0.26, amber, 1.6)
      fx.light(hook, 2.2, 0.22, amber, 1.9)
    }
    this.lastHook = hook
    for (const p of world.projectiles) {
      if (!this.launches.has(p)) this.launches.set(p, [...p])
      else {
        const v: V3 = [this.random() * 4 - 2, this.random() * 4 - 2, this.random() * 4 - 2]
        fx.spark(p, v, 0.096, 0.18, ion, 0, 0.65)
      }
    }
  }

  draw(world: World, frame: Frame) {
    const { camera, player, time } = world
    if (player.grapple && frame.grappleOrigin) grapple(world, frame, frame.grappleOrigin, player.grapple)
    if (player.tether) tether(world, frame, player.tether, !!this.tow)
    if (this.tagShot && time - this.tagShot.time < 0.112) {
      const width = 0.042 * (1 - (time - this.tagShot.time) / 0.112)
      segment(frame, this.tagShot.start, this.tagShot.p, width, amber, 2.4)
    }
    for (const p of world.tags) {
      const beat = 0.5 + 0.5 * Math.sin(time * 8.6)
      const size = clamp(dist(p, camera.p) * 0.05, 0.48, 2.2)
      frame.parts.push(part(p, [0.19, 0.19, 0.19], 0xff8024, 'glow', { shape: 'sphere', glow: 1.9 }))
      marker(frame, camera.p, p, amber, size, beat)
    }
    for (const p of world.projectiles) {
      const start = this.launches.get(p)
      if (!start) continue
      const dir = norm(sub(p, start))
      const trail = Math.min(5.2, dist(start, p))
      const radius = clamp(dist(p, camera.p) * 0.0026, 0.108, 0.25)
      const head = add(p, mul(dir, -Math.min(0.75, trail)))
      segment(frame, p, head, radius, 0xeaffff, 4)
      segment(frame, head, add(p, mul(dir, -trail)), radius * 0.39, ion, 2.4)
      frame.sprites.push(
        { kind: 'light', p, size: radius * 13, alpha: 1.42, color: ion },
        { kind: 'ring', p: head, size: radius * 6.7, alpha: 0.64, color: ion },
      )
      frame.lights.push({ p, radius: 4.8, power: 4.8, color: ion })
    }
  }
}
