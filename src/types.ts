import type { Q4, V3 } from './math'
export type { Q4, V3 } from './math'

export type Mat =
  | 'plain' | 'paint' | 'concrete' | 'brick' | 'stone' | 'metal' | 'glass'
  | 'asphalt' | 'sidewalk' | 'wood' | 'leaves' | 'fabric' | 'rubber' | 'glow'
  | 'water' | 'tile' | 'roof' | 'stripe' | 'sand'

export type Shape =
  | 'box' | 'cylinder' | 'sphere' | 'cone' | 'wedge' | 'capsule' | 'octagon'
  | 'shell' | 'spray' | 'coachwork' | 'fuselage' | 'canopy'

/** Full dimensions in metres. Colors use 0xRRGGBB in sRGB. Labels face +Z. */
export interface Part {
  p: V3
  size: V3
  color: number
  mat?: Mat
  q?: Q4
  shape?: Shape
  label?: string
  ink?: number
  repeat?: number
  glow?: number
}

export function part(p: V3, size: V3, color: number, mat: Mat = 'plain', extra: Partial<Part> = {}): Part {
  return { p, size, color, mat, ...extra }
}

export type Kind =
  | 'terrain' | 'decor' | 'wall' | 'slab' | 'column' | 'window' | 'prop'
  | 'car' | 'tree' | 'rail' | 'train' | 'gate' | 'cell' | 'rubble'

/** The collision box uses world coordinates. Parts are fixed in body coordinates. */
export interface BodySpec {
  p: V3
  size: V3
  kind: Kind
  parts: Part[]
  q?: Q4
  hp?: number
  solid?: boolean
  kinematic?: boolean
  building?: number
  floor?: number
  tag?: string
  mass?: number
}

export interface Body extends BodySpec {
  id: number
  q: Q4
  hp: number
  maxHp: number
  solid: boolean
  kinematic: boolean
  mass: number
  v: V3
  spin: V3
  dynamic: boolean
  dead: boolean
}

export interface Hit {
  body: Body
  distance: number
  p: V3
  normal: V3
}

export type EventType =
  | 'pulse' | 'blast' | 'fracture' | 'collapse' | 'impact' | 'glass' | 'tag'
  | 'trigger' | 'tether' | 'release' | 'step' | 'jump' | 'land' | 'train'
  | 'derail' | 'flood' | 'splash' | 'pickup' | 'complete' | 'rebuild' | 'switch'
  | 'slow' | 'message' | 'hint' | 'airlift'

export interface Event {
  type: EventType
  p: V3
  power: number
  body?: Body
  material?: Mat
  color?: number
  size?: V3
  dir?: V3
  text?: string
}

export interface Physics {
  bodies: Body[]
  events: Event[]
  destroyed: number
  add(spec: BodySpec): Body
  remove(body: Body): void
  release(body: Body, velocity?: V3, spin?: V3): void
  /** Use a unit direction. The default filter selects solid bodies. */
  ray(origin: V3, dir: V3, max: number, filter?: (b: Body) => boolean): Hit | null
  query(center: V3, size: V3): Body[]
  damage(body: Body, power: number, point: V3, impulse?: V3): void
  blast(p: V3, radius: number, power: number, dir?: V3): void
  step(dt: number): void
}

export const tools = ['pulse', 'tag', 'tether'] as const
export type Tool = (typeof tools)[number]
export const tagLimit = 6
export const slowRate = 0.28

export interface Input {
  down: Set<string>
  pressed: Set<string>
  dx: number
  dy: number
  moveX: number
  moveY: number
  wheel: number
}

export interface Player {
  p: V3
  v: V3
  yaw: number
  pitch: number
  grounded: boolean
  gait: number
  tool: Tool
  cooldown: number
  kick: number
  aim: number
  grapple: V3 | null
  tether: V3 | null
  reeling?: Cell
  firing: boolean
  firstPerson: boolean
}

export interface Camera {
  p: V3
  yaw: number
  pitch: number
  fov: number
  roll: number
  aspect?: number
}

export interface Cell {
  kind: 'tower' | 'train' | 'gate'
  p: V3
  free: boolean
  collected: boolean
}

export interface AirliftState {
  phase: 'inbound' | 'ready' | 'hoist' | 'depart'
  elapsed: number
  pod: Body
  target: V3
  helicopter: V3
}

export interface World {
  physics: Physics
  player: Player
  camera: Camera
  time: number
  slow: boolean
  aerial: boolean
  cells: Cell[]
  tags: V3[]
  projectiles: V3[]
  train: V3 | null
  derailed: boolean
  floodFront: number
  waterLevel: number
  complete: boolean
  airlift: AirliftState | null
}

export interface Sprite {
  p: V3
  size: number
  color: number
  alpha: number
  kind: 'dust' | 'smoke' | 'light' | 'spark' | 'ring' | 'spray' | 'flame' | 'decal' | 'ripple'
  angle?: number
  stretch?: number
}

/** Temporary drawing commands use world coordinates. */
export interface Frame {
  parts: Part[]
  sprites: Sprite[]
  lights: { p: V3; color: number; radius: number; power: number }[]
  water?: { vertices: Float32Array; indices: Uint16Array; color: number }
  grappleOrigin?: V3
}

export interface UIState {
  paused: boolean
  help: boolean
  muted: boolean
  locked: boolean
  touch: boolean
  rebuild: number
}
