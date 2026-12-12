import { lerp, rng } from './math'
import asphalt from './surfaces/assets/asphalt_02.webp'
import asphaltNormal from './surfaces/assets/asphalt_02_normal.jpg'
import brick from './surfaces/assets/brick_wall_09.webp'
import brickNormal from './surfaces/assets/brick_wall_09_normal.jpg'
import canopy from './surfaces/assets/canopy.jpg'
import sky from './surfaces/assets/clarens_midday.webp'
import concrete from './surfaces/assets/concrete_wall_007.webp'
import concreteNormal from './surfaces/assets/concrete_wall_007_normal.jpg'
import fracture from './surfaces/assets/fracture.jpg'

export { skyGLSL } from './surfaces/sky'
export { surfaceGLSL } from './surfaces/surface'

const firstUnit = 4
const noiseSize = 256

// Each material starts with its average color while the browser decodes the map.
const maps = [
  ['matDome', sky, 0x85add9],
  ['matBrick', brick, 0xa08471],
  ['matBrickNormal', brickNormal, 0x8080ff],
  ['matConcrete', concrete, 0x8b826e],
  ['matConcreteNormal', concreteNormal, 0x8080ff],
  ['matAsphalt', asphalt, 0x5a5a55],
  ['matAsphaltNormal', asphaltNormal, 0x8080ff],
  ['matNoise', '', 0],
  ['matCanopy', canopy, 0x808088],
  ['matFracture', fracture, 0x006600],
] as const

// A periodic height field, its two slopes and independent grain share one fetch.
function makeNoise() {
  const n = noiseSize
  const height = new Float32Array(n * n)
  const random = rng(40718)
  let amplitude = 0.54
  for (let cells = 4; cells <= n / 2; cells *= 2) {
    const lattice = Float32Array.from({ length: cells * cells }, () => random() - 0.5)
    for (let y = 0; y < n; y++) {
      const v = y * cells / n
      const y0 = Math.floor(v) * cells
      const y1 = (y0 + cells) % lattice.length
      const fy = v - Math.floor(v)
      const ty = fy * fy * (3 - 2 * fy)
      for (let x = 0; x < n; x++) {
        const u = x * cells / n
        const x0 = Math.floor(u)
        const x1 = (x0 + 1) % cells
        const fx = u - x0
        const tx = fx * fx * (3 - 2 * fx)
        const top = lerp(lattice[y0 + x0], lattice[y0 + x1], tx)
        const bottom = lerp(lattice[y1 + x0], lattice[y1 + x1], tx)
        height[y * n + x] += lerp(top, bottom, ty) * amplitude
      }
    }
    amplitude *= 0.57
  }

  const data = new Uint8ClampedArray(n * n * 4)
  for (let i = 0; i < height.length; i++) {
    const row = i - i % n
    const dx = height[row + (i + 1) % n] - height[row + (i + n - 1) % n]
    const dy = height[(i + n) % height.length] - height[(i + height.length - n) % height.length]
    data[i * 4] = 128 + height[i] * 255
    data[i * 4 + 1] = 128 + dx * 2200
    data[i * 4 + 2] = 128 + dy * 2200
    data[i * 4 + 3] = random() * 255
  }
  return new Uint8Array(data.buffer)
}

export function createMaterials(gl: WebGL2RenderingContext, programs: WebGLProgram[], software = false): () => void {
  const target = gl.TEXTURE_2D
  const ext = software ? null : gl.getExtension('EXT_texture_filter_anisotropic')
  const anisotropy = ext ? Math.min(4, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 1
  const textures = maps.map(([name, file, color], index) => {
    if (software && name.endsWith('Normal')) return null
    const texture = gl.createTexture()
    gl.activeTexture(gl.TEXTURE0 + firstUnit + index)
    gl.bindTexture(target, texture)
    gl.texParameteri(target, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    if (name === 'matDome') gl.texParameteri(target, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    else if (file && ext) gl.texParameterf(target, ext.TEXTURE_MAX_ANISOTROPY_EXT, anisotropy)

    if (file) {
      const rgb = new Uint8Array([color >> 16, color >> 8, color, 255])
      gl.texImage2D(target, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgb)
      const image = new Image()
      image.onload = () => {
        if (!gl.isTexture(texture)) return
        gl.activeTexture(gl.TEXTURE0 + firstUnit + index)
        gl.bindTexture(target, texture)
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
        gl.texImage2D(target, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image)
        gl.generateMipmap(target)
        gl.activeTexture(gl.TEXTURE0)
      }
      image.src = file
    } else {
      gl.texImage2D(target, 0, gl.RGBA, noiseSize, noiseSize, 0, gl.RGBA, gl.UNSIGNED_BYTE, makeNoise())
      gl.generateMipmap(target)
    }
    return texture
  })

  for (const program of programs) {
    gl.useProgram(program)
    maps.forEach(([name], index) => gl.uniform1i(gl.getUniformLocation(program, name), firstUnit + index))
  }
  gl.activeTexture(gl.TEXTURE0)
  return () => {
    textures.forEach((texture, index) => {
      if (!texture) return
      gl.activeTexture(gl.TEXTURE0 + firstUnit + index)
      gl.bindTexture(target, texture)
    })
    gl.activeTexture(gl.TEXTURE0)
  }
}
