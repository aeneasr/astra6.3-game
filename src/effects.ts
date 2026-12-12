import { Downwash } from './effects/downwash'
import { drawGulls } from './effects/gulls'
import { Particles } from './effects/particles'
import { ToolEffects } from './effects/tools'
import { add, clamp, dist, inverse, mul, rng, rotate } from './math'
import { floodHeight } from './transit/water'
import type { Body, Event, Frame, Mat, V3, World } from './types'

const tau = 2 * Math.PI
const up: V3 = [0, 1, 0]
const foam = 0xe7fff9
const dust: Partial<Record<Mat, number>> = {
  concrete: 0xcac0b2, brick: 0xd59875, stone: 0xcabda9, asphalt: 0x9d9792, glass: 0xcae2df,
  metal: 0xa2a2a3, wood: 0xd9b088, leaves: 0xabb679, tile: 0xe5d5c6, rubber: 0x665d5b,
}

function streetPoint([x, , z]: V3): V3 {
  const road = Math.abs(x) < 7 || Math.abs(Math.abs(x) - 44) < 6 ||
    Math.abs(z + 37) < 6 || Math.abs(z - 7) < 6 || Math.abs(z - 51) < 6
  return [x, road ? 0.05 : 0.18, z]
}

export class Effects {
  private fx = new Particles()
  private downwash = new Downwash()
  private tools = new ToolEffects()
  private random = rng(921006)
  private fractures = 12
  private impacts = 7
  private nextSkid = 0
  private nextScrape = 0
  private nextCrash = 0
  private gateJet = 0

  private scatter(speed: number, rise = 0): V3 {
    const azimuth = this.random() * tau
    const vertical = this.random() * 2 - 1
    const radius = speed * Math.sqrt(1 - vertical * vertical)
    return [Math.sin(azimuth) * radius, vertical * speed + rise, Math.cos(azimuth) * radius]
  }

  private sparks(p: V3, count: number, speed: number, bias: V3, delay = 0) {
    const { fx, random } = this
    for (let i = 0; i < count; i++) {
      const v = add(bias, this.scatter(speed * (0.18 + random() * 0.82), 1.8))
      const color = i % 4 === 0 ? 0xffe295 : i % 3 === 0 ? 0xff6a21 : 0xffa634
      fx.spark(p, v, 0.055 + random() * 0.106, 0.32 + random() * 0.94, color, 18, 1.66, delay + random() * 0.055)
    }
  }

  private blast(world: World, event: Event) {
    const { fx, random } = this
    const { p, dir, power, size } = event
    const scale = clamp((size?.[0] ?? 4.8 * Math.sqrt(power)) / 5.2, 0.5, 2.15)
    const water = floodHeight(world, p[0], p[2])
    const submerged = water > p[1] + 0.18
    const center: V3 = dir ? add(p, mul(dir, -0.55)) : [...p]
    center[1] = Math.max(center[1], water + 0.46)
    fx.light(center, 12 * scale, 0.66, 0xff852b, 10.6)
    fx.wave('light', center, 8.6 * scale, 0.14, 0xffdf8d, 2.7)
    fx.wave('ring', center, 18 * scale, 0.28, 0xffe7ad, 0.66)
    if (p[1] < water + 1.8) {
      const floor: V3 = water > 0 ? [p[0], water + 0.07, p[2]] : streetPoint(p)
      fx.wave('ripple', floor, 20 * scale, 0.46, 0xffeac3, 0.66)
      if (water > 0) this.splash(floor, scale * 2.4)
      else {
        fx.scorch(floor, 7.8 * scale)
        fx.light(center, 4.1 * scale, 2.6, 0xff5818, 2.4, 0.32)
        for (let i = 0; i < 10; i++) {
          const ember = add(floor, this.scatter(0.65 + random() * scale * 1.7))
          ember[1] = floor[1] + 0.06
          fx.wave('light', ember, 0.21 + random() * 0.57, 0.86 + random() * 3, 0xff5d18, 0.86, 0.26)
        }
      }
    }
    if (submerged) return

    // A few very fast ejection paths, each followed by a slower, tapered
    // column of fine material. The incandescent gas cools before the dust.
    for (let i = 0; i < 7; i++) {
      const v = this.scatter((13 + random() * 13) * scale, 3.8)
      if (p[1] < 2 && v[1] < 0) v[1] *= -0.42
      fx.cloud('flame', center, mul(v, 0.43), (3.3 + random() * 2.1) * scale,
        0.33 + random() * 0.31, 0xff731c, 0.96, random() * 0.09)
      for (let j = 0; j < 3; j++) {
        const reach = 0.52 + j * 0.32
        fx.cloud('dust', center, mul(v, reach), (4.72 - j * 1.04) * scale,
          1.5 + random() * 0.64 - j * 0.22, i % 2 ? 0xc2b09d : 0x776b64, 0.74, 0.026 * j)
      }
      const root = add(center, mul(v, 0.045))
      fx.cloud('smoke', root, mul(v, 0.32), (5.1 + random() * 2.9) * scale,
        2.1 + random() * 1.1, i % 2 ? 0x544d4e : 0x837564, 0.86, 0.11 + random() * 0.19)
    }
    this.sparks(center, 55 * scale, 39 * scale, dir ? mul(dir, -3) : up)
    for (let i = 0; i < 18; i++) {
      fx.chip(center, this.scatter(5 + random() * 17 * scale, 4.8), 0.067 + random() * 0.19,
        i % 2 ? 0x594a44 : 0x8e8378, 'concrete')
    }
  }

  private fracture(event: Event, range: number) {
    const { fx, random } = this
    const { p, power, color, size, dir = up, material = 'concrete' } = event
    const glass = event.type === 'glass'
    if (material === 'leaves') {
      const crown = add(p, [0, (size?.[1] ?? 5) * 0.38, 0])
      for (let i = 0; i < 32; i++) {
        const source = add(crown, this.scatter(random() * 1.48))
        const v = add(this.scatter(4 + random() * 14, 2), mul(dir, 6))
        fx.chip(source, v, 0.065 + random() * 0.14, i % 2 ? 0x5d843b : color ?? 0x91aa58, 'leaves')
      }
      return
    }
    if (glass && p[1] > 4.5 && size && size[1] > 1.6 && range < 64) {
      for (let i = 0; i < 3; i++) {
        const wind = add(this.scatter(4 + random() * 8, 2.4), mul(dir, 4))
        fx.chip(p, wind, 0.206, i % 2 ? 0xfffcf4 : 0xd7e3e7, 'fabric')
      }
    }
    const metal = material === 'metal' || material === 'paint'
    const pigment = dust[material] ?? 0xc2b39f
    const scale = clamp(Math.sqrt(power), 0.6, 1.25)
    const mist = glass ? 1 : metal ? 2 : 3
    for (let i = 0; i < mist; i++) {
      const v = add(this.scatter(2 + random() * 4, 0.7), mul(dir, 2.5 * scale))
      fx.cloud('dust', p, v, (2.5 + random() * 2.2) * scale, 1.2 + random() * 1.1,
        pigment, glass ? 0.28 : 0.61, random() * 0.14)
    }
    if (metal) this.sparks(p, 14 * scale, 17, mul(dir, 2))
    if (range > 95) return
    const count = (glass ? 16 : 7) * scale * (range < 55 ? 1 : 0.5)
    for (let i = 0; i < count; i++) {
      const origin: V3 = [...p]
      if (size) {
        for (let axis = 0; axis < 3; axis++) origin[axis] += (random() - 0.5) * Math.min(size[axis], 3.2)
      }
      const v = add(this.scatter(3 + 9 * random(), 1.8), mul(dir, 2.9 * scale))
      const tint = glass ? (i % 3 ? 0x85cece : 0xe3ffff) : (i % 3 ? color ?? pigment : pigment)
      fx.chip(origin, v, (0.048 + random() * 0.16) * scale, tint, material)
      if (glass && i % 3 === 0) fx.spark(origin, mul(v, 1.3), 0.086, 0.32 + random() * 0.38, 0xc6faff)
    }
  }

  private impact(world: World, event: Event) {
    const { fx, random } = this
    const { p, dir = up, power, material = 'concrete' } = event
    if (p[1] + 0.08 < floodHeight(world, p[0], p[2])) return
    if (event.body?.kind === 'car' && power > 1.8 && world.time >= this.nextCrash) {
      this.nextCrash = world.time + 0.32
      const contact = add(p, mul(dir, 0.23))
      fx.light(contact, 5.6, 0.23, 0xffae56, 4.2)
      fx.wave('light', contact, 2.8, 0.22, 0xffcd83, 1.3)
      this.sparks(contact, 32, 21, mul(dir, 3.2))
    } else if (material === 'metal' || material === 'paint' || material === 'rubber') {
      this.sparks(p, 5 + power * 5, 8 * power, mul(dir, 1.7))
    }
    const scale = clamp(power, 0.38, 1.8)
    for (let i = 0; i < 1 + Math.floor(power); i++) {
      const v = this.scatter(1.7 + random() * 4 * scale)
      v[1] = Math.abs(v[1]) * 0.45
      fx.cloud('dust', p, v, (1.7 + random() * 1.3) * scale, 0.6 + random() * 0.85,
        dust[material] ?? 0xcac0b2, 0.54)
    }
  }

  private collapse({ p, power, size }: Event) {
    const { fx, random } = this
    const scale = Math.pow(power, 0.36)
    const height = clamp((p[1] - 12) / 21, 0, 1)
    const count = Math.ceil(11 * scale * (1 - 0.44 * height))
    const gravityDelay = size ? 0 : Math.sqrt(Math.max(0, p[1]) / 8)
    const lifetime = (size ? 3.2 : 3.8) - height * 0.82
    for (let i = 0; i < count; i++) {
      const a = tau * (i + random() * 0.65) / count
      const roll = i % 3 !== 2
      const speed = roll ? 8 + random() * 9 : 2 + random() * 7
      const v: V3 = [Math.cos(a) * speed, 0, Math.sin(a) * speed]
      const source = add(p, mul(v, random() * 0.36))
      // When a whole section lands, vent dust along its footprint on the
      // impacted deck. Smaller failures only report the initial release.
      if (size && roll) {
        source[0] += Math.cos(a) * Math.min(size[0] * 0.37, 10)
        source[2] += Math.sin(a) * Math.min(size[2] * 0.37, 10)
      }
      source[1] = roll ? (size ? p[1] : 0) + 0.68 + random() * 2.1 : Math.max(2.4, p[1])
      v[1] = roll ? 2.3 + random() * 4.7 : 6 + random() * 8 - source[1] * 0.88
      const delay = random() * 0.33 + (roll ? gravityDelay * 0.38 : 0)
      const tint = i % 3 === 0 ? 0x988675 : i % 3 === 1 ? 0xb9aa97 : 0xdbcbb1
      const diameter = ((size ? 16 : 14) + random() * 8) * scale
      fx.billow(source, v, diameter, lifetime + random() * 1.36, tint, delay)
    }
    if (!size) return

    // The displaced air turns up along the shrinking outer walls. Tall
    // sections drive a higher crown, which thins before the low street dust.
    const heightFactor = clamp(size[1] / 33, 0, 1)
    const rolls = 4 + Math.round(7 * heightFactor)
    for (let i = 0; i < rolls; i++) {
      const a = tau * (i + random()) / rolls
      const x = Math.cos(a), z = Math.sin(a)
      const source = add(p, [x * size[0] * 0.34, 1.9 + random() * 2.8, z * size[2] * 0.34])
      const speed = 5 + random() * 7
      const lift = 9 + heightFactor * (5 + random() * 9)
      const diameter = 13 + heightFactor * 9 + random() * 8
      fx.billow(source, [x * speed, lift, z * speed], diameter, 2.7 + random() * 0.83,
        i % 2 ? 0xb9a998 : 0xd3c2a8, 0.08 + random() * 0.33)
    }
  }

  private derail({ p }: Event) {
    const { fx, random } = this
    fx.light(p, 14, 0.83, 0xff9852, 11)
    fx.wave('light', p, 6, 0.34, 0xffcb76, 1.1)
    for (let i = 0; i < 6; i++) {
      const source = add(p, [i * 1.4 - 3.5, 0, random() * 2 - 1])
      this.sparks(source, 25, 16, [11, -3, 0], i * 0.096)
      fx.cloud('flame', source, [4.5, -2, random() * 5 - 2.5], 3.8, 0.57, 0xff6a23, 0.91, i * 0.093)
      fx.cloud('smoke', source, [6, 0, random() * 8 - 4], 6.4, 2.72, 0x6a6561, 0.81, i * 0.08 + 0.22)
    }
  }

  private splash(p: V3, power: number) {
    const { fx, random } = this
    const scale = clamp(power, 0.23, 2.6)
    fx.wave('ripple', add(p, [0, 0.072, 0]), 5.7 * scale, 0.92, foam, 0.86)
    for (let i = 0; i < 6 * scale; i++) {
      const v = this.scatter(3.2 * scale, 2 + random() * 4.5 * scale)
      fx.cloud('spray', p, v, (0.8 + random() * 1.1) * scale, 0.45 + random() * 0.61, foam, 0.65, 0, 1.74)
      fx.spark(p, mul(v, 1.54), 0.063 * scale, 0.36 + random() * 0.4, foam, 18, 0.65)
    }
  }

  private footfall(world: World, p: V3, power: number) {
    const { fx, random } = this
    const speed = clamp(power, 0.4, 1.6)
    const momentum = world.player.v
    fx.wave('ripple', p, 0.56 + speed * 0.76, 0.48, foam, 0.33 + 0.23 * speed)
    fx.cloud('spray', p, [0, 0.84, 0], 0.31 + speed * 0.37, 0.18, foam, 0.35, 0, 0.36)
    for (let i = 0; i < 9 * speed; i++) {
      const v = this.scatter(0.8 + random() * 1.34 * speed)
      v[0] -= momentum[0] * 0.17
      v[1] = 0.69 + random() * 1.6 * speed
      v[2] -= momentum[2] * 0.17
      fx.spark(p, v, 0.014 + random() * 0.026, 0.12 + random() * 0.17, foam, 16, 0.37)
    }
  }

  private scrape(world: World, car: Body) {
    const speed = Math.hypot(car.v[0], car.v[2])
    if (speed < 0.6 || world.time < this.nextScrape) return
    this.nextScrape = world.time + clamp(0.35 / speed, 0.04, 0.14)
    // Sample a lower corner in carriage space. Check the surface below it
    // because a derailed wagon can slide on its side or hang over rubble.
    const local = rotate(inverse(car.q), [0, -1, 0])
    for (let i = 0; i < 3; i++) {
      const sign = Math.abs(local[i]) < 0.06 ? Math.sign(this.random() - 0.5) : Math.sign(local[i])
      local[i] = sign * car.size[i] * 0.5
    }
    const origin = add(car.p, rotate(car.q, local))
    origin[1] += 0.38
    const hit = world.physics.ray(origin, [0, -1, 0], 0.77, b => b !== car && b.solid)
    if (!hit || floodHeight(world, hit.p[0], hit.p[2]) > hit.p[1]) return
    const p = add(hit.p, [0, 0.08, 0])
    this.sparks(p, Math.min(10, 3 + speed), 4.7, [-car.v[0] * 0.58, 0.5, -car.v[2] * 0.58])
    this.fx.wave('light', p, 0.84, 0.12, 0xffae56, 0.68)
  }

  private ambient(world: World, dt: number) {
    const { random, fx } = this
    if (this.tools.tow) this.scrape(world, this.tools.tow)
    this.nextSkid -= dt
    if (world.train && this.nextSkid <= 0) {
      const car = Math.floor(random() * 5)
      const axle = random() > 0.5 ? 3.55 : -3.55
      const x = world.train[0] - 11.6 * car + axle
      const p: V3 = [x, 8.63, random() > 0.5 ? 7.9 : 6.1]
      if (Math.abs(x) < 70 && dist(world.camera.p, p) < 80) {
        this.sparks(p, 4, 2.6, [-7, 0, 0])
        fx.wave('light', p, 0.68, 0.12, 0xffaa42, 0.48)
      }
      this.nextSkid = 0.12 + random() * 0.26
    }
    if (this.gateJet > 0) {
      this.gateJet -= dt
      const x = random() * 13 - 6.5
      const p: V3 = [x, 3.5 + random() * 2.3, -67]
      const v: V3 = [x * 0.66, random() * 6.8, 11 + random() * 12]
      fx.cloud('spray', p, v, 3.6 + random() * 2.7, 1.3, foam, 0.71, 0, 1.47)
    }
  }

  step(world: World, dt: number) {
    const { fx } = this
    fx.step(dt)
    this.tools.step(world, fx)
    this.downwash.step(world, fx, dt)
    this.ambient(world, dt)
    // Keep an initial burst, then sample sustained failures. A falling tower
    // can otherwise occupy the whole budget in a single simulation step.
    this.fractures = Math.min(12, this.fractures + dt * 30)
    this.impacts = Math.min(7, this.impacts + dt * 22)
    for (const event of world.physics.events) {
      const { p, power } = event
      switch (event.type) {
        case 'blast': this.blast(world, event); break
        case 'collapse': this.collapse(event); break
        case 'glass':
        case 'fracture':
          if (this.fractures >= 1 || event.material === 'leaves') {
            this.fractures = Math.max(0, this.fractures - 1)
            this.fracture(event, dist(world.camera.p, p))
          }
          break
        case 'impact':
          if (this.impacts >= 1 && (this.impacts > 2 || power > 0.63)) {
            this.impacts--
            this.impact(world, event)
          }
          break
        case 'derail': this.derail(event); break
        case 'flood':
          this.gateJet = 1.25
          this.splash(p, 2.4)
          break
        case 'splash':
          if (event.material && event.material !== 'water') this.footfall(world, p, 1.36 * power)
          else this.splash(p, power)
          break
        case 'step':
        case 'jump':
        case 'land':
          if (p[1] < 0.24) this.footfall(world, streetPoint(p), power)
          break
        case 'pickup':
        case 'complete':
        case 'airlift':
        case 'rebuild': {
          // The hook takes just under half a second to meet the pod eye.
          const hoist = event.type === 'airlift' && event.text === 'hoist'
          if (event.type === 'airlift' && !hoist && event.text !== 'success') break
          const delay = hoist ? 0.46 : 0
          const origin = event.type === 'pickup' ? p : add(p, up)
          fx.wave('ring', origin, 5.6, 0.44, 0x74ffec, 1, delay)
          fx.light(origin, 6.4, 0.8, 0x72ffeb, 4, delay)
          for (let i = 0; i < 26; i++) {
            fx.spark(origin, this.scatter(4.5, 3.7), 0.074, 0.8, i % 3 ? 0xffe887 : 0x64ffea, 5, 1, delay)
          }
          break
        }
      }
    }
  }

  draw(world: World, frame: Frame) {
    drawGulls(world.time, frame)
    this.tools.draw(world, frame)
    this.fx.draw(world.camera, frame)
    if (frame.lights.length > 8) {
      // The forward lighting pass takes eight lights. Prioritize a fresh
      // ignition over dim embers and cells behind the far end of the district.
      const score = (lamp: Frame['lights'][number]) =>
        lamp.power * lamp.radius / (lamp.radius + dist(world.camera.p, lamp.p))
      frame.lights.sort((a, b) => score(b) - score(a))
    }
  }
}
