import { euler } from '../math'
import { part, type Part } from '../types'

const red = 0xe43421
const orange = 0xff6327
const cream = 0xfff0ce
const rubber = 0x18202b
const steel = 0x53636b
const silver = 0xb9c2bd
const across = euler(Math.PI / 2, 0, 0)
const along = euler(0, 0, Math.PI / 2)
const sides = [-1, 1]

function chassis(parts: Part[]) {
  parts.push(
    part([0, -.87, 0], [10.92, .35, 3.13], 0x552927, 'metal'),
    part([0, -1.24, 0], [4.1, .6, 2.67], 0x31383e, 'metal'),
    part([0, -1.54, 0], [3.7, .07, 2.4], steel, 'metal'),
  )
  for (const sign of sides) {
    parts.push(
      part([5.35 * sign, -1.02, 0], [.35, .43, 2.8], 0x272d34, 'metal'),
      part([5.64 * sign, -.98, 0], [.51, .28, .54], steel, 'metal'),
      part([0, -.79, 1.57 * sign], [10.9, .16, .08], red, 'paint'),
      part([0, -1.21, 1.35 * sign], [3.49, .31, .06], steel, 'metal'),
    )
    for (let i = -2; i <= 2; i++) {
      parts.push(part([i * 2.4, -.79, sign * 1.62], [.48, .095, .035], 0xffde87, 'paint'))
    }
    const truck = sign * 3.55
    parts.push(part([truck, -1.22, 0], [2.83, .4, 2.2], 0x232e36, 'metal'))
    for (const side of sides) {
      for (const offset of [-.77, .77]) {
        const x = truck + offset
        parts.push(
          part([x, -1.52, side * .92], [.88, .22, .88], rubber, 'metal', { shape: 'cylinder', q: across }),
          part([x, -1.52, side * 1.04], [.68, .14, .68], steel, 'metal', { shape: 'cylinder', q: across }),
          part([x, -1.52, side * 1.31], [.29, .21, .29], 0x796c59, 'metal', { shape: 'octagon', q: across }),
        )
      }
      parts.push(
        part([truck, -1.42, side * 1.21], [2.15, .31, .16], 0x28333b, 'metal'),
        part([truck, -1.27, side * 1.32], [.68, .29, .23], 0x9b4431, 'metal'),
        part([truck, -1.42, side * 1.35], [.95, .09, .27], silver, 'metal'),
      )
    }
  }
}

function fan(parts: Part[], x: number, y: number) {
  parts.push(
    part([x, y, 0], [1.73, .1, 1.73], steel, 'metal', { shape: 'cylinder' }),
    part([x, y + .04, 0], [1.5, .08, 1.5], rubber, 'metal', { shape: 'cylinder' }),
    part([x, y + .08, 0], [.48, .12, .48], silver, 'metal', { shape: 'octagon' }),
  )
  for (let i = 0; i < 6; i++) {
    parts.push(part([x, y + .1, 0], [1.52, .03, .042], steel, 'metal', { q: euler(0, i * Math.PI / 6, 0) }))
  }
}

function locomotive(parts: Part[]) {
  const glass = 0x184151
  const windscreen = euler(0, 0, .51)
  parts.push(
    part([0, -.19, 0], [10.83, 1.15, 3.14], red, 'paint'),
    part([-.29, .94, 0], [9.97, 1.4, 3.03], 0xf04421, 'paint'),
    part([5.05, .86, 0], [3.05, 1.17, .74], red, 'paint', { shape: 'wedge', q: euler(0, -Math.PI / 2, 0) }),
    part([5.05, .97, 0], [.14, 1.44, 2.92], rubber, 'metal', { q: windscreen }),
    part([-.4, 1.63, 0], [10.1, .19, 3.14], orange, 'paint'),
    part([-.9, 1.74, 0], [8.62, .14, 2.67], 0x953828, 'metal'),
    part([3.81, 1.78, 0], [1.94, .18, 3.08], red, 'paint'),
    part([5.47, -.17, 0], [.16, .53, 2.97], 0x302a2d, 'metal'),
    part([5.47, -.59, 0], [.18, .24, 2.94], orange, 'paint'),
    part([5.47, -1.2, 0], [.24, .45, 2.78], steel, 'metal', { q: euler(0, 0, .3) }),
    part([5.55, -.17, 0], [1.1, .26, .07], rubber, 'paint', { label: 'E 07', q: euler(0, Math.PI / 2, 0) }),
  )
  for (const side of sides) {
    const q = side > 0 ? undefined : euler(0, Math.PI, 0)
    parts.push(
      part([5.11, .96, side * .7], [.12, 1.21, 1.23], glass, 'glass', { q: windscreen }),
      part([5.57, -.17, side * 1.03], [.08, .23, .6], 0xffefd0, 'glow', { glow: 3 }),
      part([5.56, -.64, side * 1.18], [.08, .1, .36], 0xffc777, 'glow', { glow: 2 }),
      part([.04, -.44, side * 1.59], [10.74, .19, .05], cream, 'paint'),
      part([-1.31, .56, side * 1.561], [4.23, .88, .095], red, 'paint', { label: 'BAYLINE', ink: cream, q }),
      part([3.08, .96, side * 1.54], [3.39, 1.14, .1], rubber, 'metal'),
      part([3.77, .97, side * 1.605], [1.6, .9, .07], glass, 'glass'),
      part([2.24, .98, side * 1.61], [1.14, .83, .07], glass, 'glass'),
      part([2.24, -.04, side * 1.59], [1.23, .57, .08], 0xc32c1c, 'paint', { label: '07', q }),
      part([4.99, .9, side * 1.538], [.15, 1.49, .1], 0x822b23, 'paint', { q: windscreen }),
      part([1.37, .43, side * 1.61], [.068, 1.86, .086], silver, 'metal'),
      part([2.94, .42, side * 1.61], [.06, 1.84, .09], silver, 'metal'),
      part([-4.48, .76, side * 1.54], [1.35, 1.54, .12], 0x331f26, 'metal'),
      part([-.61, 1.44, side * 1.56], [3.8, .13, .09], orange, 'paint'),
      part([4.37, -.11, side * 1.61], [1.03, .085, .06], 0xffb534, 'glow', { glow: 1.5 }),
    )
    for (let i = 0; i < 7; i++) {
      parts.push(part([-4.48, .16 + i * .2, side * 1.64], [1.28, .085, .11], 0x7d423a, 'metal'))
    }
    for (const x of [-3.34, -3.1, .84, 1.08]) {
      parts.push(part([x, .59, side * 1.61], [.1, 1.5, .05], cream, 'paint', { q: euler(0, 0, -.29) }))
    }
  }
  fan(parts, -3.78, 1.83)
  fan(parts, -1.81, 1.83)
  for (let i = 0; i < 9; i++) parts.push(part([-.5 + .31 * i, 1.87, 0], [.17, .18, 2.22], steel, 'metal'))
}

/** Recessed docking bay between two motor-generator pods. */
function generator(parts: Part[]) {
  parts.push(
    part([0, 1.72, 0], [10.57, .29, 3.12], orange, 'paint'),
    part([0, .42, 0], [2.43, 2.38, 1.67], 0x242f39, 'metal'),
  )
  for (const sign of sides) {
    const x = sign * 3.27
    parts.push(
      part([x, .45, 0], [4.1, 2.33, 2.87], red, 'paint'),
      part([x * 1.56, .42, 0], [.29, 2.41, 3.18], 0xa92e1b, 'metal'),
      part([x * .39, .42, 0], [.3, 2.41, 3.21], 0xffa924, 'paint'),
      part([0, .48, sign * .85], [1.82, .12, 1.76], 0x644733, 'metal', { shape: 'octagon', q: across }),
      part([0, .48, sign * .94], [1.61, .15, 1.61], 0xff9629, 'glow', { shape: 'octagon', q: across, glow: 1.3 }),
      part([0, .48, sign * 1.02], [1.46, .18, 1.46], rubber, 'metal', { shape: 'octagon', q: across }),
      part([0, .48, sign * 1.105], [1.12, .08, 1.12], 0x876441, 'metal', { shape: 'octagon', q: across }),
    )
    fan(parts, x, 1.88)
    for (const side of sides) {
      parts.push(
        part([x, .9, side * 1.44], [3.02, .92, .08], 0x502f2c, 'metal'),
        part([x, -.43, side * 1.45], [3.88, .18, .11], cream, 'paint'),
        part([x, .06, side * 1.46], [2.81, .48, .1], red, 'paint', { label: 'ELECTRIC', q: side > 0 ? undefined : euler(0, Math.PI, 0) }),
        part([x * .44, .48, side * 1.57], [.09, 1.96, .13], 0xffdd73, 'glow', { glow: 1.4 }),
      )
      for (let i = 0; i < 5; i++) parts.push(part([x, .57 + .17 * i, side * 1.51], [2.97, .076, .13], 0xab3730, 'metal'))
    }
  }
}

function container(parts: Part[], color: number) {
  parts.push(part([0, .56, 0], [10.42, 2.53, 2.81], color, 'paint'))
  for (const side of sides) {
    const q = side > 0 ? undefined : euler(0, Math.PI, 0)
    parts.push(
      part([0, 1.84, side * 1.44], [10.6, .17, .17], color, 'metal'),
      part([0, -.61, side * 1.44], [10.6, .17, .17], color, 'metal'),
      part([0, .64, side * 1.5], [4.82, .93, .12], color, 'paint', { label: 'BAYLINE', q, ink: cream }),
      part([4 * side, -.12, side * 1.51], [.68, .68, .08], 0xffcb55, 'paint', { q: euler(0, 0, Math.PI / 4) }),
    )
    for (let i = -12; i <= 12; i++) {
      parts.push(part([i * .426, .59, side * 1.441], [.155, 2.43, .105], color, 'metal'))
    }
    for (const z of [-1.23, -.42, .42, 1.23]) {
      parts.push(part([side * 5.26, .58, z], [.12, 2.26, .08], silver, 'metal'))
    }
  }
  for (let i = -11; i <= 11; i++) parts.push(part([i * .448, 1.846, 0], [.18, .066, 2.69], color, 'metal'))
}

function tanker(parts: Part[]) {
  parts.push(
    part([0, .55, 0], [2.53, 10.37, 2.53], 0xe1e4d7, 'paint', { shape: 'capsule', q: along }),
    part([0, 1.86, 0], [1.18, .13, 1.18], steel, 'metal', { shape: 'cylinder' }),
  )
  for (const side of sides) {
    parts.push(
      part([0, .34, side * 1.25], [5.82, .34, .075], orange, 'paint'),
      part([0, 1.34, side * 1.28], [7.6, .08, .08], red, 'paint'),
      part([0, .26, side * 1.48], [10.56, .13, .12], silver, 'metal'),
      part([side * 5.14, 1.79, 0], [.19, .18, 2.93], red, 'paint'),
      part([side * 5.12, .48, 0], [1.41, .18, 1.41], steel, 'metal', { shape: 'cylinder', q: along }),
      part([side * 5.21, .48, 0], [1.19, .14, 1.19], 0xcecebe, 'metal', { shape: 'cylinder', q: along }),
      part([side * 5.3, .48, 0], [.47, .16, .47], 0x7d231a, 'metal', { shape: 'octagon', q: along }),
      part([side * 5.37, .48, 0], [.18, .2, .18], silver, 'metal', { shape: 'octagon', q: along }),
      part([0, .45, side * 1.36], [2.3, .81, .11], 0x15495b, 'paint', { label: 'H₂O', q: side > 0 ? undefined : euler(0, Math.PI, 0) }),
    )
    for (const z of sides) {
      parts.push(part([side * 5.14, .54, z * 1.39], [.19, 2.54, .16], red, 'paint'))
      parts.push(part([side * 5.25, .48, -.98 + z * .26], [.076, 2.42, .077], silver, 'metal'))
    }
    for (let i = 0; i < 7; i++) parts.push(part([side * 5.26, -.44 + .34 * i, -.98], [.065, .065, .53], silver, 'metal'))
    for (const x of [-3.62, -1.84, 1.84, 3.62]) {
      parts.push(part([x, .32, side * 1.34], [.08, 2.11, .08], steel, 'metal'))
      if (side > 0) parts.push(part([x, .55, 0], [2.59, .15, 2.59], steel, 'metal', { shape: 'cylinder', q: along }))
    }
  }
}

export function coachParts(index: number) {
  const parts: Part[] = []
  chassis(parts)
  if (index === 0) locomotive(parts)
  else if (index === 1) generator(parts)
  else if (index === 3) tanker(parts)
  else container(parts, index === 2 ? orange : 0xb53021)
  return parts
}
