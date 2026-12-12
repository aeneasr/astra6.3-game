import { clamp, rng } from '../math'
import { floodHeight } from '../transit/water'
import type { V3, World } from '../types'
import type { Particles } from './particles'

const spray = 0xe2fff8

/** Air deflected by the street rolls away from the rotor axis. New droplets
 * follow the moving aircraft, while the existing wake stays on the surface. */
export class Downwash {
  private random = rng(32915)
  private angle = 0
  private nextRipple = 0
  private budget = 0

  step(world: World, fx: Particles, dt: number) {
    const job = world.airlift
    if (!job) return
    const [x, y, z] = job.helicopter
    const water = floodHeight(world, x, z)
    const strength = clamp((23 + water - y) * 0.12, 0, 1)
    if (!strength || Math.abs(x) > 68) return
    if (water && world.time >= this.nextRipple) {
      fx.wave('ripple', [x, water + 0.087, z], 24, 1.16, spray, 0.88 * strength)
      this.nextRipple = world.time + 0.26
    }

    const { random } = this
    this.budget += dt * strength * (water ? 104 : 61)
    while (this.budget >= 1) {
      this.budget--
      // The golden angle distributes samples around the disk even at low rates.
      this.angle += 2.399963
      const theta = this.angle + random() * 0.38
      const dx = Math.cos(theta), dz = Math.sin(theta)
      const r = 2.7 + 2.2 * random()
      const p: V3 = [x + r * dx, 0, z + r * dz]
      const level = floodHeight(world, p[0], p[2])
      p[1] = level + 0.15
      const speed = (10 + 12 * random()) * strength
      const v: V3 = [(dx - dz * 0.31) * speed, 0, (dz + dx * 0.31) * speed]
      if (level) {
        v[1] = 1.6 + random() * 3.7
        fx.cloud('spray', p, v, 2.5 + 2.3 * random(), 0.62, spray, 0.51 * strength, 0, 0.45)
        const trail: V3 = [v[0] * 0.85, v[1] * 1.1, v[2] * 0.85]
        fx.spark(p, trail, 0.024 + random() * 0.041, 0.38, spray, 17, 0.31 * strength)
      } else {
        v[1] = 0.21 + random() * 2.1
        fx.cloud('dust', p, v, 3.2 + 2.8 * random(), 0.84, 0xd4cabb, 0.29 * strength, 0, 0.38)
      }
    }
  }
}
