import { add, cross, dot, forward, mul, norm } from '../math'
import type { Camera, V3 } from '../types'

export const NEAR = 0.05, FAR = 450
export const SUN = norm([-0.65, 0.72, -0.73])
export const SKY_RADIUS = 34
const horizontal = norm(cross([0,1,0], SUN))
const vertical = cross(SUN, horizontal)

export class ShadowView {
  private readonly matrix = new Float32Array(16)
  constructor(readonly radius: number, readonly resolution: number) {
    for (let i = 0; i < 3; i++) {
      this.matrix[4*i] = horizontal[i] / radius
      this.matrix[4*i + 1] = vertical[i] / radius
      this.matrix[4*i + 2] = -SUN[i] / 180
    }
    this.matrix[15] = 1
  }

  focus(point: V3) {
    // Snap to the texel grid so shadows remain stable when the camera moves.
    const scale = this.resolution / (2 * this.radius)
    this.matrix[12] = -2 * Math.round(dot(horizontal, point) * scale) / this.resolution
    this.matrix[13] = -2 * Math.round(dot(vertical, point) * scale) / this.resolution
    return this.matrix
  }

  contains(x: number, y: number, z: number, r: number) {
    const m = this.matrix, edge = 1 + r / this.radius
    return Math.abs(x*m[0] + y*m[4] + z*m[8] + m[12]) <= edge
      && Math.abs(x*m[1] + y*m[5] + z*m[9] + m[13]) <= edge
  }
}

// The vertical projection measures overhead cover in a small area around
// the player. Keep its axes parallel to the street grid.
export function overhead(point: V3, side: number) {
  const scale = 1 / SKY_RADIUS
  const snap = (x: number) => 2 * Math.round(x * scale * side / 2) / side
  return new Float32Array([
    scale,0,0,0, 0,0,-1/128,0, 0,-scale,0,0, -snap(point[0]),snap(point[2]),0,1,
  ])
}

export function view(camera: Camera, width: number, height: number) {
  const { p, yaw, pitch, roll, fov } = camera
  const f = forward(yaw, pitch)
  const base: V3 = [Math.cos(yaw), 0, Math.sin(yaw)]
  const r = add(mul(base, Math.cos(roll)), mul(cross(f, base), Math.sin(roll)))
  const u = cross(r, f)
  const sy = Math.tan(0.5 * fov), sx = sy * width / height
  const a = (FAR + NEAR) / (FAR - NEAR), b = -2 * FAR * NEAR / (FAR - NEAR)
  const vp = new Float32Array([
    r[0]/sx, u[0]/sy, a*f[0], f[0],
    r[1]/sx, u[1]/sy, a*f[1], f[1],
    r[2]/sx, u[2]/sy, a*f[2], f[2],
    -dot(p,r)/sx, -dot(p,u)/sy, b-a*dot(p,f), -dot(p,f),
  ])
  return {
    p, f, u, r, sx, sy, vp,
    rx: Math.hypot(sx, 1), ry: Math.hypot(sy, 1),
    pixel: 2 * sy / height, focus: add(p, mul(f, 11)),
  }
}

export type View = ReturnType<typeof view>
