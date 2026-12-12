import { cross, norm, sub } from '../math'
import type { V3 } from '../types'

// Coordinates span [-.5,.5]. The seventh element offsets the two caps of an
// elongated capsule. Keeping it in the mesh lets different lengths share a VAO.
export class Mesh {
  vertices: number[] = []
  indices: number[] = []

  point(p: V3, n: V3, cap = 0): number {
    return this.vertices.push(...p, ...n, cap) / 7 - 1
  }

  quad(a: number, b: number, c: number, d: number) {
    this.indices.push(a, b, c, a, c, d)
  }

  face(a: V3, b: V3, c: V3, d?: V3) {
    const n = norm(cross(sub(b, a), sub(c, a)))
    const i = this.point(a, n), j = this.point(b, n), k = this.point(c, n)
    if (d) this.quad(i, j, k, this.point(d, n))
    else this.indices.push(i, j, k)
  }
}

function prism(slope: boolean) {
  const mesh = new Mesh()
  const l = -0.5, h = 0.5
  const a: V3 = [l,l,l], b: V3 = [h,l,l], c: V3 = [h,l,h], d: V3 = [l,l,h]
  const e: V3 = [l,h,l], f: V3 = [h,h,l], g: V3 = [h,h,h], i: V3 = [l,h,h]
  mesh.face(a,b,c,d)
  mesh.face(d,c,g,i)
  if (slope) {
    mesh.face(a,d,i)
    mesh.face(b,g,c)
    mesh.face(a,i,g,b)
  } else {
    mesh.face(a,d,i,e)
    mesh.face(c,b,f,g)
    mesh.face(b,a,e,f)
    mesh.face(e,i,g,f)
  }
  return mesh
}

function column(segments: number, cone = false) {
  const mesh = new Mesh()
  const increment = 2 * Math.PI / segments
  const radius = 0.5
  if (segments === 8) {
    const corner = (i: number, y: number): V3 => {
      const t = (i - 0.5) * increment, r = radius / Math.cos(increment / 2)
      return [r * Math.sin(t), y, r * Math.cos(t)]
    }
    for (let i = 0; i < segments; i++) {
      const a = corner(i, -0.5), b = corner(i + 1, -0.5)
      const c = corner(i + 1, 0.5), d = corner(i, 0.5)
      mesh.face(a,b,c,d)
      mesh.face([0,-0.5,0],b,a)
      mesh.face([0,0.5,0],d,c)
    }
    return mesh
  }
  const bottom = mesh.point([0,-0.5,0], [0,-1,0])
  const top = mesh.point([0,0.5,0], [0,1,0])
  for (let i = 0; i < segments; i++) {
    const t = i * increment
    const x = Math.sin(t), z = Math.cos(t)
    const a: V3 = [radius*x, -0.5, radius*z]
    const b: V3 = [radius*x, 0.5, radius*z]
    const n: V3 = [x, cone ? 0.5 : 0, z]
    const previous = 2 + ((i + segments - 1) % segments) * 4
    const index = mesh.point(a, [0,-1,0])
    mesh.point(b, [0,1,0])
    mesh.point(a, n)
    mesh.point(cone ? [0,0.5,0] : b, n)
    mesh.indices.push(bottom, index, previous)
    if (!cone) mesh.indices.push(top, previous + 1, index + 1)
    if (cone) mesh.indices.push(previous + 2, index + 2, index + 3)
    else mesh.quad(previous + 2, index + 2, index + 3, previous + 3)
  }
  return mesh
}

// A sphere, a capsule and a rounded shell all use latitude rings. For the
// shell the implicit surface is x^4 + y^4 + z^4 = 1 and its gradient is cubic.
function rounded(longitudes: number, latitudes: number, form: 'sphere'|'capsule'|'shell') {
  const mesh = new Mesh()
  const cap = form === 'capsule'
  const root = (v: number) => form === 'shell' ? Math.sign(v) * Math.sqrt(Math.abs(v)) : v
  for (let row = 0; row <= latitudes + Number(cap); row++) {
    const upper = row > latitudes / 2
    const phi = Math.PI * ((row - Number(cap && upper)) / latitudes - 0.5)
    const r = root(Math.cos(phi)), y = root(Math.sin(phi))
    for (let col = 0; col < longitudes; col++) {
      const t = Math.PI * 2 * col / longitudes
      const x = r * root(Math.sin(t)), z = r * root(Math.cos(t))
      const n: V3 = form === 'shell' ? norm([x*x*x, y*y*y, z*z*z]) : [x,y,z]
      const i = mesh.point([x * 0.5, y * 0.5, z * 0.5], n, cap ? upper ? 1 : -1 : 0)
      if (row === 0) continue
      const next = col + 1 === longitudes ? i + 1 - longitudes : i + 1
      mesh.quad(i - longitudes, next - longitudes, next, i)
    }
  }
  return mesh
}

export function primitives() {
  return {
    box: prism(false),
    wedge: prism(true),
    cylinder: column(20),
    cone: column(20, true),
    octagon: column(8),
    sphere: rounded(20, 12, 'sphere'),
    capsule: rounded(16, 10, 'capsule'),
    shell: rounded(20, 14, 'shell'),
    ball: rounded(8, 6, 'sphere'),
    lens: rounded(8, 6, 'capsule'),
    cushion: rounded(8, 6, 'shell'),
  }
}
