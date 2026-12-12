import { euler } from '../math'
import { tagLimit, type Frame, type Tool, type V3, type World } from '../types'
import { Model, alloy, brass, ceramic, grip, joint, orange, point, rubber, steel, type Finish, type Joint } from './rig'

export const tip: V3 = [0, 0.118, -0.57]
export const support: V3 = [-0.131, 0.008, -0.24]
const zAxis: V3 = [Math.PI / 2, 0, 0]
const screen: V3 = [-0.26, 0, 0]
const body = new Model()
// The two staggered handles support a pressure cell and a removable head.
for (const [x, y, z] of [[0, 0, 0], [-131, 8, -240]]) {
  body.add('cylinder', rubber, [x, y, z], [44, 171, 45])
  body.add('shell', alloy, [x, y-74, z], [69, 37, 68])
  body.add('shell', orange, [x, y-84, z], [63, 24, 67])
  body.add('octagon', steel, [x, y+70, z], [57, 34, 57])
}
body.add('shell', alloy, [-80, 104, -240], [163, 57, 67])
body.add('shell', rubber, [0, 107, -75], [155, 154, 242])
body.add('shell', ceramic, [0, 117, -87], [161, 163, 223])
body.add('octagon', alloy, [0, 118, -190], [165, 92, 161], zAxis)
body.add('octagon', rubber, [0, 118, -222], [170, 47, 166], zAxis)
body.add('cylinder', steel, [0, 118, -247], [162, 16, 162], zAxis)
body.add('cylinder', rubber, [0, 118, -301], [103, 116, 105], zAxis)
body.add('octagon', alloy, [0, 118, -379], [183, 64, 183], zAxis)
body.add('cylinder', rubber, [0, 118, -409], [188, 36, 188], zAxis)
body.add('cylinder', steel, [0, 118, -428], [177, 14, 177], zAxis)
body.add('cylinder', grip, [0, 118, -466], [113, 81, 113], zAxis)
body.add('cylinder', brass, [0, 118, -509], [109, 21, 109], zAxis)
body.add('octagon', rubber, [0, 118, -531], [99, 32, 99], zAxis)
body.add('shell', grip, [0, 198, -108], [65, 27, 128], [-0.02, 0, 0])
for (let i = 0; i < 5; i++) {
  body.add('box', steel, [0, 210, -63 - 21*i], [53, 6, 9], [-0.08, 0, 0])
  body.add('cylinder', brass, [0, 118, -261 - 20*i], [140, 11, 140], zAxis)
}
for (const s of [-1, 1]) {
  body.add('shell', orange, [67*s, 119, -93], [57, 138, 187])
  body.add('shell', rubber, [86*s, 119, -98], [30, 82, 124])
  body.add('shell', ceramic, [96*s, 119, -113], [20, 54, 80])
  body.add('shell', alloy, [69*s, 118, -33], [74, 136, 74])
  body.add('capsule', steel, [87*s, 118, -283], [23, 205, 23], zAxis)
  body.add('shell', ceramic, [73*s, 118, -376], [57, 121, 106])
  body.add('octagon', brass, [87*s, 154, 2], [18, 12, 18], zAxis)
  body.add('octagon', brass, [87*s, 81, 2], [18, 12, 18], zAxis)
  body.add('box', rubber, [87*s, 154, 8], [11, 3, 2], [0, 0, 0.6*s])
  body.add('box', rubber, [87*s, 81, 8], [11, 3, 2], [0, 0, -0.3*s])
  body.add('cylinder', rubber, [57*s, 192, -102], [21, 24, 21])
}
body.add('shell', grip, [0, 115, 34], [154, 145, 62], screen)
body.add('shell', steel, [0, 119, 53], [138, 128, 31], screen)
body.add('shell', rubber, [0, 123, 61], [128, 116, 23], screen)
const panel = new Model()
panel.add('box', grip, [0, 0, 6], [118, 100, 8])
panel.add('box', [0x092438, 'glass'], [0, 0, 10], [108, 92, 3])
for (const s of [-1, 1]) {
  panel.add('box', rubber, [57*s, 0, 10], [8, 102, 9])
  panel.add('box', rubber, [0, 49*s, 10], [114, 7, 9])
  panel.add('box', steel, [58*s, 0, 14], [3, 72, 4])
}

// Every mode changes both the silhouette of the head and the rear instrument.
const colors: Record<Tool, number> = { pulse: 0x42eefc, tag: 0xffb13c, tether: 0xb686ff }

function buildHead(mode: Tool) {
  const light: Finish = [colors[mode], 'glow', 0.5]
  const core = new Model()
  core.add('sphere', light, [0, 118, -547], [81, 81, 46])
  core.add('cylinder', light, [0, 118, -302], [124, 98, 124], zAxis)
  core.add('cylinder', light, [0, 118, -459], [117, 18, 117], zAxis)
  for (const s of [-1, 1]) {
    core.add('shell', light, [99*s, 119, -63], [16, 54, 12])
    core.add('cylinder', light, [57*s, 205, -102], [19, 6, 19])
  }
  const label = new Model()
  label.add('box', [0x101f2a, 'paint', 0.24], [0, 24, 12], [mode === 'tag' ? 61 : 94, 25, 3], undefined, mode.toUpperCase())
  const vane = new Model()
  if (mode === 'pulse') {
    vane.add('shell', ceramic, [0, 0, 0], [79, 45, 122])
    vane.add('shell', grip, [0, 19, -11], [58, 18, 77])
    vane.add('shell', light, [0, 26, -13], [19, 8, 63])
    vane.add('box', orange, [0, 0, -42], [72, 45, 13])
  } else if (mode === 'tag') {
    vane.add('shell', rubber, [0, 0, 17], [52, 33, 176])
    vane.add('octagon', orange, [0, 14, 0], [41, 140, 41], zAxis)
    vane.add('cylinder', steel, [0, 14, 55], [47, 19, 47], zAxis)
    vane.add('cylinder', light, [0, 14, 68], [34, 12, 34], zAxis)
  } else {
    vane.add('shell', ceramic, [0, 0, 0], [113, 41, 184])
    vane.add('shell', grip, [0, 18, -13], [94, 24, 135])
    vane.add('shell', light, [0, 27, -13], [15, 11, 124])
    vane.add('shell', alloy, [0, -22, -86], [104, 76, 33], [-0.5, 0, 0])
    vane.add('shell', light, [0, -23, -100], [91, 56, 14], [-0.5, 0, 0])
  }
  return { core, vane, label }
}

const heads = { pulse: buildHead('pulse'), tag: buildHead('tag'), tether: buildHead('tether') }

function instrument(frame: Frame, display: Joint, { player, tags, time }: World) {
  const { tool, kick } = player
  const color = colors[tool]
  panel.draw(frame, display)
  heads[tool].label.draw(frame, display)
  // The baseline lights when the tool is ready. Tag mode replaces the
  // waveform with one lamp per link, in the order the tags will fire.
  frame.parts.push({
    p: point(display, [0, -0.032, 0.013]), q: display.q, size: [0.086, 0.004, 0.003],
    mat: player.cooldown > 0 ? 'rubber' : 'glow', color: player.cooldown > 0 ? 0x273b4b : color,
  })
  const bars = tool === 'tag' ? tagLimit : 9
  for (let i = 0; i < bars; i++) {
    const active = tool !== 'tag' || i < tags.length
    const x = (i - (bars - 1)/2) * 0.082 / bars
    const edge = Math.abs(x) / 0.04
    const wave = Math.sin(i*0.81 + time*(player.tether ? 22 : 5))
    const amplitude = tool === 'pulse' ? 0.022 - 0.017*edge + wave*(0.002 + 0.004*kick)
      : tool === 'tether' ? 0.007 + 0.014*edge + 0.004*wave : 0.014
    frame.parts.push({
      p: point(display, [x, -0.007, 0.013]), q: display.q, size: [0.051/bars, amplitude, 0.003],
      mat: active ? 'glow' : 'paint', color: active ? color : 0x70552b,
    })
  }
}

export function drawResonator(frame: Frame, pose: Joint, world: World, changing: number) {
  const { player, time } = world
  body.draw(frame, pose)
  instrument(frame, joint(pose, [0, 0.125, 0.068], euler(...screen)), world)
  const { tool, kick } = player
  const head = heads[tool]
  head.core.draw(frame, pose)
  const count = tool === 'tether' ? 2 : tool === 'tag' ? 8 : 6
  const spin = tool === 'pulse' ? time * 0.52 - kick * 0.6
    : tool === 'tag' ? kick * Math.PI / 4 : Math.PI / 2
  const spread = tool === 'tether' && player.tether ? 0.041 + Math.sin(time*16)*0.004 : 0
  const radius = 0.095 + spread + kick*0.018 + changing*0.024
  for (let i = 0; i < count; i++) {
    const angle = spin + i * Math.PI * 2 / count
    head.vane.draw(frame, joint(pose, [
      -Math.sin(angle) * radius, Math.cos(angle) * radius + 0.118,
      -0.465 + changing * 0.06 + kick * 0.026,
    ], euler(0, 0, angle)))
  }
  frame.sprites.push({
    p: point(pose, [0, 0.118, -0.302]), kind: 'light', color: colors[tool], size: 0.28 + kick * 0.21,
    alpha: 0.18 + kick * 0.45,
  })
}
