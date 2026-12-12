import { add, euler, len, mix3, sub } from '../math'
import { part, type BodySpec, type Mat, type Part, type Physics, type Shape, type V3 } from '../types'

export const sidewalk = 0.135
export const yellow = 0xffc448
export const white = 0xf1eddb
export const iron = 0x34414b
export const halfTurn = Math.PI
export const rightAngle = Math.PI / 2
export const avenues = [-44, 0, 44]
export const streets = [-37, 7, 51]

/** Place a model drawn from ground level on its collision box. */
export function place(
  physics: Physics, base: V3, size: V3, parts: Part[],
  spec: Pick<BodySpec, 'kind' | 'hp' | 'mass'>, yaw = 0,
) {
  const center: V3 = [0, size[1] / 2, 0]
  for (const piece of parts) piece.p = sub(piece.p, center)
  physics.add({ ...spec, p: add(base, center), size, parts, q: euler(0, yaw, 0) })
}

/** Beam, cable or branch running between two points. */
export function beam(a: V3, b: V3, width: number, color: number, mat: Mat = 'metal', shape: Shape = 'box') {
  const d = sub(b, a)
  const q = euler(Math.atan2(Math.hypot(d[0], d[2]), d[1]), Math.atan2(d[0], d[2]), 0)
  return part(mix3(a, b, 0.5), [width, len(d), width], color, mat, { q, shape })
}
