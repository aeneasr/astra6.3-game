import { add, clamp, dist, IDENTITY, qmul, rotate } from '../math'
import type { Body, Frame, Part, Shape, V3, World } from '../types'
import { aircraftMeshes } from '../aircrew/meshes'
import { streetMeshes } from '../streets/meshes'
import { primitives, type Mesh } from './geometry'
import { materials } from './materialIds'
import type { Labels } from './labels'
import { FAR, NEAR, SKY_RADIUS, type ShadowView, type View } from './view'

type MeshName = Shape | 'ball' | 'lens' | 'cushion'
const lod: Record<MeshName, MeshName> = {
  box: 'box', wedge: 'wedge', cylinder: 'octagon', cone: 'cone', octagon: 'octagon',
  sphere: 'ball', capsule: 'lens', shell: 'cushion', ball: 'ball', lens: 'lens',
  spray: 'ball', coachwork: 'box', cushion: 'cushion', fuselage: 'fuselage', canopy: 'canopy',
}
const names = Object.keys(lod) as MeshName[]
const shapes = Object.fromEntries(names.map((name, i) => [name, i])) as Record<MeshName, number>
const coarse = names.map(name => shapes[lod[name]])
const STRIDE = 16, RECORD = STRIDE + 3
const GROUP = 256

function geometry(gl: WebGL2RenderingContext, mesh: Mesh, software: boolean) {
  const vertices = gl.createBuffer()!, elements = gl.createBuffer()!
  gl.bindBuffer(gl.ARRAY_BUFFER, vertices)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements)
  if (software) {
    // Software rasterizers expand every instance into a separate draw. Repeat
    // the unit mesh instead, looking up each transform in a 16 KiB block.
    const n = mesh.vertices.length / 7
    const points = new Float32Array(n * 8 * GROUP)
    const indices = new Uint32Array(mesh.indices.length * GROUP)
    for (let k=0; k<GROUP; k++) {
      for (let i=0; i<n; i++) {
        const offset = (k*n+i)*8
        for (let j=0; j<7; j++) points[offset+j] = mesh.vertices[i*7+j]
        points[offset+7] = k + 1
      }
      for (let j=0; j<mesh.indices.length; j++) {
        indices[k*mesh.indices.length+j] = mesh.indices[j] + k*n
      }
    }
    gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  } else {
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(mesh.vertices), gl.STATIC_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(mesh.indices), gl.STATIC_DRAW)
  }
  return { vertices, elements, software, count: mesh.indices.length }
}

class Batch {
  private readonly vao: WebGLVertexArrayObject
  private readonly buffer: WebGLBuffer
  private data = new Float32Array(STRIDE * GROUP)
  private cursor = 0

  constructor(gl: WebGL2RenderingContext, private mesh: ReturnType<typeof geometry>) {
    this.vao = gl.createVertexArray()!
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.elements)
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.vertices)
    gl.enableVertexAttribArray(0)
    gl.enableVertexAttribArray(1)
    const stride = mesh.software ? 32 : 28
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, stride, 0)
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, stride, 12)
    this.buffer = gl.createBuffer()!
    if (mesh.software) {
      gl.enableVertexAttribArray(6)
      gl.vertexAttribPointer(6,1,gl.FLOAT,false,stride,28)
      gl.bindVertexArray(null)
      return
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    for (let i = 0; i < STRIDE / 4; i++) {
      gl.enableVertexAttribArray(i + 2)
      gl.vertexAttribPointer(i + 2, 4, gl.FLOAT, false, STRIDE * 4, i * 16)
      gl.vertexAttribDivisor(i + 2, 1)
    }
    gl.bindVertexArray(null)
  }

  append(src: Float32Array, offset: number, damage = 0, scale = 1) {
    if (this.cursor === this.data.length) {
      const grow = new Float32Array(this.cursor * 2)
      grow.set(this.data)
      this.data = grow
    }
    const start = this.cursor
    for (let i = 0; i < STRIDE; i++) this.data[start+i] = src[offset+i]
    if (scale < 1) {
      this.data[start+8] *= scale
      this.data[start+9] *= scale
      this.data[start+10] *= scale
    }
    // Keep the material ID integral and use the lower half of its fractional
    // range for damage. Health can change independently of the cached pose.
    this.data[start+3] += damage * .5
    this.cursor += STRIDE
  }

  flush(gl: WebGL2RenderingContext) {
    if (!this.cursor) return
    gl.bindVertexArray(this.vao)
    const count = this.cursor / STRIDE
    if (this.mesh.software) {
      const block = GROUP * STRIDE * 4
      gl.bindBuffer(gl.UNIFORM_BUFFER,this.buffer)
      gl.bufferData(gl.UNIFORM_BUFFER,this.data,gl.STREAM_DRAW,0,Math.ceil(count/GROUP)*GROUP*STRIDE)
      for (let i=0; i<count; i+=GROUP) {
        gl.bindBufferRange(gl.UNIFORM_BUFFER,0,this.buffer,i*STRIDE*4,block)
        gl.drawElements(gl.TRIANGLES,this.mesh.count*Math.min(GROUP,count-i),gl.UNSIGNED_INT,0)
      }
    } else {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
      gl.bufferData(gl.ARRAY_BUFFER, this.data, gl.STREAM_DRAW, 0, this.cursor)
      gl.drawElementsInstanced(gl.TRIANGLES, this.mesh.count, gl.UNSIGNED_SHORT, 0, count)
    }
    this.cursor = 0
  }
}

// Pack the transform and material once per stationary part. Keep culling data
// next to it on the CPU, and send only visible records to each pass.
function pack(out: Float32Array, i: number, labels: Labels, part: Part, body?: Body) {
  const p = body ? add(body.p, rotate(body.q, part.p)) : part.p
  const q = body ? (part.q ? qmul(body.q, part.q) : body.q) : part.q ?? IDENTITY
  const [x,y,z] = part.size
  out[i] = p[0]; out[i+1] = p[1]; out[i+2] = p[2]
  out[i+3] = materials[part.mat ?? 'plain']
  out[i+4] = q[0]; out[i+5] = q[1]; out[i+6] = q[2]; out[i+7] = q[3]
  out[i+8] = x; out[i+9] = y; out[i+10] = z
  out[i+11] = part.color & 0xffffff
  out[i+12] = part.glow ?? 0
  // Moving masonry uses object coordinates so its texture travels with it.
  const moving = body && (body.dynamic || body.kinematic || body.kind === 'rubble')
  out[i+13] = (moving ? -1 : 1) * (part.repeat ?? 1)
  out[i+14] = part.label ? labels.get(part.label) : -1
  out[i+15] = part.ink ?? 0xffffff
  out[i+16] = shapes[part.shape ?? 'box']
  out[i+17] = 0.5 * Math.sqrt(x*x+y*y+z*z)
  out[i+18] = x+y+z - Math.max(x,y,z) - Math.min(x,y,z)
}

class Casters {
  readonly close: Batch[] = []
  readonly far: Batch[] = []
  readonly sky: Batch[] = []

  add(gl: WebGL2RenderingContext, mesh: ReturnType<typeof geometry>) {
    this.close.push(new Batch(gl, mesh))
    this.far.push(new Batch(gl, mesh))
    this.sky.push(new Batch(gl, mesh))
  }
}

export class Batches {
  private readonly cache = new WeakMap<Body, Float32Array>()
  private readonly scratch = new Float32Array(RECORD)
  private readonly previous: Body[] = []
  private center?: V3
  private world?: World
  readonly scene: Batch[] = []
  readonly live = new Casters()
  readonly fixed?: Casters
  refresh = false

  constructor(gl: WebGL2RenderingContext, private labels: Labels, private software: boolean) {
    const meshes = { ...primitives(), ...streetMeshes(), ...aircraftMeshes() }
    if (software) this.fixed = new Casters()
    for (const name of names) {
      const mesh = geometry(gl, meshes[name], software)
      this.scene.push(new Batch(gl, mesh))
      this.live.add(gl, mesh)
      this.fixed?.add(gl, mesh)
    }
  }

  // On software renderers keep static depth until the player leaves its
  // central area or a body joins or leaves the static set. A release must
  // remove the old shadow on the same frame the new pose becomes visible.
  shadowFocus(world: World, focus: V3) {
    if (!this.fixed) return focus
    let count = 0, dirty = this.world !== world
    for (const body of world.physics.bodies) {
      if (body.dead || body.dynamic || body.kinematic) continue
      if (this.previous[count] !== body) dirty = true
      this.previous[count++] = body
    }
    dirty ||= count !== this.previous.length
    this.previous.length = count
    this.world = world
    const last = this.center
    if (last && !dirty && dist(focus,last) < 4) {
      this.refresh = false
      return last
    }
    this.refresh = true
    this.center = focus
    return focus
  }

  collect(world: World, frame: Frame, camera: View, near: ShadowView, far: ShadowView) {
    const { p, f, u, r, sx, sy, rx, ry, pixel } = camera
    const { scene, live, scratch, labels, software } = this
    const focus = this.center ?? camera.focus
    const stationary = software ? (this.refresh ? this.fixed : undefined) : live
    const minRadius = software ? 2.6 : .9
    const minWidth = software ? 1.35 : .26
    const lowDetail = software ? 32 : 20
    const nearCaster = software ? .36 : .045
    const farCaster = software ? 2.15 : .24
    const skyCaster = software ? .85 : .11
    // End the cutaway behind the operator. A tree in front of the player
    // must still be visible as an obstacle when aiming.
    const eye = add(world.player.p, [0,1.65,0])
    const reach = world.player.firstPerson ? 0 : clamp(dist(p,eye)-1.8, 0, 1.8)
    const submit = (data: Float32Array, i: number, shadows: Casters | undefined, damage = 0, tree = false) => {
      const x = data[i], y = data[i+1], z = data[i+2]
      const mesh = data[i+16], radius = data[i+17], thickness = data[i+18]
      const dx = x-p[0], dy = y-p[1], dz = z-p[2]
      const depth = f[0]*dx + f[1]*dy + f[2]*dz, unit = depth * pixel
      if (depth + radius > NEAR && depth - radius < FAR
        && radius > unit*minRadius && thickness > unit*minWidth
        && Math.abs(r[0]*dx + r[1]*dy + r[2]*dz) < sx*depth + rx*radius
        && Math.abs(u[0]*dx + u[1]*dy + u[2]*dz) < sy*depth + ry*radius) {
        const detail = radius < lowDetail*unit ? coarse[mesh] : mesh
        // A jumping camera can pass through a crown. Clear a short sight
        // line by tapering nearby sprigs and branches only in the scene.
        // Keep full shadows and the solid trunk in first-person view.
        let scale = 1
        if (mesh === shapes.spray || (tree && reach > 0)) {
          const t = clamp(depth, 0, reach)
          const gap = Math.hypot(dx-f[0]*t, dy-f[1]*t, dz-f[2]*t)
          scale = Math.min(1, (gap-1)/(.85*radius))
        }
        if (scale > .01) scene[detail].append(data, i, damage, scale)
      }
      if (!shadows || thickness < nearCaster || data[i+3] === materials.water) return
      if (near.contains(x, y, z, radius)) {
        shadows.close[thickness < 0.52 || mesh === shapes.spray ? coarse[mesh] : mesh].append(data, i)
      }
      if (thickness > farCaster && far.contains(x, y, z, radius)) {
        shadows.far[coarse[mesh]].append(data, i)
      }
      if (thickness > skyCaster && Math.abs(x-focus[0]) < SKY_RADIUS+radius
        && Math.abs(z-focus[2]) < SKY_RADIUS+radius) {
        shadows.sky[coarse[mesh]].append(data,i)
      }
    }
    for (const part of frame.parts) {
      pack(scratch, 0, labels, part)
      submit(scratch, 0, live)
    }
    for (const body of world.physics.bodies) {
      if (body.dead) continue
      const damage = body.hp < body.maxHp ? 1 - body.hp/body.maxHp : 0
      const tree = body.kind === 'tree'
      if (body.dynamic || body.kinematic) {
        for (const part of body.parts) {
          pack(scratch, 0, labels, part, body)
          submit(scratch, 0, live, damage, tree)
        }
        continue
      }
      let data = this.cache.get(body)
      if (!data) {
        data = new Float32Array(RECORD * body.parts.length)
        for (let i = 0; i < body.parts.length; i++) pack(data, RECORD*i, labels, body.parts[i], body)
        this.cache.set(body, data)
      }
      for (let i = 0; i < data.length; i += RECORD) submit(data,i,stationary,damage,tree)
    }
  }
}
