import type { Mat } from '../types'

export const materials = {
  plain: 0, paint: 1, concrete: 2, brick: 3, stone: 4, metal: 5, glass: 6,
  asphalt: 7, sidewalk: 8, wood: 9, leaves: 10, fabric: 11, rubber: 12, glow: 13,
  water: 14, tile: 15, roof: 16, stripe: 17, sand: 18,
} as const satisfies Record<Mat, number>
