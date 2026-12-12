import { rng } from '../math'

const rate = 28000
const tau = 2 * Math.PI

/** Mono source for one physical sound. Time is in seconds, frequency in Hz. */
export class Sample {
  private samples: Float32Array
  constructor(seconds: number, readonly random: () => number) {
    this.samples = new Float32Array(Math.ceil(seconds * rate))
  }

  /** A decaying mode. The pitch can settle as the object loses tension. */
  ring(at: number, hz: number, level: number, decay: number, end = hz, glide = decay / 2, attack = .00055) {
    const start = Math.floor(at * rate)
    const stop = Math.min(this.samples.length, start + (attack + decay * 7) * rate)
    const rise = attack * rate
    const fall = Math.exp(-1 / (decay * rate))
    const slide = Math.exp(-1 / (glide * rate))
    let phase = 0, bend = hz - end
    // Most modes have a fixed pitch. The sine recurrence avoids a trig
    // call per sample for every piece of scattering glass and stone.
    const coefficient = 2 * Math.cos(hz * tau / rate)
    let value = 0, previous = -Math.sin(hz * tau / rate)
    for (let i = start; i < stop; i++) {
      if (hz === end) {
        const next = coefficient * value - previous
        previous = value
        value = next
      } else {
        phase += (end + bend) * tau / rate
        bend *= slide
        value = Math.sin(phase)
      }
      this.samples[i] += value * level * Math.min(1, (i - start) / rise)
      if (i - start >= rise) level *= fall
    }
  }

  /** White noise through a resonant band pass. Scale by the filter bandwidth
   * so the same level gives the same mean energy at different pitches. */
  noise(at: number, hz: number, q: number, level: number, decay: number, attack = .001) {
    const w = tau * hz / rate
    const a = Math.sin(w) / (2 * q)
    const b = a / (1 + a)
    const c = 2 * Math.cos(w) / (1 + a)
    const d = (a - 1) / (a + 1)
    const start = Math.floor(at * rate)
    const stop = Math.min(this.samples.length, start + (attack + decay * 7) * rate)
    const rise = attack * rate
    const fall = Math.exp(-1 / (decay * rate))
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0
    level *= Math.sqrt(3 / b)
    for (let i = start; i < stop; i++) {
      const x = this.random() * 2 - 1
      const y = b * (x - x2) + c * y1 + d * y2
      this.samples[i] += y * level * Math.min(1, (i - start) / rise)
      x2 = x1
      x1 = x
      y2 = y1
      y1 = y
      if (i - start >= rise) level *= fall
    }
  }

  /** Small hard fragments make successively shorter bounces. */
  scatter(at: number, span: number, count: number, glass = false) {
    for (let i = 0; i < count; i++) {
      const age = this.random() ** 2
      let time = at + age * span
      const hz = (glass ? 2200 : 670) * (1 + this.random() * 1.8)
      let level = (.04 + this.random() ** 2 * .18) * (1 - age * .65)
      let flight = .05 + this.random() * .16
      for (let j = 0; j < 3; j++) {
        this.noise(time, hz, 1.1, level * .6, .003)
        this.ring(time, hz, level, glass ? .038 : .008)
        this.ring(time, hz * 1.61, level * .47, glass ? .016 : .004)
        time += flight
        flight *= .52
        level *= .52
      }
    }
  }

  finish(loop = false): AudioBuffer {
    const x = this.samples
    const join = loop ? Math.round(rate * .2) : 0
    const length = x.length - join
    const result = new AudioBuffer({ length, sampleRate: rate, numberOfChannels: 1 })
    const data = result.getChannelData(0)
    // Equal-power join so a gust or a wave can pass through the loop point.
    for (let i = 0; i < join; i++) {
      const phase = i / join * Math.PI / 2
      x[i] = x[i] * Math.sin(phase) + x[length + i] * Math.cos(phase)
    }
    let peak = 0
    for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(x[i]))
    for (let i = 0; i < length; i++) {
      const fade = loop ? 1 : Math.min(1, (length - i) / (.024 * rate))
      data[i] = x[i] * fade / peak
    }
    return result
  }
}

/** Street canyon. Distinct near-wall reflections lead into diffuse late sound.
 * ConvolverNode needs an impulse response at the output sample rate. */
export function reflections(sampleRate: number): AudioBuffer {
  const random = rng(841)
  const length = Math.floor(1.63 * sampleRate)
  const buffer = new AudioBuffer({ length, sampleRate, numberOfChannels: 2 })
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch)
    for (const t of [.032, .063, .106, .158, .224, .335, .395]) {
      data[Math.floor((t + random() * .017) * sampleRate)] = .58 * Math.exp(-t * 6)
    }
    for (let i = Math.floor(.051 * sampleRate); i < length; i++) {
      data[i] += (random() * 2 - 1) * Math.exp(-4.3 * i / sampleRate) * .028
    }
    let energy = 0
    for (let i = 0; i < length; i++) energy += data[i] * data[i]
    const gain = 1 / Math.sqrt(energy)
    for (let i = 0; i < length; i++) data[i] *= gain
  }
  return buffer
}
