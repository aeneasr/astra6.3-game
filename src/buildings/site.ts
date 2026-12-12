import { add, euler, qmul } from '../math'
import type { BodySpec, Kind, Part, Physics, V3 } from '../types'

/** Grid coordinates count bays from the north-west corner. */
export interface Plan {
  name: string
  style: 'lumen' | 'arches' | 'loft' | 'ribbon' | 'works' | 'terrace'
  roof: 'beacon' | 'clock' | 'tanks' | 'vents' | 'stacks' | 'radio'
  // Wall, trim, frames, glazing and shop paint.
  colors: [number, number, number, number, number]
  x: [number, number, number] // west, east, bays
  z: [number, number, number] // north, south, bays
  levels: number
  rise: number
  cuts?: [from: number, west: number, east: number, north: number, south: number][]
  blade?: string
  signs?: [string, string]
}

export interface Grid {
  left: number
  right: number
  back: number
  front: number
}

export interface Storey {
  plan: Plan
  level: number
  rise: number
  dx: number
  dz: number
  stairX: number
  stairZ: number
  walls: Grid
  deck: Grid
  space: Space
}

export const slab = 0.28
export const brass = 0xe7b566
export const black = 0x233239
export const pearl = 0xfff0cc

function quarterTurn([x, y, z]: V3, turn: number): V3 {
  if (turn === 1) return [z, y, -x]
  if (turn === 2) return [-x, y, -z]
  if (turn === 3) return [-z, y, x]
  return [x, y, z]
}

export function turnParts(parts: Part[], turn: number) {
  const q = euler(0, turn * Math.PI / 2, 0)
  for (const piece of parts) {
    piece.p = quarterTurn(piece.p, turn)
    piece.q = piece.q ? qmul(q, piece.q) : q
  }
}

/** Local +Z points out of a facade. Bake the rotation into its parts to keep
 * collision boxes and the structural support graph on the world grid. */
export class Space {
  constructor(
    private physics: Physics, private building: number, private floor: number,
    private origin: V3, private turn = 0,
  ) {}

  at(offset: V3, turn = 0): Space {
    return new Space(this.physics, this.building, this.floor,
      add(this.origin, quarterTurn(offset, this.turn)), (this.turn + turn) % 4)
  }

  body(kind: Kind, center: V3, size: V3, parts: Part[], options?: Pick<BodySpec, 'hp' | 'tag'>) {
    if (this.turn) {
      turnParts(parts, this.turn)
      if (this.turn % 2) size = [size[2], size[1], size[0]]
    }
    this.physics.add({
      kind, p: add(this.origin, quarterTurn(center, this.turn)), size, parts,
      building: this.building, floor: this.floor, ...options,
    })
  }
}
