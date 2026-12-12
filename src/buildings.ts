import type { World } from './types'
import { Space, type Grid, type Plan, type Storey } from './buildings/site'
import { facade } from './buildings/facade'
import { floorPlates, interior } from './buildings/interior'
import { cabinet, roofscape } from './buildings/roof'

const lots: Plan[] = [
  // Union Street. Lumen loses a bay at each setback. Its top corner is open.
  {
    name: 'LUMEN', style: 'lumen', roof: 'beacon', signs: ['CITY POWER', 'GRID OFFICE'],
    colors: [0x195055, 0xe5dcc4, 0x13383e, 0x267274, 0x0b434b],
    x: [-34, -10.35, 6], z: [-27.6, -2.35, 6], levels: 9, rise: 3.55,
    cuts: [[2, 1, 0, 1, 0], [5, 1, 1, 1, 1], [7, 2, 1, 2, 1]],
  }, {
    name: 'ORIOLE', style: 'arches', roof: 'clock', blade: 'JAZZ', signs: ['LIVE JAZZ', 'TICKETS'],
    colors: [0xc26643, 0xf1d3a6, 0x432f32, 0x344653, 0x922f31],
    x: [10.35, 34, 5], z: [-27, -2.4, 5], levels: 5, rise: 3.96,
  }, {
    name: 'MARITIME', style: 'terrace', roof: 'vents',
    colors: [0xb3997f, 0xffedcd, 0x39464a, 0x476879, 0x264449],
    x: [-67.6, -53.4, 3], z: [-26.6, -3.4, 5], levels: 6, rise: 3.65,
    cuts: [[3, 0, 0, 0, 1], [5, 0, 0, 1, 1]],
  }, {
    name: 'OCEANIC', style: 'ribbon', roof: 'radio',
    colors: [0x445462, 0xc3cdd2, 0x2d464b, 0x355f6d, 0x1e7378],
    x: [53.35, 67.7, 3], z: [-26.6, -3, 5], levels: 7, rise: 3.55,
    cuts: [[2, 0, 0, 1, 0], [6, 0, 0, 1, 1]],
  },
  // Bay Avenue, south of the railway.
  {
    name: 'FOUNDRY', style: 'loft', roof: 'tanks', blade: 'MALT', signs: ['MALT HOUSE', 'TAP ROOM'],
    colors: [0x994836, 0xdbc19c, 0x25383d, 0x3e5360, 0x144b48],
    x: [-34.6, -10.35, 5], z: [16.4, 41, 5], levels: 4, rise: 3.8,
    cuts: [[3, 1, 0, 0, 1]],
  }, {
    name: 'CASA AZUL', style: 'terrace', roof: 'vents', blade: 'CAFÉ', signs: ['ROASTERY', 'FRESH COFFEE'],
    colors: [0xb1b5b0, 0xf4e4cb, 0x1e414a, 0x355766, 0xcd5536],
    x: [10.35, 34, 5], z: [16.4, 40.4, 5], levels: 4, rise: 3.8,
    cuts: [[2, 0, 1, 0, 0], [3, 0, 1, 0, 1]],
  }, {
    name: 'INDIGO', style: 'arches', roof: 'radio',
    colors: [0x974637, 0xd7b98c, 0x344149, 0x4c575c, 0x2f476b],
    x: [-67.4, -53.4, 3], z: [17.8, 41, 5], levels: 5, rise: 3.6,
  }, {
    name: 'DIVER SUPPLY', style: 'works', roof: 'tanks',
    colors: [0xb78056, 0xcdb893, 0x345557, 0x405e6b, 0xba432a],
    x: [53.5, 67.6, 3], z: [17, 41, 5], levels: 2, rise: 4.1,
  },
  // Tide Street.
  {
    name: 'TIDELINE', style: 'terrace', roof: 'vents', signs: ['BOOKS', 'PRINTS'],
    colors: [0xd9c699, 0xffefc9, 0x274448, 0x35646a, 0x115e63],
    x: [-34.1, -10.5, 5], z: [-66.3, -46.6, 4], levels: 5, rise: 3.6,
    cuts: [[2, 0, 0, 1, 0], [4, 1, 0, 1, 1]],
  }, {
    name: 'NORTHSTAR', style: 'ribbon', roof: 'radio', signs: ['SHIPPING', 'IMPORTS'],
    colors: [0x777e84, 0xe3e0cf, 0x26374a, 0x3c596c, 0xcd6a2a],
    x: [10.5, 34.3, 5], z: [-66.4, -46.4, 4], levels: 9, rise: 3.65,
    cuts: [[2, 0, 1, 0, 0], [6, 1, 1, 0, 1]],
  }, {
    name: 'CABLE WORKS', style: 'works', roof: 'stacks',
    colors: [0x7d4637, 0xc9a98b, 0x354141, 0x354954, 0xb44b26],
    x: [-67.5, -53.35, 3], z: [-65.8, -46.8, 4], levels: 2, rise: 4.2,
  }, {
    name: 'DOCK STORES', style: 'loft', roof: 'tanks',
    colors: [0xb46a45, 0xd3c5aa, 0x33474a, 0x4b6166, 0x3a5164],
    x: [53.45, 67.4, 3], z: [-65.5, -47, 4], levels: 3, rise: 3.8,
  },
  // Canal Street.
  {
    name: 'SALT MARKET', style: 'loft', roof: 'tanks', signs: ['FISH MARKET', 'OYSTERS'],
    colors: [0x994b37, 0xe8c898, 0x313939, 0x355761, 0xa93926],
    x: [-34, -10.5, 5], z: [60.35, 69.55, 2], levels: 3, rise: 3.65,
  }, {
    name: 'PALOMA', style: 'arches', roof: 'vents', signs: ['CINEMA', 'BOX OFFICE'],
    colors: [0xd59d6e, 0xffebc6, 0x2a484a, 0x375661, 0x056564],
    x: [10.4, 34.2, 5], z: [60.45, 69.6, 2], levels: 4, rise: 3.9,
    cuts: [[3, 1, 1, 0, 0]],
  }, {
    name: 'PIER 12', style: 'works', roof: 'vents',
    colors: [0x3e5863, 0xbcb8a8, 0x2e4149, 0x3f5157, 0xd4742f],
    x: [-67.4, -53.6, 3], z: [60.45, 69.6, 2], levels: 1, rise: 4.2,
  }, {
    name: 'DRY DOCK', style: 'works', roof: 'stacks',
    colors: [0xa86543, 0xddd2b9, 0x47413d, 0x2b4047, 0x307072],
    x: [53.6, 67.4, 3], z: [60.5, 69.5, 2], levels: 2, rise: 3.9,
  },
]

export function buildBuildings(world: World): void {
  lots.forEach((plan, index) => {
    const [west, east, nx] = plan.x
    const [north, south, nz] = plan.z
    let y = 0.17
    let walls: Grid = { left: 0, right: nx, back: 0, front: nz }

    for (let level = 0; level <= plan.levels; ++level) {
      // The larger plate below a setback becomes an accessible terrace.
      const deck = walls
      const cut = plan.cuts?.find(([start]) => start === level)
      if (cut) walls = { left: cut[1], right: nx - cut[2], back: cut[3], front: nz - cut[4] }
      const floor: Storey = {
        plan, level, rise: level ? plan.rise : 4.5, walls, deck,
        dx: (east - west) / nx, dz: (south - north) / nz,
        stairX: Math.floor(nx / 2), stairZ: Math.floor(nz / 2),
        space: new Space(world.physics, index + 1, level, [west, y, north]),
      }
      floorPlates(floor)
      if (level < plan.levels) {
        facade(floor)
        interior(floor)
        if (plan.style === 'lumen' && level === plan.levels - 1) cabinet(floor)
      }
      if (deck !== walls || level === plan.levels) roofscape(floor)
      y += floor.rise
    }
  })
}
