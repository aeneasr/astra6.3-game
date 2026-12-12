import { add, axisAngle, clamp, cross, dot, euler, len, mul, norm, qmul, rotate, sub } from '../math'
import type { Frame, Mat, Part, Q4, Shape, V3 } from '../types'

export interface Joint {
  p: V3
  q: Q4
}

export function point(parent: Joint, offset: V3): V3 {
  return add(parent.p, rotate(parent.q, offset))
}

export function joint(parent: Joint, offset: V3, rotation?: Q4): Joint {
  return { p: point(parent, offset), q: rotation ? qmul(parent.q, rotation) : parent.q }
}

// A bone is modelled from the upper joint along local -Y. Preserve the twist
// about Y from the parent so that the creases and straps follow the limb.
export function bone(a: V3, b: V3, parent: Q4): Joint {
  const up = rotate(parent, [0, 1, 0])
  const dir = norm(sub(a, b))
  const axis = cross(up, dir)
  const d = dot(up, dir)
  const turn = d < -0.99999
    ? axisAngle(rotate(parent, [1, 0, 0]), Math.PI)
    : axisAngle(axis, Math.atan2(len(axis), d))
  return { p: a, q: qmul(turn, parent) }
}

// Two bone inverse kinematics. Project the preferred bend direction onto the
// plane perpendicular to the line from shoulder to wrist (or hip to ankle).
export function bend(a: V3, b: V3, pole: V3, upper: number, lower: number): V3 {
  const span = sub(b, a)
  const dir = norm(span)
  const d = clamp(len(span), Math.abs(upper - lower) + 0.001, upper + lower - 0.001)
  const along = (upper * upper - lower * lower + d * d) / (2 * d)
  const height = Math.sqrt(Math.max(0, upper * upper - along * along))
  const outward = norm(sub(pole, mul(dir, dot(pole, dir))))
  return add(a, add(mul(dir, along), mul(outward, height)))
}

export type Finish = [color: number, material: Mat, glow?: number]
export const navy: Finish = [0x182737, 'fabric']
export const slate: Finish = [0x354956, 'fabric']
export const webbing: Finish = [0x151d27, 'fabric']
export const rubber: Finish = [0x121921, 'rubber']
export const grip: Finish = [0x293943, 'rubber']
export const alloy: Finish = [0x526372, 'metal']
export const steel: Finish = [0xb2c5cb, 'metal']
export const brass: Finish = [0xe89939, 'metal']
export const ceramic: Finish = [0xeee9d9, 'paint']
export const orange: Finish = [0xff5d19, 'paint']
export const beacon: Finish = [0x28edf9, 'glow', 0.65]
export const reflector: Finish = [0xf8f2bf, 'paint', 0.22]
export const jacket: Finish = [0xee3d16, 'fabric']
export const trim: Finish = [0xaf260f, 'fabric']

// Author rigid assemblies once, in millimetres. Only their joint transforms
// change at runtime. All poses and renderer instances use metres.
export class Model {
  private readonly parts: Part[] = []

  add(shape: Shape, [color, mat, glow]: Finish, p: V3, size: V3, rotation?: V3, label?: string) {
    this.parts.push({
      shape, color, mat, glow, p: mul(p, 0.001), size: mul(size, 0.001),
      q: rotation && euler(...rotation), label,
    })
  }

  draw(frame: Frame, parent: Joint) {
    for (const part of this.parts) {
      frame.parts.push({
        ...part, p: point(parent, part.p), q: part.q ? qmul(parent.q, part.q) : parent.q,
      })
    }
  }
}
