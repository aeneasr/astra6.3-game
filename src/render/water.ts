import type { Frame } from '../types'
import { materials } from './materialIds'

// The moving flood front shares scene lighting and reflections. Transit sends
// a single world-space surface so adjacent samples share positions and normals.
export class Water {
  private readonly vao: WebGLVertexArrayObject
  private readonly vertices: WebGLBuffer
  private readonly elements: WebGLBuffer

  constructor(private gl: WebGL2RenderingContext) {
    this.vao = gl.createVertexArray()!
    this.vertices = gl.createBuffer()!
    this.elements = gl.createBuffer()!
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.elements)
    gl.bindBuffer(gl.ARRAY_BUFFER,this.vertices)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0)
    gl.enableVertexAttribArray(1)
    gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12)
    gl.bindVertexArray(null)
  }

  draw(water: NonNullable<Frame['water']>) {
    const { gl } = this
    gl.bindVertexArray(this.vao)
    gl.bindBuffer(gl.ARRAY_BUFFER,this.vertices)
    gl.bufferData(gl.ARRAY_BUFFER,water.vertices,gl.STREAM_DRAW)
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,water.indices,gl.STREAM_DRAW)
    gl.vertexAttrib4f(2,0,0,0,materials.water)
    gl.vertexAttrib4f(3,0,0,0,1)
    gl.vertexAttrib4f(4,1,1,1,water.color)
    gl.vertexAttrib4f(5,0,1,-1,0)
    gl.drawElements(gl.TRIANGLES,water.indices.length,gl.UNSIGNED_SHORT,0)
  }
}
