import type { Frame } from '../types'
import { SUN, type View } from './view'

type GL = WebGL2RenderingContext

function compile(gl: GL, type: number, header: string, source: string) {
  const shader = gl.createShader(type)!
  gl.shaderSource(shader, header + source)
  gl.compileShader(shader)
  return shader
}

export class Program {
  readonly id: WebGLProgram
  readonly u: Record<string, WebGLUniformLocation> = Object.create(null)

  constructor(private gl: GL, vs: string, fs: string, samplers: Record<string,number> = {}, small = false) {
    const header = '#version 300 es\nprecision highp float;\nprecision highp int;\n' + (small ? '#define SMALL\n' : '')
    const p = this.id = gl.createProgram()!
    const vert = compile(gl,gl.VERTEX_SHADER,header,vs)
    const frag = compile(gl,gl.FRAGMENT_SHADER,header,fs)
    gl.attachShader(p,vert)
    gl.attachShader(p,frag)
    gl.linkProgram(p)
    if (!gl.getProgramParameter(p,gl.LINK_STATUS)) {
      throw new Error([gl.getShaderInfoLog(vert),gl.getShaderInfoLog(frag),gl.getProgramInfoLog(p)].filter(Boolean).join('\n'))
    }
    gl.deleteShader(vert)
    gl.deleteShader(frag)
    gl.useProgram(p)
    const count = gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)
    for (let i=0; i<count; i++) {
      const name = gl.getActiveUniform(p,i)!.name
      this.u[name.replace('[0]','')] = gl.getUniformLocation(p,name)!
    }
    for (const [name,unit] of Object.entries(samplers)) {
      if (this.u[name]) gl.uniform1i(this.u[name],unit)
    }
  }

  use(camera: View, time: number) {
    const { gl, id, u } = this
    gl.useProgram(id)
    if (u.uVP) gl.uniformMatrix4fv(u.uVP,false,camera.vp)
    if (u.uTime) gl.uniform1f(u.uTime,time)
    if (u.uSun) gl.uniform3fv(u.uSun,SUN)
    if (u.uEye) gl.uniform3fv(u.uEye,camera.p)
    if (u.uRight) gl.uniform3fv(u.uRight,camera.r)
    if (u.uUp) gl.uniform3fv(u.uUp,camera.u)
    if (u.uForward) gl.uniform3fv(u.uForward,camera.f)
    if (u.uHalf) gl.uniform2f(u.uHalf,camera.sx,camera.sy)
    if (u.uPixel) gl.uniform2f(u.uPixel,1/gl.drawingBufferWidth,1/gl.drawingBufferHeight)
  }
}

export class Lamps {
  private positions = new Float32Array(32)
  private colors = new Float32Array(32)
  private count = 0

  collect(lights: Frame['lights']) {
    this.count = Math.min(8,lights.length)
    for (let i=0; i<this.count; i++) {
      const { p, radius, color, power } = lights[i]
      this.positions.set(p,i*4)
      this.positions[4*i+3] = radius
      this.colors[4*i] = ((color >> 16 & 255) / 255)**2
      this.colors[4*i+1] = ((color >> 8 & 255) / 255)**2
      this.colors[4*i+2] = ((color & 255) / 255)**2
      this.colors[4*i+3] = power
    }
  }

  upload(gl: GL, program: Program) {
    gl.uniform1i(program.u.uLightCount,this.count)
    if (!this.count) return
    gl.uniform4fv(program.u.uLightPos,this.positions)
    gl.uniform4fv(program.u.uLightColor,this.colors)
  }
}

export function bind(gl: GL, unit: number, texture: WebGLTexture) {
  gl.activeTexture(gl.TEXTURE0 + unit)
  gl.bindTexture(gl.TEXTURE_2D,texture)
}

export class Target {
  private readonly fbo: WebGLFramebuffer
  private readonly textures: WebGLTexture[] = []

  constructor(private gl: GL, readonly width: number, readonly height: number) {
    this.fbo = gl.createFramebuffer()!
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.fbo)
  }

  attach(attachment: number, format: number, linear: boolean) {
    const gl = this.gl, target = gl.TEXTURE_2D
    const texture = gl.createTexture()!
    this.textures.push(texture)
    gl.bindTexture(target,texture)
    gl.texStorage2D(target,1,format,this.width,this.height)
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,linear ? gl.LINEAR : gl.NEAREST)
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,linear ? gl.LINEAR : gl.NEAREST)
    gl.texParameteri(target,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
    gl.texParameteri(target,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
    gl.framebufferTexture2D(gl.FRAMEBUFFER,attachment,target,texture,0)
    return texture
  }

  check() {
    const gl = this.gl
    const status = gl.checkFramebufferStatus(gl.FRAMEBUFFER)
    if (status !== gl.FRAMEBUFFER_COMPLETE) throw new Error('Incomplete framebuffer ' + status)
  }

  use() {
    this.gl.bindFramebuffer(this.gl.FRAMEBUFFER,this.fbo)
    this.gl.viewport(0,0,this.width,this.height)
  }

  copyDepthFrom(source: Target) {
    const { gl, width, height } = this
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,source.fbo)
    gl.blitFramebuffer(0,0,width,height,0,0,width,height,gl.DEPTH_BUFFER_BIT,gl.NEAREST)
  }

  destroy() {
    this.gl.deleteFramebuffer(this.fbo)
    for (const texture of this.textures) this.gl.deleteTexture(texture)
  }
}

export function shadowTarget(gl: GL, side: number, compare = true) {
  const target = new Target(gl,side,side)
  const map = target.attach(gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24,compare)
  if (compare) {
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE)
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL)
  }
  gl.drawBuffers([gl.NONE])
  gl.readBuffer(gl.NONE)
  target.check()
  return { target, map }
}

export function screens(gl: GL, width: number, height: number, format: number) {
  const scene = new Target(gl,width,height)
  const color = scene.attach(gl.COLOR_ATTACHMENT0,format,true)
  const surface = scene.attach(gl.COLOR_ATTACHMENT1,gl.RGBA8,false)
  const depth = scene.attach(gl.DEPTH_ATTACHMENT,gl.DEPTH_COMPONENT24,false)
  gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])
  scene.check()

  const composite = new Target(gl,width,height)
  const hdr = composite.attach(gl.COLOR_ATTACHMENT0,format,true)
  composite.check()
  const w = Math.ceil(width/4), h = Math.ceil(height/4)
  const bloom = new Target(gl,w,h)
  const glow = bloom.attach(gl.COLOR_ATTACHMENT0,format,true)
  bloom.check()
  const blur = new Target(gl,w,h)
  const soft = blur.attach(gl.COLOR_ATTACHMENT0,format,true)
  blur.check()
  return {
    scene, color, surface, depth, composite, hdr, bloom, glow, blur, soft,
    destroy() {
      scene.destroy()
      composite.destroy()
      bloom.destroy()
      blur.destroy()
    },
  }
}
