import { add, clamp, euler, qmul, rotate } from '../math'
import { part, type Frame, type V3 } from '../types'

const quarterTurn = Math.PI / 2
const tips = [-1, 1].map(side => ({
  side, taper: euler(0, -side * quarterTurn, side * quarterTurn),
}))

// A loose flock circles in the updraft above the waterfront. Each gull
// alternates short flapping runs with a banked glide.
export function drawGulls(time: number, frame: Frame) {
  for (let i = 0; i < 6; i++) {
    const phase = i * 7.79
    const a = time * 0.225 - i * 0.108 + 0.041 * Math.sin(phase)
    const rx = 34 + Math.sin(phase) * 4
    const rz = 23 + Math.cos(phase) * 5
    const p: V3 = [
      Math.sin(a) * rx,
      46 + 2.8 * Math.sin(phase) + 2.3 * Math.cos(a * 2.8),
      -55 + Math.cos(a) * rz,
    ]
    const bank = -0.21 + 0.11 * Math.sin(a * 3)
    const q = euler(0.03, Math.atan2(-rx * Math.cos(a), rz * Math.sin(a)), bank)
    const effort = clamp(1.7 * Math.sin(time * 1.57 + phase) - 0.48, 0, 1)
    const beat = time * 15.6 + phase
    frame.parts.push(
      part(p, [0.19, 0.16, 0.56], 0xe7e9e5, 'plain', { shape: 'sphere', q }),
      part(add(p, rotate(q, [0, 0.045, -0.24])), [0.13, 0.14, 0.19], 0xfbfcf4, 'plain', { shape: 'sphere', q }),
    )
    for (const { side, taper } of tips) {
      const lift = 0.26 + 0.51 * Math.sin(beat) * effort
      const inner = qmul(q, euler(0, side * 0.13, side * lift))
      const outer = qmul(q, euler(0, -side * 0.38, side * (-0.23 + 0.74 * Math.sin(beat - 0.65) * effort)))
      const hinge = add(p, rotate(inner, [side * 0.41, 0, 0]))
      frame.parts.push(
        part(add(p, rotate(inner, [side * 0.22, 0, 0])), [0.48, 0.086, 0.29], 0x929fa5, 'plain', { shape: 'sphere', q: inner }),
        part(add(hinge, rotate(outer, [side * 0.245, 0, 0])), [0.061, 0.28, 0.5], 0x33404b, 'plain',
          { shape: 'wedge', q: qmul(outer, taper) }),
      )
    }
  }
}
