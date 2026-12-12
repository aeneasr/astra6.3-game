import { add, clamp, cross, dist, dot, IDENTITY, len, mix3, mul, norm, rng, sub } from './math'
import type { Body, BodySpec, Event, Hit, Physics, V3 } from './types'
import { advance, balanced, contact, ground, limit, push, resolve, seat, type Contact } from './physics/contact'
import { fragments, health, mass, surface } from './physics/fracture'
import { FallingSection } from './physics/section'
import { Box, Grid } from './physics/spatial'
import { Supports } from './physics/support'

function create(spec: BodySpec, id: number): Body {
  const hp = spec.hp ?? health[spec.kind]
  return {
    ...spec, id, hp, maxHp: hp, q: spec.q ?? IDENTITY,
    solid: spec.solid ?? (spec.kind !== 'decor' && spec.kind !== 'cell'),
    kinematic: spec.kinematic ?? false, mass: spec.mass ?? mass(spec),
    dynamic: false, dead: false, v: [0, 0, 0], spin: [0, 0, 0],
  }
}

const solid = (body: Body) => body.solid

/** Fixed-step rigid bodies and structural destruction, independent of rendering. */
export class RigidWorld implements Physics {
  readonly bodies: Body[] = []
  readonly events: Event[] = []
  destroyed = 0

  private readonly groundPlane = create({ kind: 'terrain', p: [0, 0, 0], size: [140, 0, 144], parts: [] }, 0)
  private readonly grid = new Grid()
  private readonly moving = new Set<Box>()
  private readonly supports = new Supports()
  private readonly sections = new Set<FallingSection>()
  private readonly random = rng(0x71de)
  private nextId = 1
  private now = 0
  private collapseAfter = 0
  private impacts = 0
  private fractures = 0
  private awake = 0
  private rubble = 0
  private removed = false

  add(spec: BodySpec) {
    const body = create(spec, this.nextId++)
    this.bodies.push(body)
    if (body.solid || body.kind !== 'decor' || Number.isFinite(body.hp)) {
      const box = this.grid.insert(body)
      this.supports.add(box)
    }
    if (body.kind === 'rubble') this.rubble++
    return body
  }

  remove(body: Body) {
    if (body.dead || body === this.groundPlane) return
    this.supports.detach(body, this.now)
    body.dead = true
    this.removed = true
    const box = this.grid.boxes.get(body)
    if (box) {
      this.grid.remove(box)
      this.moving.delete(box)
      if (body.dynamic && !box.grouped && !box.asleep) this.awake--
    }
    if (body.kind === 'rubble') this.rubble--
  }

  release(body: Body, velocity?: V3, spin?: V3) {
    const box = this.grid.boxes.get(body)
    if (!box || body.dead || !Number.isFinite(body.hp)) return
    if (!body.dynamic || box.grouped) {
      this.supports.detach(body, this.now)
      box.grouped = false
      body.kinematic = false
      body.dynamic = true
      this.moving.add(box)
      this.awake++
    } else if (box.asleep) this.awake++
    box.asleep = false
    box.idle = 0
    if (velocity) {
      body.v = [...velocity]
      box.impactAfter = this.now
    }
    if (spin) body.spin = [...spin]
    this.grid.sync(box)
  }

  query(center: V3, size: V3) {
    this.grid.refresh()
    const found: Body[] = []
    for (const box of this.grid.nearby(center, mul(size, 0.5))) {
      if (box.body.solid) found.push(box.body)
    }
    return found
  }

  ray(origin: V3, dir: V3, max: number, filter = solid): Hit | null {
    this.grid.refresh()
    let plane: Hit | null = null
    if (dir[1] < 0 && origin[1] >= 0 && filter(this.groundPlane)) {
      const distance = -origin[1] / dir[1]
      const p = add(origin, mul(dir, distance))
      if (distance <= max && Math.abs(p[0]) <= 70 && Math.abs(p[2]) <= 72) {
        plane = { body: this.groundPlane, normal: [0, 1, 0], p, distance }
      }
    }
    return this.grid.ray(origin, dir, plane?.distance ?? max, filter) ?? plane
  }

  blast(p: V3, radius: number, power: number, dir?: V3) {
    if (radius <= 0 || power <= 0) return
    this.grid.refresh()
    const size: V3 = [radius, radius, radius]
    this.events.push({ type: 'blast', p, dir, size, power: power / 120 })
    // Take a snapshot before fracturing. New fragments must not receive the
    // same impulse twice. Distance is to the box surface, not the pivot.
    const nearby = this.grid.nearby(p, size)
    nearby.sort((a, b) => dist(a.body.p, p) - dist(b.body.p, p))
    for (const box of nearby) {
      const b = box.body
      if (!Number.isFinite(b.hp)) continue
      const point = box.closest(p)
      const distance = dist(point, p)
      if (distance >= radius) continue
      const strength = power * (1 - (distance / radius) ** 2) ** 2
      let normal = norm(sub(b.p, p))
      if (dir) normal = add(normal, mul(dir, 0.28))
      normal[1] += 0.48
      const kick = Math.min(42, strength * 0.17) * clamp((120 / b.mass) ** 0.18, 0.46, 1.3)
      this.damage(b, strength, point, mul(norm(normal), kick))
    }
  }

  damage(body: Body, power: number, point: V3, impulse?: V3) {
    if (body.dead || !Number.isFinite(body.hp) || power <= 0) return
    body.hp = Math.max(0, body.hp - power)
    if (!body.hp) {
      this.breakApart(body, point, impulse ?? [0, 0, 0])
      return
    }
    if (!impulse) return
    const loose = body.kind === 'car' || body.kind === 'tree' || (body.kind === 'prop' && !body.building)
    if (loose && !body.dynamic && len(impulse) > 2.5) this.release(body)
    if (body.dynamic) {
      const box = this.grid.boxes.get(body)!
      if (box.grouped) {
        if (len(impulse) < 3) return
        this.release(body)
      }
      push(box, point, impulse)
    }
  }

  private scatter(scale: number): V3 {
    return [(this.random() - 0.5) * scale, (this.random() - 0.5) * scale, (this.random() - 0.5) * scale]
  }

  private breakApart(body: Body, point: V3, impulse: V3) {
    this.remove(body)
    if (body.kind === 'rubble') return
    this.destroyed++
    const speed = len(impulse)
    if (this.fractures++ < 10 || body.kind === 'tree') {
      const { mat, color } = surface(body)
      const glass = body.kind === 'window' || mat === 'glass'
      this.events.push({
        type: glass ? 'glass' : 'fracture', p: body.p, size: body.size, dir: norm(impulse),
        material: glass ? 'glass' : body.kind === 'tree' ? 'leaves' : mat,
        color, power: clamp(0.35 + body.mass / 1800 + speed / 50, 0.3, 1.5),
      })
    }
    // Under sustained demolition, keep the energy and dust of each failure
    // but spend the rigid body budget on progressively larger fragments.
    const keep = body.kind === 'slab' || (body.kind === 'column' && this.random() < 0.36) ||
      (body.kind === 'window' && this.random() < 0.22) || (body.kind === 'wall' && this.random() < 0.15)
    const budget = this.awake < 100 ? 15 : this.awake < 165 ? 5 : this.awake < 230 ? 2 : keep && this.awake < 460 ? 1 : 0
    for (const spec of fragments(body, budget, this.random)) {
      const piece = this.add(spec)
      const radial = norm(add(sub(piece.p, point), this.scatter(1.6)))
      const carry = add(body.v, cross(body.spin, sub(piece.p, body.p)))
      const kick = mul(impulse, this.random() < 0.26 ? -0.55 : 0.48)
      const scatter = mul(radial, 1.4 + speed * (0.32 + this.random() * 0.54))
      const v = add(carry, add(kick, scatter))
      v[1] += 0.7 + speed * 0.19
      if (body.dynamic && body.v[1] < -7) {
        const spray = Math.min(5, -body.v[1] * 0.25)
        v[0] += (this.random() - 0.5) * spray
        v[2] += (this.random() - 0.5) * spray
      }
      this.release(piece, v, add(body.spin, this.scatter(5 + speed * 0.56)))
      this.grid.boxes.get(piece)!.source = body.id
    }
  }

  private drop = (body: Body) => {
    const light = body.kind === 'window' || body.kind === 'prop'
    if (this.awake > 340 || (light && this.awake > 240)) {
      this.damage(body, body.hp, body.p)
      return
    }
    const v = this.scatter(2.2)
    v[1] = -1.2
    const spin = this.scatter(body.kind === 'slab' ? 0.86 : 1.4)
    if (body.kind === 'column' && !body.dynamic) {
      // The unsupported piers buckle under the departing frame.
      const angle = this.random() * Math.PI * 2
      const speed = 3.2 + 3.4 * this.random()
      v[0] = Math.sin(angle) * speed
      v[2] = Math.cos(angle) * speed
      spin[0] = 2 * v[2] / body.size[1]
      spin[2] = -2 * v[0] / body.size[1]
      if (this.random() < 0.35) {
        this.damage(body, body.hp, body.p, v)
        return
      }
    }
    this.release(body, add(body.v, v), add(body.spin, spin))
    this.grid.boxes.get(body)!.age = 0.1
  }

  private collapse = (body: Body, count: number) => {
    if (this.now < this.collapseAfter) return
    this.collapseAfter = this.now + 0.32
    this.events.push({ type: 'collapse', p: body.p, power: clamp(count / 10, 1, 3) })
  }

  /** Fracture weak panels before computing a rebound. The energy spent opening
   * the gap reduces forward speed. An off-centre hit also rolls the vehicle. */
  private penetrate(a: Box, b: Box, hit: Contact) {
    const vehicle = a.body, target = b.body
    if (target.dynamic || target.kinematic || !Number.isFinite(target.hp)) return false
    const speed = -dot(vehicle.v, hit.normal)
    if (speed < 6) return false
    if (target.kind === 'car') {
      this.release(target)
      return false
    }
    if (target.kind !== 'wall' && target.kind !== 'window' && target.kind !== 'column' &&
        target.kind !== 'tree' && target.kind !== 'prop') return false
    const resistance = target.kind === 'window' ? 140 : target.kind === 'column' ? 510 : 300
    const energy = 0.5 * vehicle.mass * speed * speed
    const work = target.hp * resistance
    if (energy <= work) return false
    const retained = Math.sqrt((energy - work) * 2 / vehicle.mass) * vehicle.mass / (vehicle.mass + target.mass)
    const loss = speed - retained
    push(a, mix3(vehicle.p, hit.point, 0.35), mul(hit.normal, loss))
    vehicle.spin = limit(vehicle.spin, 5)
    this.damage(target, target.hp, hit.point, mul(hit.normal, -Math.min(25, speed * 0.72)))
    this.impact(a, b, speed, hit.point, hit.normal)
    return true
  }

  private impact(a: Box, b: Box | null, speed: number, p: V3, normal: V3) {
    if (speed < 3.8 || a.age < 0.055 || this.now < a.impactAfter) return
    a.impactAfter = this.now + 0.12
    const body = a.body, target = b?.body
    const energy = speed * speed * body.mass
    const car = body.kind === 'car' ? body : target?.kind === 'car' && body.kind !== 'rubble' ? target : undefined
    if (this.impacts++ < 4 || car) {
      const { mat, color } = surface(body)
      this.events.push({
        type: 'impact', body: car, p, dir: normal, material: mat, color,
        power: clamp(Math.sqrt(energy / 35000), 0.3, 2),
      })
    }
    if (speed < 6.5) return
    if (target?.kind === 'train' && target.kinematic && speed > 9 &&
        (body.kind === 'car' || body.kind === 'slab')) {
      this.damage(target, Math.min(145, energy / 1400), p)
    } else if (target && !target.dead && Number.isFinite(target.hp) && target.kind !== 'train' &&
               target.kind !== 'car' && target.kind !== 'rubble' && energy > 3500) {
      const damage = Math.min(body.kind === 'rubble' ? 26 : 165, energy / 850)
      this.damage(target, damage, p, mul(normal, -Math.min(14, energy / 8500)))
    }
    if (body.kind === 'car' || body.kind === 'train') {
      if (target?.kind === 'rubble' || (body.kind === 'train' && a.age < 2.5)) return
      this.damage(body, Math.min(speed * speed * 0.055, 19), p)
    } else if (body.kind !== 'rubble') {
      const strain = body.kind === 'slab' ? 0.58 : 1.1
      this.damage(body, speed * speed * strain, p, mul(normal, speed * 0.28))
    }
  }

  private move(a: Box, dt: number, sweep: boolean) {
    const body = a.body
    const vehicle = body.kind === 'car' || body.kind === 'train'
    const points: V3[] | undefined = vehicle || body.kind === 'rail' ? [] : undefined
    let beds: Box[] | undefined
    let flat = false
    let contacts = 0
    advance(body, dt)
    a.advanced = this.now
    this.grid.sync(a)
    const candidates = this.grid.nearby(body.p, a.extent)
    for (const b of candidates) {
      if (b === a || b.body.dead || !b.body.solid) continue
      // Resolve each moving pair after both transforms advance. A fast
      // fragment must still check its intermediate positions.
      if (!sweep && b.body.dynamic && !b.asleep && !b.grouped && b.advanced !== this.now) continue
      if (a.source >= 0 && a.source === b.source && a.age < 0.12) continue
      const hit = contact(a, b)
      if (!hit) continue
      if (vehicle && this.penetrate(a, b, hit)) {
        if (body.dead) return
        continue
      }
      const speed = resolve(a, b, hit)
      contacts++
      if (b.body.dynamic && !b.asleep) this.grid.relocate(b)
      if (hit.normal[1] > 0.55 && !b.body.kinematic && (!b.body.dynamic || b.asleep)) {
        beds ??= []
        beds.push(b)
        points?.push(hit.point)
        if (hit.normal[1] > 0.998) {
          const nearest = b.closest(body.p)
          flat = Math.abs(nearest[0] - body.p[0]) < 0.1 && Math.abs(nearest[2] - body.p[2]) < 0.1
        }
      }
      this.impact(a, b, speed, hit.point, hit.normal)
      if (body.dead) return
    }
    const floor = ground(a)
    if (floor) {
      const speed = resolve(a, null, floor)
      this.impact(a, null, speed, floor.point, floor.normal)
      if (body.dead) return
      contacts++
      flat = true
      points?.push(floor.point)
    }
    if (body.p[1] < -12) {
      this.remove(body)
      return
    }
    const slow = dot(body.v, body.v) < 7 && dot(body.spin, body.spin) < 6
    let resting = !!(beds || floor) && slow
    if (resting && points) {
      resting = points.length === 1 && flat ? seat(a) : balanced(body.p, points)
    } else if (resting && flat && contacts === 1) resting = seat(a)
    if (resting) {
      // Cancel residual downward motion at a resting contact. Otherwise a
      // pile can keep its lowest layer vibrating under the weight above.
      if (body.v[1] < 0) body.v[1] *= 0.25
      if (!vehicle) body.v = mul(body.v, 0.82)
      body.spin = mul(body.spin, 0.81)
    }
    const sliding = vehicle && body.v[0] ** 2 + body.v[2] ** 2 > 0.0016
    if (resting && !sliding && dot(body.v, body.v) < 0.7 && dot(body.spin, body.spin) < 0.8) {
      a.idle += dt
      if (a.idle > 0.16) {
        body.v = [0, 0, 0]
        body.spin = [0, 0, 0]
        a.asleep = true
        a.beds = beds
      }
    } else a.idle = Math.max(0, a.idle - 2 * dt)
    this.grid.relocate(a)
  }

  step(dt: number) {
    this.now += dt
    this.grid.refresh()
    this.supports.step(this.now, this.drop, this.collapse, (members, offset, bed) =>
      this.sections.add(new FallingSection(members, offset, bed, this.random)))
    for (const section of this.sections) {
      if (!section.step(dt, this.grid, this.drop, this.events)) this.sections.delete(section)
    }
    for (const vehicle of this.grid.driven) {
      if (!vehicle.body.solid || !dot(vehicle.body.v, vehicle.body.v)) continue
      for (const other of this.grid.nearby(vehicle.body.p, vehicle.extent)) {
        if (other.asleep) other.asleep = false
      }
    }
    const active: Box[] = []
    for (const box of this.moving) {
      const { v, spin } = box.body
      // Recheck the body below a sleeper. Towing it or breaking it dislodges
      // the stack without waking an entire district for each local blast.
      if (box.asleep && !dot(v, v) && !dot(spin, spin) &&
          !box.beds?.some(bed => bed.body.dead || (bed.body.dynamic && !bed.asleep))) continue
      if (box.asleep) box.idle = 0
      box.asleep = false
      box.beds = undefined
      active.push(box)
    }
    this.awake = active.length
    for (const box of active) {
      if (box.body.dead) continue
      box.age += dt
      // Shorter sweeps keep a fast sliver from crossing a thin floor in one tick.
      const width = Math.max(0.22, Math.min(...box.body.size))
      const steps = clamp(Math.ceil(len(box.body.v) * dt / width), 1, 4)
      for (let i = 0; i < steps && !box.body.dead; i++) this.move(box, dt / steps, steps > 1)
    }
    if (this.rubble > 1700) {
      for (const box of this.moving) {
        if (box.asleep && box.body.kind === 'rubble') this.remove(box.body)
        if (this.rubble <= 1700) break
      }
    }
    if (this.removed) {
      let i = 0
      for (const body of this.bodies) if (!body.dead) this.bodies[i++] = body
      this.bodies.length = i
      this.removed = false
    }
    this.fractures = 0
    this.impacts = 0
  }
}
