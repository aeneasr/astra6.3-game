import { createAtlas, spriteGLSL } from '../effects/atlas'
import type { Sprite } from '../types'
import { cameraGLSL } from './lighting'
import type { View } from './view'

const kinds: Record<Sprite['kind'], number> = {
  dust: 0, smoke: 1, light: 2, spark: 3, ring: 4, spray: 5, flame: 6, decal: 7, ripple: 8,
}
export const spriteVS = cameraGLSL + `
layout(location=0) in vec4 aSprite;
layout(location=1) in vec4 aStyle;
layout(location=2) in float aKind;

out vec2 vUV;
flat out vec4 vSprite, vStyle;
flat out int vKind;
void main() {
  vUV = vec2(gl_VertexID & 1,gl_VertexID >> 1);
  vSprite = aSprite;
  vStyle = aStyle;
  vKind = int(aKind);
  vec2 axis = vec2(cos(aStyle.z),sin(aStyle.z));
  vec2 d = mat2(axis,vec2(-axis.y,axis.x)) * ((vUV-.5)*vec2(1.,aStyle.w)*aSprite.w);
  vec3 offset = vKind >= 7 ? vec3(d.x,0.,-d.y) : d.x*uRight+d.y*uUp;
  gl_Position = uVP*vec4(aSprite.xyz+offset,1.);
}
`
export const spriteFS = cameraGLSL + spriteGLSL + `
in vec2 vUV;
flat in vec4 vSprite, vStyle;
flat in int vKind;
uniform highp sampler2D uDepth;
out vec4 fragColor;
void main() {
  float depth = linearDepth(texture(uDepth,gl_FragCoord.xy*uPixel).r);
  float separation = depth - 1./gl_FragCoord.w;
  float fade = clamp(separation/(vKind >= 7 ? .02 : max(.01,.35*vSprite.w)),0.,1.);
  if (fade <= 0.) discard;
  fragColor = sprite(vKind,vUV,rgb(vStyle.x),vStyle.y,vStyle.z,vSprite.xyz,vSprite.w,fade);
}
`

export class Sprites {
  private readonly bindAtlas: () => void
  private readonly vao: WebGLVertexArrayObject
  private readonly buffer: WebGLBuffer
  private data = new Float32Array(9 * 512)
  private queue: Sprite[] = []

  constructor(private gl: WebGL2RenderingContext, program: WebGLProgram) {
    this.bindAtlas = createAtlas(gl,program)
    this.vao = gl.createVertexArray()!
    this.buffer = gl.createBuffer()!
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    for (let i=0; i<3; i++) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, i===2 ? 1 : 4, gl.FLOAT, false, 36, i*16)
      gl.vertexAttribDivisor(i,1)
    }
    gl.bindVertexArray(null)
  }

  draw(camera: View, particles: Sprite[]) {
    const { gl, queue } = this
    const { p, f } = camera
    queue.length = 0
    for (const s of particles) {
      if (s.alpha <= 0 || s.size <= 0) continue
      const depth = f[0]*(s.p[0]-p[0]) + f[1]*(s.p[1]-p[1]) + f[2]*(s.p[2]-p[2])
      if (depth > 0 || (kinds[s.kind] >= 7 && depth > -s.size)) queue.push(s)
    }
    if (!queue.length) return
    queue.sort((a,b) => f[0]*(b.p[0]-a.p[0]) + f[1]*(b.p[1]-a.p[1]) + f[2]*(b.p[2]-a.p[2]))
    if (this.data.length < queue.length*9) this.data = new Float32Array(queue.length * 18)
    const data = this.data
    let i = 0
    for (const s of queue) {
      data[i++] = s.p[0]; data[i++] = s.p[1]; data[i++] = s.p[2]
      data[i++] = s.size
      data[i++] = s.color & 0xffffff
      data[i++] = s.alpha
      data[i++] = s.angle ?? 0
      data[i++] = s.stretch ?? 1
      data[i++] = kinds[s.kind]
    }
    this.bindAtlas()
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW, 0, i)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA)
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,queue.length)
    gl.disable(gl.BLEND)
    gl.bindVertexArray(null)
  }
}
