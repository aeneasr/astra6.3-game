// One grayscale mask per sign, independent of paint and ink colors. Drawing
// only new tiles lets the atlas survive a rebuild and moving signs stay cheap.
const WIDTH = 512, HEIGHT = 64, COLUMNS = 8, ROWS = 64

export class Labels {
  private readonly tiles = new Map<string, number>()
  private readonly brush = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  private readonly pixels = new Uint8Array(WIDTH * HEIGHT)
  private readonly texture: WebGLTexture
  private dirty = false

  constructor(private gl: WebGL2RenderingContext) {
    const ctx = this.brush
    ctx.canvas.width = WIDTH
    ctx.canvas.height = HEIGHT
    ctx.textAlign = 'center'
    ctx.font = '900 64px "Arial Black", "Helvetica Neue", Arial, sans-serif'
    ctx.fillStyle = 'white'
    this.texture = gl.createTexture()!
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.texStorage2D(gl.TEXTURE_2D, 6, gl.R8, WIDTH*COLUMNS, HEIGHT*ROWS)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 5)
    const ext = gl.getExtension('EXT_texture_filter_anisotropic')
    if (ext) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT,
      Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)))
  }

  get(text: string) {
    const old = this.tiles.get(text)
    if (old !== undefined) return old
    const id = this.tiles.size
    if (id >= COLUMNS * ROWS) return -1
    const ctx = this.brush
    const metrics = ctx.measureText(text)
    const asc = metrics.actualBoundingBoxAscent, desc = metrics.actualBoundingBoxDescent
    // Narrow signs use a narrower span. Otherwise a single letter would
    // select the mip level of a whole word and lose its horizontal strokes.
    const width = Math.min(WIDTH, Math.max(HEIGHT, Math.ceil(metrics.width)))
    ctx.clearRect(0,0,WIDTH,HEIGHT)
    ctx.save()
    ctx.translate(WIDTH/2, HEIGHT/2)
    ctx.scale(width * 0.86 / Math.max(1,metrics.width), HEIGHT * 0.72 / Math.max(1,asc+desc))
    ctx.fillText(text, 0, (asc-desc) * 0.5)
    ctx.restore()
    const { data } = ctx.getImageData(0,0,WIDTH,HEIGHT)
    for (let i = 0; i < this.pixels.length; i++) this.pixels[i] = data[i*4 + 3]
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    gl.texSubImage2D(gl.TEXTURE_2D, 0, (id%COLUMNS)*WIDTH, Math.floor(id/COLUMNS)*HEIGHT,
      WIDTH, HEIGHT, gl.RED, gl.UNSIGNED_BYTE, this.pixels)
    this.dirty = true
    const slot = id + width / (2 * WIDTH)
    this.tiles.set(text, slot)
    return slot
  }

  bind() {
    const gl = this.gl
    gl.bindTexture(gl.TEXTURE_2D, this.texture)
    if (this.dirty) {
      gl.generateMipmap(gl.TEXTURE_2D)
      this.dirty = false
    }
  }
}

export const labelGLSL = `
uniform sampler2D uLabels;
float labelMask(float tile, vec2 uv) {
  uv.x = .5 + (uv.x-.5) * (2.*fract(tile));
  tile = floor(tile);
  vec2 grid = vec2(${COLUMNS}.0,${ROWS}.0);
  vec2 cell = vec2(mod(tile, grid.x), floor(tile / grid.x));
  return texture(uLabels, (cell + uv * vec2(1., -1.) + vec2(0.,1.)) / grid, -.66).r;
}
`
