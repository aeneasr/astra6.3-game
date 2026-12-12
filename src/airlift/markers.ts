import { add, dist, euler, mix3, rotate } from '../math'
import { beam } from '../streets/model'
import { part, type AirliftState, type Body, type Frame, type V3, type World } from '../types'

export const radius = 5.2
const cyan = 0x31ffe3
const gold = 0xffb52a
const circle = Math.PI * 2

function pad(frame: Frame, target: V3, scale: number, time: number) {
  const [x, y, z] = target
  for (let i = 0; i < 64; i++) {
    const angle = circle * i / 64
    const dx = Math.sin(angle), dz = Math.cos(angle)
    const a = radius * scale
    const q = euler(0, angle, 0)
    const pulse = .5 + .5 * Math.cos(3 * angle - time * 3.4)
    const p: V3 = [x + a * dx, y + .14, z + a * dz]
    frame.parts.push(part(p, [.515 * scale, .105, .21], cyan, 'glow', { q, glow: .65 + .66 * pulse }))
    if (i % 4 === 0) {
      frame.parts.push(part([x + (a - .55) * dx, y + .14, z + (a - .55) * dz],
        [.2, .085, .38], 0xbcffef, 'glow', { q, glow: .92 }))
    }
    if (i % 8 === 0) {
      const height = (.42 + pulse * .53) * scale
      frame.parts.push(part(add(p, [0, height * .5, 0]), [.13, height, .13], cyan, 'glow', { q }))
      frame.sprites.push({ kind: 'light', p: add(p, [0, height, 0]), size: 2.2 * scale, alpha: .8, color: cyan })
    }
  }
  for (const angle of [0, Math.PI / 2]) {
    frame.parts.push(part([x, y + .13, z], [2.4 * scale, .084, .32], cyan, 'glow', { q: euler(0, angle, 0) }))
  }
  frame.lights.push({ p: [x, y + 1.8, z], color: cyan, radius: 8, power: 2.5 * scale })
  frame.sprites.push({ kind: 'ripple', p: [x, y + .13, z], size: 12.9 * scale, color: cyan, alpha: .63 })
}

export function liftingEye(pod: Body) {
  return add(pod.p, rotate(pod.q, [0, .95, 0]))
}

export function drawRig(world: World, frame: Frame, job: AirliftState, winch: V3, hook: V3) {
  const { pod, target, phase, elapsed } = job
  const scale = phase === 'depart' ? 0 : phase === 'hoist' ? 1 - elapsed * .66 : 1
  if (scale > .11) pad(frame, target, scale, world.time)
  frame.parts.push(
    beam(winch, hook, .061, 0x172b38, 'metal', 'octagon'),
    beam(mix3(winch, hook, .86), hook, .075, gold, 'paint', 'octagon'),
    part(hook, [.31, .45, .31], 0x202f39, 'metal', { shape: 'octagon' }),
    part(hook, [.345, .17, .345], gold, 'paint', { shape: 'octagon' }),
    part(add(hook, [0, -.19, 0]), [.38, .08, .38], cyan, 'glow', { shape: 'cylinder', glow: 1.5 }),
  )
  const length = dist(winch, hook)
  for (let h = 2; h < length - .4; h += 2) {
    const band = beam(mix3(hook, winch, h / length), mix3(hook, winch, (h + .36) / length),
      .097, 0xffc549, 'glow', 'octagon')
    band.glow = .42
    frame.parts.push(band)
  }
  frame.sprites.push({ kind: 'light', p: hook, size: 1.1, alpha: .8, color: cyan })
  if (phase === 'hoist') {
    // The pilot's magnetic tether catches a moving load before the hook
    // reaches the eye. Both endpoints coincide once the cable takes over.
    const eye = liftingEye(pod)
    if (dist(eye, hook) > .05) {
      const link = beam(hook, eye, .064, cyan, 'glow', 'octagon')
      link.glow = 1.45
      frame.parts.push(link)
      frame.sprites.push(
        { kind: 'light', p: eye, size: 1.53, alpha: .7, color: cyan },
        { kind: 'spark', p: mix3(eye, hook, elapsed * 6 % 1), size: .41, alpha: .95, color: 0xf2fffe },
      )
    }
  }
  if (pod.dynamic) {
    const p = add(pod.p, [0, .64, 0])
    frame.sprites.push({ kind: 'light', p, size: 2.9, color: gold, alpha: .38 + .18 * Math.sin(world.time * 5) })
    frame.lights.push({ p, color: gold, radius: 3.58, power: 2.65 })
  }
}
