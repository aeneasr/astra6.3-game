import { airframe, bellyLight, blade, mainHub, searchPivot, tailBlade, tailHub, tipLight } from './aircrew/model'
import { blades, shaftSpeed } from './aircrew/rotor'
import { joint, point, type Joint } from './hero/rig'
import { euler } from './math'
import { part, type Frame, type Part, type Q4, type V3 } from './types'

export { podParts } from './aircrew/model'

function place(frame: Frame, parent: Joint, pieces: Part[]) {
  for (const piece of pieces) frame.parts.push({ ...piece, ...joint(parent, piece.p, piece.q) })
}

function beacon(frame: Frame, p: V3, phase: number) {
  const pulse = Math.max(0, Math.cos(phase)) ** 16
  frame.parts.push(part(p, [.202, .18, .202], 0xff2415, 'glow', { shape: 'sphere', glow: .28 + pulse*6 }))
  frame.sprites.push({ p, kind: 'light', color: 0xff3820, alpha: pulse*.86, size: 2.45 })
}

export function drawHelicopter(frame: Frame, p: V3, q: Q4, time: number) {
  const body = { p, q }
  place(frame, body, airframe)
  const spin = time * shaftSpeed
  for (let i = 0; i < blades; i++) {
    const angle = 2*Math.PI*i / blades
    place(frame, joint(body, mainHub, euler(0, spin + angle, 0)), blade)
    place(frame, joint(body, tailHub, euler(spin*4.12 + angle, 0, 0)), tailBlade)
  }
  beacon(frame, point(body, tipLight), time*5.8)
  beacon(frame, point(body, bellyLight), time*5.8 + Math.PI)

  // The gimbal makes a narrow sweep across the load below the nose.
  const lamp = joint(body, searchPivot, euler(-.186, 0, .13*Math.sin(time*1.35)))
  const white = 0xfff5dd
  frame.parts.push(
    part(point(lamp, [0, -.16, 0]), [.54, .23, .54], 0x889da7, 'metal', { q: lamp.q, shape: 'cylinder' }),
    part(point(lamp, [0, -.28, 0]), [.445, .024, .445], white, 'glow', { q: lamp.q, shape: 'cylinder', glow: 5 }),
  )
  frame.sprites.push({ p: point(lamp, [0, -.32, 0]), kind: 'light', color: white, size: 2.1, alpha: .36 })
  for (let i = 1; i <= 8; i++) {
    const distance = .29 + .19*i
    frame.sprites.push({
      p: point(lamp, [0, -distance, 0]), kind: 'light', color: white,
      size: .75 + distance*.46, alpha: .042*(1 - i/9),
    })
  }
}
