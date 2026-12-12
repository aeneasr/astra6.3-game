import { add, clamp, cross, dot, euler, forward, mul, rng } from '../math'
import type { Camera, Frame, Mat, Part, Sprite, V3 } from '../types'

const tau = Math.PI * 2
const still: V3 = [0, 0, 0]

type Cloud = 'dust' | 'smoke' | 'flame' | 'spray'
interface Particle extends Sprite {
  v: V3
  age: number
  life: number
  width: number
  opacity: number
  spin: number
  gravity: number
  drag: number
  angle: number
  billow: boolean
}

interface Chip extends Part {
  v: V3
  age: number
  life: number
  width: number
  spin: V3
  seed: number
}

// Each group has a hard capacity. Keep live items in a dense prefix and reuse
// expired slots. A burst can replace older items without growing the buffers.
class Pool<T> {
  readonly items: T[] = []
  count = 0
  private next = 0

  constructor(private limit: number, private create: () => T) {}

  take() {
    if (this.count === this.limit) return this.items[this.next++ % this.limit]
    const index = this.count++
    return this.items[index] ??= this.create()
  }

  drop(i: number) {
    const item = this.items[i]
    this.items[i] = this.items[--this.count]
    this.items[this.count] = item
  }
}

function makeParticle(): Particle {
  return {
    p: [0, 0, 0], v: still, kind: 'dust', size: 0, alpha: 0, color: 0,
    age: 0, life: 0, angle: 0, spin: 0, drag: 0, gravity: 0, width: 0, opacity: 0, billow: false,
  }
}

function move(p: V3, v: V3, dt: number) {
  p[0] += v[0] * dt
  p[1] += v[1] * dt
  p[2] += v[2] * dt
}

function depth(p: V3, eye: V3, direction: V3) {
  return (p[0] - eye[0]) * direction[0] + (p[1] - eye[1]) * direction[1] + (p[2] - eye[2]) * direction[2]
}

export class Particles {
  private random = rng(76219)
  private clouds = new Pool(610, makeParticle)
  private sparks = new Pool(630, makeParticle)
  private flashes = new Pool(96, makeParticle)
  private marks = new Pool(30, makeParticle)
  private chips = new Pool<Chip>(280, () => ({
    p: still, size: [0, 0, 0], color: 0, v: still, spin: still, age: 0, life: 0, width: 0, seed: 0,
  }))
  private lamps = new Pool<Frame['lights'][number] & { age: number, life: number, peak: number }>(32,
    () => ({ p: still, color: 0, power: 0, radius: 0, age: 0, life: 0, peak: 0 }))

  private sprite(pool: Pool<Particle>, kind: Sprite['kind'], p: V3, size: number, life: number,
                 color: number, alpha: number, delay: number) {
    const s = pool.take()
    s.kind = kind
    s.p[0] = p[0]
    s.p[1] = p[1]
    s.p[2] = p[2]
    s.width = size
    s.age = -delay
    s.life = life
    s.color = color
    s.opacity = alpha
    s.angle = 0
    s.stretch = 1
    s.billow = false
    return s
  }

  cloud(kind: Cloud, p: V3, v: V3, size: number, life: number, color: number, alpha: number,
        delay = 0, stretch = 1) {
    const s = this.sprite(this.clouds, kind, p, size, life, color, alpha, delay)
    s.v = v
    const roll = stretch < 1 ? 0.066 : kind === 'spray' ? 0.14 : 1
    s.angle = tau * (8 * Math.floor(this.random() * 4) + (this.random() - 0.5) * roll)
    s.spin = (this.random() - 0.5) * (kind === 'flame' ? 4.5 : kind === 'spray' ? 0.6 : 1.7)
    s.drag = kind === 'spray' ? 0.78 : 1.9 + this.random() * 1.5
    s.gravity = kind === 'spray' ? 12 : kind === 'dust' ? -1.2 : -7.5
    s.stretch = stretch
  }

  // The larger pressure fronts keep their momentum longer than individual
  // puffs. They spread out under falling slabs before the sea breeze takes over.
  billow(p: V3, v: V3, size: number, life: number, color: number, delay: number) {
    const s = this.sprite(this.clouds, 'dust', p, size, life, color, 0.94, delay)
    s.v = v
    s.billow = true
    s.angle = tau * (8 * Math.floor(this.random() * 4) + this.random())
    s.spin = -Math.sign(v[0]) * (0.25 + 0.46 * this.random())
    s.drag = 0.83 + this.random() * 0.53
    s.gravity = -0.75
    s.stretch = 0.78 + this.random() * 0.39
  }

  spark(p: V3, v: V3, size: number, life: number, color: number, gravity = 15, alpha = 1, delay = 0) {
    const s = this.sprite(this.sparks, 'spark', p, size, life, color, alpha, delay)
    s.v = v
    s.gravity = gravity
    s.drag = 0.9 + this.random() * 1.3
  }

  chip(p: V3, v: V3, width: number, color: number, mat: Mat) {
    const c = this.chips.take()
    c.p = [...p]
    c.v = v
    c.color = color
    c.mat = mat
    c.width = width
    c.shape = mat !== 'fabric' && this.random() < 0.67 ? 'wedge' : 'box'
    c.seed = this.random() * tau
    c.spin = [this.random() * 26 - 13, this.random() * 30 - 15, this.random() * 24 - 12]
    c.age = 0
    c.life = mat === 'leaves' || mat === 'fabric'
      ? 2.4 + this.random() * 2.5
      : 1.15 + this.random() * 1.1 + Math.min(p[1] * 0.09, 1.4)
  }

  wave(kind: 'light' | 'ripple' | 'ring', p: V3, size: number, life: number, color: number, alpha: number, delay = 0) {
    this.sprite(this.flashes, kind, p, size, life, color, alpha, delay)
  }

  scorch(p: V3, size: number) {
    const s = this.sprite(this.marks, 'decal', p, size, 90, 0x170f13, 0.89, 0)
    s.angle = this.random() * tau * 32
    s.stretch = 0.78 + this.random() * 0.44
  }

  light(p: V3, radius: number, life: number, color: number, power: number, delay = 0) {
    const lamp = this.lamps.take()
    lamp.p = [...p]
    lamp.radius = radius
    lamp.life = life
    lamp.age = -delay
    lamp.color = color
    lamp.peak = power
  }

  step(dt: number) {
    for (let i = this.clouds.count - 1; i >= 0; i--) {
      const s = this.clouds.items[i]
      s.age += dt
      if (s.age < 0) continue
      if (s.age >= s.life) {
        this.clouds.drop(i)
        continue
      }
      const { p, v } = s
      const drag = dt * s.drag
      const wind = s.kind === 'spray' ? 0 : s.billow ? 2.3 : 0.94
      v[0] += (wind - v[0]) * drag
      v[1] -= (s.gravity + s.drag * v[1]) * dt
      v[2] += (wind * 0.4 - v[2]) * drag
      move(p, v, dt)
      if (p[1] < 0.08 && v[1] < 0) {
        if (s.kind === 'spray') this.clouds.drop(i)
        else {
          p[1] = 0.08
          v[1] *= -0.22
        }
      }
      s.angle += s.spin * dt
    }

    for (let i = this.sparks.count - 1; i >= 0; i--) {
      const s = this.sparks.items[i]
      s.age += dt
      if (s.age < 0) continue
      if (s.age >= s.life) {
        this.sparks.drop(i)
        continue
      }
      const { p, v } = s
      const drag = 1 - s.drag * dt
      v[0] *= drag
      v[1] = v[1] * drag - s.gravity * dt
      v[2] *= drag
      move(p, v, dt)
      if (p[1] < 0.04 && v[1] < 0) {
        p[1] = 0.04
        v[1] *= -0.48
        s.opacity *= 0.66
      }
    }

    for (let i = this.chips.count - 1; i >= 0; i--) {
      const c = this.chips.items[i]
      c.age += dt
      if (c.age >= c.life) {
        this.chips.drop(i)
        continue
      }
      const { p, v } = c
      if (c.mat === 'fabric' || c.mat === 'leaves') {
        const phase = c.seed + c.age * 4
        v[0] += (1.3 + 2.7 * Math.cos(phase) - v[0]) * 2.5 * dt
        v[1] += (-1.9 + 1.4 * Math.sin(phase * 2) - v[1]) * 2.5 * dt
        v[2] += (0.6 + 2.4 * Math.sin(phase) - v[2]) * 2.5 * dt
      } else v[1] -= 16 * dt
      move(p, v, dt)
      if (p[1] < c.width * 0.34 && v[1] < 0) {
        p[1] = c.width * 0.34
        v[1] *= -0.33
        v[0] *= 0.57
        v[2] *= 0.57
        if (v[1] < 1.4) c.life = Math.min(c.life, c.age + 0.26)
      }
    }
    for (const pool of [this.flashes, this.marks, this.lamps]) {
      for (let i = pool.count - 1; i >= 0; i--) {
        const s = pool.items[i]
        s.age += dt
        if (s.age >= s.life) pool.drop(i)
      }
    }
  }

  draw(camera: Camera, frame: Frame) {
    const f = forward(camera.yaw, camera.pitch)
    const base: V3 = [Math.cos(camera.yaw), 0, Math.sin(camera.yaw)]
    const right = add(mul(base, Math.cos(camera.roll)), mul(cross(f, base), Math.sin(camera.roll)))
    const up = cross(right, f)

    for (let i = 0; i < this.clouds.count; i++) {
      const s = this.clouds.items[i]
      if (s.age < 0) continue
      const t = s.age / s.life
      const fire = s.kind === 'flame'
      const d = depth(s.p, camera.p, f)
      s.size = s.width * (1 - (fire ? 0.65 : 0.78) * (1 - t) ** (fire ? 3.5 : 2.2))
      // Prevent a close puff from turning the screen into an opaque square.
      const near = clamp((d - 0.32) / s.size - (s.billow ? 0.86 : 0.52), 0, 1)
      if (near === 0 || s.size < d * 0.001) continue
      const fadeIn = fire ? 1 : Math.min(1, t * 9)
      s.alpha = s.opacity * near * fadeIn * (1 - t * t) ** (fire ? 1.15 : s.billow ? 1.35 : 2.2)
      if (s.alpha > 0.012) frame.sprites.push(s)
    }
    for (let i = 0; i < this.sparks.count; i++) {
      const s = this.sparks.items[i]
      if (s.age < 0) continue
      const d = depth(s.p, camera.p, f)
      if (d < 0.25 || s.width < d * 0.00055) continue
      const dx = dot(s.v, right), dy = dot(s.v, up)
      const t = s.age / s.life
      s.angle = Math.atan2(-dx, dy)
      s.size = Math.max(s.width * (1 - 0.54 * t), d * 0.0024)
      s.stretch = 1.35 + Math.sqrt(dx * dx + dy * dy) * 0.037 / s.size
      s.alpha = s.opacity * (1 - t * t)
      frame.sprites.push(s)
    }
    for (let i = 0; i < this.chips.count; i++) {
      const c = this.chips.items[i]
      const d = depth(c.p, camera.p, f)
      if (d < 0.24 || c.width < d * 0.0016) continue
      const glass = c.mat === 'glass'
      const width = c.width * Math.min(1, (c.life - c.age) * 5)
      const a = c.age
      c.size[0] = width
      const flat = c.mat === 'fabric' || c.mat === 'leaves'
      c.size[1] = width * (glass ? 0.07 : flat ? 0.023 : 0.48)
      c.size[2] = width * (glass ? 1.71 : flat ? 1.42 : 0.74 + 0.11 * c.seed)
      c.q = euler(c.seed + c.spin[0] * a, c.spin[1] * a, c.spin[2] * a)
      c.glow = glass ? Math.max(0, Math.sin(c.spin[1] * a + c.seed)) ** 22 * 2.7 : 0
      frame.parts.push(c)
    }
    for (const pool of [this.flashes, this.marks]) {
      for (let i = 0; i < pool.count; i++) {
        const s = pool.items[i]
        if (s.age < 0) continue
        const t = s.age / s.life
        const fixed = s.kind === 'decal'
        s.alpha = s.opacity * (fixed ? 1 - t ** 5 : (1 - t) ** 1.45)
        s.size = s.width * (fixed ? 1 : 1 - (s.kind === 'light' ? 0.4 : 0.88) * (1 - t) ** 2)
        frame.sprites.push(s)
      }
    }
    for (let i = 0; i < this.lamps.count; i++) {
      const lamp = this.lamps.items[i]
      if (lamp.age < 0) continue
      lamp.power = lamp.peak * (1 - lamp.age / lamp.life) ** 2
      if (lamp.power > 0.04) frame.lights.push(lamp)
    }
  }
}
