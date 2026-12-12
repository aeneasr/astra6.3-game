import { clamp } from '../math'
import type { Camera, V3 } from '../types'
import { rotorSound, type Bank } from './bank'
import { reflections } from './synthesis'

class Loop {
  private readonly source: AudioBufferSourceNode
  private readonly volume: AudioParam
  private readonly pan: AudioParam
  private readonly cutoff: AudioParam

  constructor(ctx: AudioContext, buffer: AudioBuffer, output: AudioNode, offset = 0, send?: AudioNode) {
    this.source = new AudioBufferSourceNode(ctx, { buffer, loop: true })
    const filter = new BiquadFilterNode(ctx, { frequency: 12000 })
    const gain = new GainNode(ctx, { gain: 0 })
    const stereo = new StereoPannerNode(ctx)
    this.source.connect(filter).connect(gain).connect(stereo).connect(output)
    if (send) gain.connect(send)
    this.volume = gain.gain
    this.pan = stereo.pan
    this.cutoff = filter.frequency
    this.source.start(0, offset)
  }

  update(level: number, rate = 1, pan = 0, cutoff = 12000) {
    const t = this.source.context.currentTime
    this.volume.setTargetAtTime(level, t, .071)
    if (!level) return
    this.pan.setTargetAtTime(pan, t, .047)
    this.source.playbackRate.setTargetAtTime(rate, t, .075)
    this.cutoff.setTargetAtTime(cutoff, t, .085)
  }

  stop() {
    this.update(0)
    this.source.stop(this.source.context.currentTime + .48)
  }
}

export class Mixer {
  private readonly output: GainNode
  private readonly dry: BiquadFilterNode
  private readonly wet: BiquadFilterNode
  private readonly water: GainNode
  private readonly voices = new Map<AudioBufferSourceNode, number>()
  private rotorBuffer?: AudioBuffer
  private aircraft?: { rotor: Loop, winch: Loop, distance: number, time: number }
  private camera!: Camera
  private aerial = false
  private speed = 1
  readonly loops

  constructor(readonly ctx: AudioContext, private readonly bank: Bank) {
    this.dry = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 28, Q: 0 })
    this.water = new GainNode(ctx)
    this.water.connect(this.dry)
    this.wet = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 140 })
    const walls = new ConvolverNode(ctx, { buffer: reflections(ctx.sampleRate), disableNormalization: true })
    this.wet.connect(new BiquadFilterNode(ctx, { frequency: 5200 })).connect(walls).connect(this.dry)

    // Preserve the quiet mix. Soften coincident peaks above -4 dB and leave
    // headroom for the final device resample and video encoding.
    const curve = new Float32Array(4097)
    for (let i = 0; i < curve.length; i++) {
      const x = (i / 2048 - 1) * 4
      curve[i] = Math.abs(x) < .63 ? x : Math.sign(x) * (.63 + .24 * Math.tanh((Math.abs(x) - .63) / .24))
    }
    const limiter = new WaveShaperNode(ctx, { curve })
    this.output = new GainNode(ctx, { gain: .9 })
    this.dry.connect(new GainNode(ctx, { gain: .25 })).connect(limiter).connect(this.output).connect(ctx.destination)
    this.loops = {
      wind: new Loop(ctx, bank.air, this.dry),
      breeze: new Loop(ctx, bank.air, this.dry, 3.8),
      wave: new Loop(ctx, bank.surge, this.water),
      foam: new Loop(ctx, bank.surge, this.water, 1.77),
      motor: new Loop(ctx, bank.drive, this.dry),
      front: new Loop(ctx, bank.rails, this.dry),
      back: new Loop(ctx, bank.rails, this.dry, 1.41),
      cable: new Loop(ctx, bank.cable, this.dry),
    }
  }

  silence(muted: boolean) {
    this.output.gain.setTargetAtTime(muted ? 0 : .9, this.ctx.currentTime, .014)
  }

  reset() {
    for (const voice of this.voices.keys()) voice.stop()
    this.voices.clear()
    for (const loop of Object.values(this.loops)) loop.update(0)
    this.fly(null, 0)
    this.water.gain.cancelScheduledValues(this.ctx.currentTime)
    this.water.gain.setTargetAtTime(1, this.ctx.currentTime, .03)
  }

  listen(camera: Camera, aerial: boolean, speed: number) {
    this.camera = camera
    this.aerial = aerial
    if (speed !== this.speed) {
      this.speed = speed
      for (const [voice, rate] of this.voices) {
        voice.playbackRate.setTargetAtTime(rate * speed, this.ctx.currentTime, .057)
      }
    }
  }

  position([x, y, z]: V3) {
    const { p, yaw } = this.camera
    const dx = x - p[0], dz = z - p[2]
    const distance = Math.hypot(dx, y - p[1], dz)
    const side = dx * Math.cos(yaw) + dz * Math.sin(yaw)
    const pan = .84 * side / Math.max(4, Math.hypot(dx, dz))
    // The aerial view listens from above the action with a shorter acoustic distance.
    const depth = this.aerial ? distance * .25 : Math.max(0, distance - 5)
    const cutoff = 15500 / (1 + depth * .046)
    return { depth, pan, cutoff, distance }
  }

  /** Signed winch speed distinguishes cable payout from the loaded lift. */
  fly(helicopter: V3 | null, time: number, winch = 0) {
    if (!helicopter) {
      this.aircraft?.rotor.stop()
      this.aircraft?.winch.stop()
      this.aircraft = undefined
      return
    }
    const { distance, pan, cutoff } = this.position(helicopter)
    if (!this.aircraft) {
      const echo = new GainNode(this.ctx, { gain: .21 })
      echo.connect(this.wet)
      this.rotorBuffer ??= rotorSound()
      this.aircraft = {
        rotor: new Loop(this.ctx, this.rotorBuffer, this.dry, 0, echo),
        winch: new Loop(this.ctx, this.bank.cable, this.dry),
        distance, time,
      }
    }
    const flight = this.aircraft
    const dt = time - flight.time
    const closing = dt > 0 && dt < .15 ? clamp((flight.distance - distance) / dt, -42, 42) : 0
    const pitch = this.speed * 343 / (343 - closing)
    const gain = .41 / (1 + (distance / 32) ** 1.55)
    // Narrow the stereo image as the aircraft passes directly overhead.
    const [x, , z] = this.camera.p
    const side = pan * Math.hypot(x - helicopter[0], z - helicopter[2]) / Math.max(1, distance)
    flight.rotor.update(gain, pitch, side * .74, cutoff)
    flight.winch.update(gain * Math.abs(winch) * .44, pitch * (winch < 0 ? 1.27 : .86), side, cutoff)
    flight.distance = distance
    flight.time = time
  }

  play(name: keyof Bank, point: V3 | null, level: number, rate = 1, delay = 0, spread = 0) {
    const { depth, pan, cutoff } = point ? this.position(point) : { depth: 0, pan: 0, cutoff: 15500 }
    const range = name === 'stone' || name === 'metal' || name === 'glass' || name === 'wood' ? 16 : 31
    const amplitude = level / Math.hypot(1, depth / range)
    if (amplitude < .013) return
    const group = this.bank[name]
    const buffer = Array.isArray(group) ? group[Math.floor(Math.random() * group.length)] : group
    const ctx = this.ctx
    const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: rate * this.speed })
    const gain = new GainNode(ctx, { gain: amplitude })
    if (depth > 8) source.connect(new BiquadFilterNode(ctx, { frequency: cutoff })).connect(gain)
    else source.connect(gain)
    const start = ctx.currentTime + (delay + Math.min(.102, depth / 475)) / this.speed
    const target = clamp(pan + spread, -.93, .93)
    const stereo = new StereoPannerNode(ctx, { pan: target })
    if (name === 'chip') {
      stereo.pan.setValueAtTime(pan, start)
      stereo.pan.linearRampToValueAtTime(target, start + .16 / (rate * this.speed))
    }
    gain.connect(stereo).connect(name === 'splash' ? this.water : this.dry)
    if (name === 'complete') {
      // Make space for the last pickup and the following completion chime.
      // Keep the wave audible beneath both, including the street reflections.
      this.water.gain.setTargetAtTime(.42, ctx.currentTime, .035)
      this.water.gain.setTargetAtTime(1, start + .84 / this.speed, .18)
    }
    const send = point ? .22 + Math.min(.38, depth * .005) : .14
    gain.connect(new GainNode(ctx, { gain: send })).connect(this.wet)
    this.voices.set(source, rate)
    source.onended = () => this.voices.delete(source)
    source.start(start)
  }
}
