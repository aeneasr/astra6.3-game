import { createMaterials } from './materials'
import { Batches } from './render/batches'
import { bloomFS, blurFS, compositeFS, finishFS, screenVS } from './render/finish'
import { bind, Lamps, Program, screens, shadowTarget } from './render/gpu'
import { Labels } from './render/labels'
import { sceneFS, sceneVS, shadowVS } from './render/lighting'
import { Sprites, spriteFS, spriteVS } from './render/sprites'
import { overhead, ShadowView, view } from './render/view'
import { Water } from './render/water'
import type { Frame, World } from './types'

function shadowMaps(gl: WebGL2RenderingContext, near: ShadowView, far: ShadowView, small: boolean) {
  return {
    close: shadowTarget(gl,near.resolution),
    far: shadowTarget(gl,far.resolution),
    sky: shadowTarget(gl,small ? 512 : 1536,false),
  }
}

class Pipeline {
  private readonly small: boolean
  private readonly format: number
  private readonly labels: Labels
  private readonly batches: Batches
  private readonly lamps = new Lamps()
  private readonly sprites: Sprites
  private readonly water: Water
  private readonly bindMaterials: () => void

  private readonly near: ShadowView
  private readonly far: ShadowView
  private readonly maps: ReturnType<typeof shadowMaps>
  private readonly fixedMaps?: ReturnType<typeof shadowMaps>
  private screen?: ReturnType<typeof screens>
  private lastFrame = 0
  private frameTime = 16.7
  private samples = 0
  private quality = 1

  private readonly shadow: Program
  private readonly scene: Program
  private readonly composite: Program
  private readonly particles: Program
  private readonly bloom: Program
  private readonly blur: Program
  private readonly finish: Program

  constructor(private gl: WebGL2RenderingContext) {
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''
    this.small = /SwiftShader|llvmpipe|Software Rasterizer/i.test(gpu)
    this.format = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')
      ? gl.RGBA16F : gl.RGBA8
    const shadows = { uNearMap: 14, uFarMap: 15, uSkyMap: 3 }
    this.shadow = new Program(gl,shadowVS,'void main() {}',{},this.small)
    this.scene = new Program(gl,sceneVS,sceneFS,{ uLabels: 0, ...shadows },this.small)
    this.composite = new Program(gl,screenVS,compositeFS,{ uColor: 0, uSurface: 1, uDepth: 2, ...shadows },this.small)
    this.particles = new Program(gl,spriteVS,spriteFS,{ uDepth: 2 })
    this.bloom = new Program(gl,screenVS,bloomFS,{ uColor: 0 })
    this.blur = new Program(gl,screenVS,blurFS,{ uColor: 0 })
    this.finish = new Program(gl,screenVS,finishFS,{ uColor: 0, uBloom: 1 })
    this.labels = new Labels(gl)
    this.batches = new Batches(gl,this.labels,this.small)
    this.water = new Water(gl)
    this.near = new ShadowView(26, this.small ? 768 : 2048)
    this.far = new ShadowView(110, this.small ? 768 : 2048)
    this.maps = shadowMaps(gl,this.near,this.far,this.small)
    if (this.small) this.fixedMaps = shadowMaps(gl,this.near,this.far,true)
    this.sprites = new Sprites(gl,this.particles.id)
    this.bindMaterials = createMaterials(gl,[this.scene.id,this.composite.id],this.small)
  }

  private resize(canvas: HTMLCanvasElement) {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight
    // Supersample on capable GPUs. Respond to sustained pressure, ignoring
    // pauses, initial loading and isolated spikes during a collapse.
    const now = performance.now(), dt = now-this.lastFrame
    this.lastFrame = now
    if (!this.small && dt > 0 && dt < 110) {
      this.frameTime += .06 * (dt-this.frameTime)
      this.samples++
      if (this.samples >= 50 && this.frameTime > 22 && this.quality > .66) {
        this.quality = Math.max(.66,this.quality-.12)
        this.samples = 0
      } else if (this.samples >= 200 && this.frameTime < 17.4 && this.quality < 1) {
        this.quality = Math.min(1,this.quality+.06)
        this.samples = 0
      }
    }
    const cap = this.small ? 290000 : 2700000
    const scale = Math.min(Math.max(1.24,devicePixelRatio), Math.sqrt(cap / (w*h))) * this.quality
    const width = Math.max(1,Math.round(w*scale)), height = Math.max(1,Math.round(h*scale))
    if (canvas.width !== width || canvas.height !== height || !this.screen) {
      this.screen?.destroy()
      canvas.width = width
      canvas.height = height
      this.screen = screens(this.gl,width,height,this.format)
    }
    return this.screen
  }

  private light(program: Program, near: Float32Array, far: Float32Array, sky: Float32Array) {
    const { gl } = this
    this.lamps.upload(gl,program)
    gl.uniformMatrix4fv(program.u.uNearLight,false,near)
    gl.uniformMatrix4fv(program.u.uFarLight,false,far)
    gl.uniformMatrix4fv(program.u.uSkyLight,false,sky)
    gl.uniform2f(program.u.uShadowStep,2*this.near.radius/this.near.resolution,2*this.far.radius/this.far.resolution)
    bind(gl,14,this.maps.close.map)
    bind(gl,15,this.maps.far.map)
    bind(gl,3,this.maps.sky.map)
  }

  draw(canvas: HTMLCanvasElement, world: World, frame: Frame) {
    const { gl, labels, batches, near, far, maps, fixedMaps, shadow, scene, lamps } = this
    const s = this.resize(canvas)
    const camera = view(world.camera,canvas.width,canvas.height)
    const focus = batches.shadowFocus(world,camera.focus)
    const projection = {
      close: near.focus(focus),
      far: far.focus([0,10,0]),
      sky: overhead(focus,maps.sky.target.width),
    }
    gl.activeTexture(gl.TEXTURE0)
    batches.collect(world,frame,camera,near,far)
    lamps.collect(frame.lights)

    gl.enable(gl.DEPTH_TEST)
    gl.enable(gl.CULL_FACE)
    gl.useProgram(shadow.id)
    for (const name of ['close','far','sky'] as const) {
      const cached = fixedMaps?.[name].target
      gl.uniformMatrix4fv(shadow.u.uVP,false,projection[name])
      if (cached && batches.refresh && batches.fixed) {
        cached.use()
        gl.clear(gl.DEPTH_BUFFER_BIT)
        for (const batch of batches.fixed[name]) batch.flush(gl)
      }
      const target = maps[name].target
      target.use()
      if (cached) target.copyDepthFrom(cached)
      else gl.clear(gl.DEPTH_BUFFER_BIT)
      for (const batch of batches.live[name]) batch.flush(gl)
    }

    s.scene.use()
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
    scene.use(camera,world.time)
    labels.bind()
    if (!this.small) this.light(scene,projection.close,projection.far,projection.sky)
    this.bindMaterials()
    if (frame.water) this.water.draw(frame.water)
    for (const batch of batches.scene) batch.flush(gl)
    gl.bindVertexArray(null)
    gl.disable(gl.CULL_FACE)
    gl.disable(gl.DEPTH_TEST)

    s.composite.use()
    this.composite.use(camera,world.time)
    if (this.small) this.light(this.composite,projection.close,projection.far,projection.sky)
    bind(gl,0,s.color)
    bind(gl,1,s.surface)
    bind(gl,2,s.depth)
    gl.drawArrays(gl.TRIANGLES,0,3)
    if (frame.sprites.length) {
      this.particles.use(camera,world.time)
      lamps.upload(gl,this.particles)
      this.sprites.draw(camera,frame.sprites)
    }

    // Quarter-resolution highlights spread over a larger area in two passes.
    s.bloom.use()
    this.bloom.use(camera,world.time)
    bind(gl,0,s.hdr)
    gl.drawArrays(gl.TRIANGLES,0,3)
    s.blur.use()
    gl.useProgram(this.blur.id)
    gl.uniform2f(this.blur.u.uAxis,1/s.blur.width,0)
    bind(gl,0,s.glow)
    gl.drawArrays(gl.TRIANGLES,0,3)
    s.bloom.use()
    gl.uniform2f(this.blur.u.uAxis,0,1/s.blur.height)
    bind(gl,0,s.soft)
    gl.drawArrays(gl.TRIANGLES,0,3)

    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
    gl.viewport(0,0,canvas.width,canvas.height)
    this.finish.use(camera,world.time)
    bind(gl,0,s.hdr)
    bind(gl,1,s.glow)
    gl.drawArrays(gl.TRIANGLES,0,3)
  }
}

export class Renderer {
  private pipeline?: Pipeline

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      antialias: false, alpha: false, depth: false, powerPreference: 'high-performance',
    })
    if (!gl) throw new Error('This game needs WebGL 2.')
    this.pipeline = new Pipeline(gl)
    canvas.addEventListener('webglcontextlost', event => {
      event.preventDefault()
      this.pipeline = undefined
    })
    canvas.addEventListener('webglcontextrestored', () => {
      this.pipeline = new Pipeline(gl)
    })
  }

  render(world: World, frame: Frame) {
    this.pipeline?.draw(this.canvas,world,frame)
  }
}
