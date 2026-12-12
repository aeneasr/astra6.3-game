import type { World } from './types'
import { installTrafficLights } from './streets/furniture'
import { plantTrees } from './streets/greenery'
import { buildHarbour } from './streets/harbour'
import { buildPavement } from './streets/pavement'
import { placeProps } from './streets/props'
import { buildQuays } from './streets/quay'
import { buildSkyline } from './streets/skyline'
import { parkVehicles } from './streets/vehicles'

export function buildStreets({ physics }: World) {
  buildPavement(physics)
  buildQuays(physics)
  buildSkyline(physics)
  buildHarbour(physics)
  installTrafficLights(physics)
  plantTrees(physics)
  parkVehicles(physics)
  placeProps(physics)
}
