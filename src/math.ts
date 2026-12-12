export type V3 = [number, number, number]
export type Q4 = [number, number, number, number]
export const IDENTITY: Q4 = [0, 0, 0, 1]

export function clamp(x: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, x))
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function add(a: V3, b: V3): V3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

export function sub(a: V3, b: V3): V3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

export function mul(a: V3, scalar: number): V3 {
  return [a[0] * scalar, a[1] * scalar, a[2] * scalar]
}

export function dot(a: V3, b: V3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

export function cross(a: V3, b: V3): V3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ]
}

export function len(a: V3): number {
  return Math.sqrt(dot(a, a))
}

export function norm(a: V3): V3 {
  const length = len(a)
  return length > 0 ? mul(a, 1 / length) : [0, 0, 0]
}

export function dist(a: V3, b: V3): number {
  return len(sub(a, b))
}

export function mix3(a: V3, b: V3, t: number): V3 {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
}

/** Reproducible Mulberry32 stream in [0, 1). */
export function rng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let n = Math.imul(seed ^ (seed >>> 15), seed | 1)
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
}

export function axisAngle(axis: V3, radians: number): Q4 {
  const length = len(axis)
  if (length === 0) return [...IDENTITY]
  const s = Math.sin(radians / 2) / length
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(radians / 2)]
}

/** Right-handed rotations composed in Y * X * Z order. */
export function euler(rx: number, ry: number, rz: number): Q4 {
  const sx = Math.sin(rx / 2), cx = Math.cos(rx / 2)
  const sy = Math.sin(ry / 2), cy = Math.cos(ry / 2)
  const sz = Math.sin(rz / 2), cz = Math.cos(rz / 2)
  return [
    cy * sx * cz + sy * cx * sz,
    sy * cx * cz - cy * sx * sz,
    cy * cx * sz - sy * sx * cz,
    cy * cx * cz + sy * sx * sz,
  ]
}

export function qmul(a: Q4, b: Q4): Q4 {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ]
}

/** Rotations use unit quaternions in xyzw order. */
export function rotate(q: Q4, v: V3): V3 {
  const tx = 2 * (q[1] * v[2] - q[2] * v[1])
  const ty = 2 * (q[2] * v[0] - q[0] * v[2])
  const tz = 2 * (q[0] * v[1] - q[1] * v[0])
  return [
    v[0] + q[3] * tx + q[1] * tz - q[2] * ty,
    v[1] + q[3] * ty + q[2] * tx - q[0] * tz,
    v[2] + q[3] * tz + q[0] * ty - q[1] * tx,
  ]
}

export function inverse(q: Q4): Q4 {
  return [-q[0], -q[1], -q[2], q[3]]
}

/** Camera yaw increases to the right. North is -Z. */
export function forward(yaw: number, pitch: number): V3 {
  const flat = Math.cos(pitch)
  return [Math.sin(yaw) * flat, Math.sin(pitch), -Math.cos(yaw) * flat]
}
