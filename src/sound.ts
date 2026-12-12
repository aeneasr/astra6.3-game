import { airliftTiming } from './airlift'
import { clamp, dist, len } from './math'
import { makeBank } from './sound/bank'
import { Mixer } from './sound/mixer'
import { crestZ } from './transit/water'
import { tagLimit, type AirliftState, type Body, type Event, type EventType, type Mat, type V3, type World } from './types'

const spacing: Partial<Record<EventType, number>> = {
  blast: .09, collapse: .34, fracture: .15, impact: .064, glass: .19, splash: .123,
}

function material(mat: Mat | undefined) {
  if (mat === 'glass' || mat === 'tile') return 'glass'
  if (mat === 'metal' || mat === 'paint') return 'metal'
  if (mat === 'wood' || mat === 'leaves' || mat === 'fabric') return 'wood'
  return 'stone'
}

export class Sound {
  private readonly bank = typeof AudioContext === 'undefined' ? null : makeBank()
  private mix?: Mixer
  private muted = false
  private paused = false
  private next: Partial<Record<EventType, number>> = {}
  private readonly loudest = new Map<EventType, Event>()
  private load = 0
  private ambienceAt = 0
  private hornAt = 0
  private chipAt = 0
  private tower?: { p: V3, after: number }
  private car?: { body: Body, release: number }
  private held?: Body
  private scrapeAt = 0
  private flight?: { phase: AirliftState['phase'], since: number }
  private shipAt = 12
  private grappling = false
  private foot = 1

  unlock() {
    if (!this.bank) return
    if (!this.mix) {
      this.mix = new Mixer(new AudioContext({ latencyHint: 'interactive' }), this.bank)
      this.mix.silence(this.muted || this.paused)
    }
    const ctx = this.mix.ctx
    if (ctx.state !== 'running') void ctx.resume().catch(() => {})
  }

  setMuted(muted: boolean) {
    this.muted = muted
    this.mix?.silence(this.muted || this.paused)
  }

  setPaused(paused: boolean) {
    this.paused = paused
    this.mix?.silence(this.muted || this.paused)
  }

  reset() {
    this.mix?.reset()
    this.next = {}
    this.load = 0
    this.ambienceAt = this.hornAt = 0
    this.chipAt = 0
    this.tower = undefined
    this.car = undefined
    this.held = undefined
    this.flight = undefined
    this.shipAt = 12
    this.grappling = false
  }

  step(world: World, dt: number) {
    const mix = this.mix
    if (!mix || this.paused) return
    // Grips and flights can start or end while the player has muted the game.
    if (!world.player.tether || this.held?.dead) {
      if (this.held?.kind === 'train') mix.loops.cable.update(0)
      this.held = undefined
    } else if (!this.held) {
      this.held = world.physics.events.find(e => e.type === 'tether')?.body
      this.scrapeAt = world.time + .165
    }
    if (world.airlift && this.flight?.phase !== world.airlift.phase) {
      this.flight = { phase: world.airlift.phase, since: world.time }
    } else if (!world.airlift && this.flight) {
      mix.fly(null, world.time)
      this.flight = undefined
    }
    // Audio time stops during an interruption. Do not queue old collisions
    // to play together on the first frame after the device resumes.
    if (this.muted || mix.ctx.state !== 'running') return
    const speed = world.slow ? .57 : 1
    // The chase camera waits briefly after release to clear close obstacles.
    if (this.car && !world.aerial && world.time - this.car.release > .2) this.car = undefined
    mix.listen(world.camera, world.aerial && !this.car, speed)
    if (this.car?.body.dead) {
      const { p } = this.car.body
      if (world.aerial && p[1] > 0) {
        mix.play('landing', p, .64, 1.48)
        mix.play('scrape', p, .39, .81, .033, .36)
      }
      this.car = undefined
    }

    if (!!world.player.grapple !== this.grappling) {
      this.grappling = !!world.player.grapple
      if (this.grappling) {
        mix.play('pull', null, .35, 1.15)
        mix.play('latch', world.player.grapple, .4, .94, .048)
      } else {
        mix.play('latch', null, .21, 1.31)
      }
    }

    this.ambienceAt -= dt
    if (this.ambienceAt <= 0) {
      this.ambienceAt = .03
      this.ambience(mix, world, speed)
    }

    if (!world.aerial) this.tower = undefined
    // One wall can shed hundreds of pieces. Keep the highest-energy nearby
    // contact per group, and let the next tick supply the next audible hit.
    for (const e of world.physics.events) {
      if (!spacing[e.type]) {
        this.event(mix, e, world)
        continue
      }
      // The final tower can strike the street while other contacts still
      // occupy every impact slot. Listen for its first hard ground hit.
      if (this.tower && world.time >= this.tower.after && e.type === 'impact' &&
          e.power > 1.3 && e.p[1] < 2 && dist(e.p, this.tower.p) < 25) {
        mix.play('landing', e.p, .97)
        mix.play('grit', e.p, .51, .77, .163, -.62)
        mix.play('metal', e.p, .44, .6, .32, .51)
        mix.play('shards', e.p, .39, .93, .548, .7)
        this.tower = undefined
      }
      if (world.time < (this.next[e.type] ?? 0)) continue
      const old = this.loudest.get(e.type)
      const eye = world.camera.p
      if (!old || e.power * (16 + dist(old.p, eye)) > old.power * (16 + dist(e.p, eye))) {
        this.loudest.set(e.type, e)
      }
    }
    // Leave room for rolling debris. Only previous major hits reduce this
    // tick's level, so the first impact and all its fragments stay together.
    this.load *= Math.exp(-dt * 2.45)
    const headroom = 1 / Math.sqrt(1 + this.load)
    for (const [type, e] of this.loudest) {
      const loose = type === 'impact' || type === 'fracture' || type === 'glass'
      this.next[type] = world.time + spacing[type]! * (loose ? .69 + Math.random() * .63 : 1)
      this.event(mix, e, world, headroom)
      if (type === 'blast') this.load += e.power * .58
      if (type === 'collapse') this.load += e.power * .27
    }
    this.loudest.clear()
  }

  private ambience(mix: Mixer, w: World, speed: number) {
    const { wind, breeze, wave, foam, motor, front, back, cable } = mix.loops
    const [x, y, z] = w.camera.p
    const velocity = len(w.player.v)
    const chase = w.aerial && this.car ? len(this.car.body.v) : 0
    const air = .057 + clamp(velocity - 6, 0, 25) * .005 + clamp(y, 0, 34) * .0014 + .004 * chase
    wind.update(air, speed * (.91 + .006 * chase), -.7)
    breeze.update(air * .92, speed * (1.11 + .004 * chase), .7)
    if (w.airlift && this.flight) {
      const { phase, since } = this.flight
      const elapsed = w.time - since
      const { approach, descent, hoist, latch } = airliftTiming
      const progress = phase === 'inbound' ? (elapsed - approach) / descent
        : phase === 'hoist' ? (elapsed - latch) / (hoist - latch) : 0
      // The line accelerates, then slows before locking.
      const motion = Math.sin(Math.PI * clamp(progress, 0, 1))
      mix.fly(w.airlift.helicopter, w.time, motion * (phase === 'inbound' ? -.78 : 1))
    }
    if (this.held?.kind === 'train') {
      const { p, v } = this.held
      const drag = clamp(Math.hypot(v[0], v[2]) / 6, 0, 1)
      const { pan } = mix.position(p)
      cable.update(.126 + drag * .039, speed * (.51 + drag * .26), pan * .47)
      if (drag > .12 && Math.abs(v[1]) < 3 && w.time >= this.scrapeAt) {
        mix.play('scrape', p, .16 + .22 * drag, .44 + .24 * drag)
        this.scrapeAt = w.time + (.28 + Math.random() * .23) / (.47 + drag * .64)
      }
    } else {
      cable.update(w.player.grapple ? .17 : w.player.tether ? .098 : 0, speed * (1 + velocity * .022), .13)
    }

    // The local crest arrives later on side streets. Leave a smaller wash
    // behind it, and keep surf audible close to the shore.
    const delta = crestZ(w, x) - z
    const shore = clamp((Math.max(Math.abs(x), Math.abs(z)) - 49) / 22, 0, 1)
    const rush = w.waterLevel ? .49 / (1 + (delta / 15) ** 2) : 0
    const water = .049 * shore + rush + (w.waterLevel && delta > 0 ? .086 : 0)
    wave.update(water, speed * .96, -.62)
    foam.update(water * .91, speed * 1.07, .62)
    if (w.time >= this.shipAt) {
      mix.play('horn', [x > 0 ? 83 : -83, 2, -57], .24, .52)
      this.shipAt = w.time + 23 + Math.random() * 14
    }

    if (!w.train || w.derailed) {
      motor.update(0)
      front.update(0)
      back.update(0)
      return
    }
    const [tx, ty, tz] = w.train
    // The motor and the two ends of the train cross the listener at
    // different times. Both the pitch and the brightness change on approach.
    for (const [i, loop] of [motor, front, back].entries()) {
      const px = tx - i * 23.2
      const { depth, pan, cutoff } = mix.position([px, ty, tz])
      const toward = (x - px) / Math.max(1, Math.hypot(x - px, y - ty, z - tz))
      const pitch = (1 + .044 * toward) * (i === 2 ? .98 : 1)
      const gain = (i === 0 ? .217 : .306) / (1 + (depth / 31) ** 2)
      loop.update(gain, speed * pitch, pan, cutoff)
    }
    // A user may unlock audio just after the train event on the first tick.
    if (!this.hornAt && w.time < 2.4) this.trainHorn(mix, w)
  }

  private trainHorn(mix: Mixer, w: World) {
    if (w.train && !w.derailed && w.time >= this.hornAt) {
      mix.play('horn', w.train, .287, .963)
      this.hornAt = w.time + 8
    }
  }

  private event(mix: Mixer, e: Event, world: World, headroom = 1) {
    const { type, p, power } = e
    const weight = clamp(Math.sqrt(power), .34, 1.55)
    const scale = weight * headroom
    const rate = .9 + .2 * Math.random()
    const side = Math.random() * 2 - 1
    switch (type) {
      case 'pulse':
        mix.play('pulse', null, .56, rate, 0, .1)
        break
      case 'blast': {
        const radius = e.size?.[0] ?? 9
        const pitch = world.aerial ? 9 / radius : 1 / Math.sqrt(weight)
        mix.play('blast', p, .89 * scale, rate * pitch)
        mix.play('grit', p, .49 * scale, .88 * rate, .068, side * .69)
        // The next building in a cascade starts within 1.6 s. Wait for
        // that window to pass before emphasizing a landing.
        if (world.aerial) this.tower = { p, after: world.time + 1.8 }
        break
      }
      case 'fracture':
        mix.play(material(e.material), p, .51 * scale, .78 * rate)
        mix.play('grit', p, .36 * scale, rate, .047, side * .43)
        break
      case 'glass':
        mix.play('glass', p, .49 * scale, .83 * rate)
        mix.play('shards', p, .61 * scale, rate, .039, side * .46)
        break
      case 'impact': {
        const surface = material(e.material)
        mix.play(surface, p, .36 * scale, rate / Math.sqrt(weight), Math.random() * .028)
        if (power > 1.3 && world.time >= this.chipAt && (surface === 'metal' || surface === 'stone')) {
          mix.play('chip', p, .17 * scale, rate, .044, side < 0 ? -.66 : .66)
          this.chipAt = world.time + .49 + Math.random() * .38
        }
        break
      }
      case 'collapse':
        mix.play('collapse', p, .394 * scale, rate, 0, -.54)
        mix.play('collapse', p, .284 * scale, .77 * rate, .159 + Math.random() * .136, .57)
        mix.play('shards', p, .286 * scale, .89, .237 + Math.random() * .479, .72 * side)
        if (power > 1.5) {
          mix.play('metal', p, .45 * scale, .7 * rate, .32 + Math.random() * .53, -.68 * side)
        }
        break
      case 'derail':
        mix.play('derail', p, .87, .84, 0, .26)
        mix.play('collapse', p, .65, .74, .174, -.53)
        mix.play('scrape', p, .52, .48, .82, -.41)
        for (let i = 0; i < 7; i++) {
          mix.play('metal', p, .54 - i * .048, .43 + Math.random() * .47, i * .285, .57 * Math.sin(i * 5))
        }
        mix.play('grit', p, .33, .77, 1.421, .52)
        break
      case 'flood':
        mix.play('collapse', p, .97, .68, 0, -.38)
        mix.play('splash', p, .85, .42, .167, .4)
        break
      case 'splash':
        mix.play('splash', p, .32 * scale, rate / Math.sqrt(weight))
        break
      case 'step':
        this.foot *= -1
        mix.play('boot', null, .26 * scale, rate, 0, this.foot * .12)
        if (material(e.material) === 'metal') mix.play('metal', null, .132 * scale, .57 * rate)
        break
      case 'jump':
        mix.play('boot', null, .21, 1.29)
        break
      case 'land':
        mix.play('boot', null, .32 * scale, .73)
        mix.play('boot', null, .16 * scale, rate, .063, -.14)
        break
      case 'tether':
        mix.play('scrape', null, .34, .87)
        mix.play('latch', p, .49, .85, .105)
        if (e.body?.kind === 'train') mix.play('metal', p, .35, .57, .147)
        break
      case 'release':
        mix.play('latch', null, .31, .75)
        if (power < .5) break
        mix.play('pulse', p, .44, .68, .03)
        if (e.text === 'car') {
          if (e.body) this.car = { body: e.body, release: world.time }
          mix.play('metal', p, .39, .71, .022, -.21)
          mix.play('honk', p, .28, .96, .128)
        }
        break
      case 'tag':
        mix.play('latch', null, .193, 1.21)
        mix.play(world.tags.length >= tagLimit ? 'ready' : 'tag', p, .186, 1, .035)
        break
      case 'trigger':
        mix.play('latch', null, .32, .91)
        mix.play('pull', null, .38, .69)
        break
      case 'switch':
        mix.play('latch', null, .21, rate)
        break
      case 'slow':
        mix.play(power ? 'slow' : 'pull', null, .31)
        break
      case 'rebuild':
        mix.play('rebuild', null, .41)
        break
      case 'pickup':
        mix.play('pickup', null, .295)
        break
      case 'complete':
        mix.play('complete', null, .38, 1, .58)
        break
      case 'airlift':
        if (e.text === 'inbound') mix.play('tag', null, .123, .86)
        if (e.text === 'ready') mix.play('latch', p, .26, .71)
        if (e.text === 'hoist') {
          mix.play('latch', p, .34, .68)
          mix.play('metal', p, .218, .56, .052)
        }
        if (e.text === 'depart') mix.play('latch', p, .23, .79)
        if (e.text === 'success') mix.play('pickup', null, .184, 1.22)
        break
      case 'train':
        this.trainHorn(mix, world)
        break
    }
  }
}
