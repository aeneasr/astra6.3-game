import { clamp, dist, dot, len, sub } from '../math'
import { view } from '../render/view'
import { cellVisible } from '../transit'
import type { V3, World } from '../types'

interface Target {
  p: V3
  name: string
  symbol: 'sealed' | 'free' | 'pod' | 'ring'
  priority: number
}

function objectives(world: World, carryingPod: boolean) {
  const targets: Target[] = []
  const { airlift } = world
  if (airlift) {
    if (!airlift.pod.kinematic) {
      if (!carryingPod) targets.push({ p: airlift.pod.p, name: 'Orange pod', symbol: 'pod', priority: 2 })
      targets.push({ p: airlift.target, name: 'Ring', symbol: 'ring', priority: 1 })
    }
  } else {
    for (const cell of world.cells) {
      if (cellVisible(cell)) targets.push({
        p: cell.p, name: cell.kind + (cell.free ? ' cell' : ''),
        symbol: cell.free ? 'free' : 'sealed', priority: world.player.reeling === cell ? 2 : cell.free ? 1 : 0,
      })
    }
  }
  return targets
}

function marker(parent: HTMLElement) {
  const node = document.createElement('div')
  node.className = 'marker'
  node.innerHTML = `
    <svg viewBox="-16 -16 32 32" fill="currentColor">
      <path class="frame" d="M0-15 15 0 0 15-15 0ZM0-11-11 0 0 11 11 0Z" fill-rule="evenodd"/>
      <path class="dot" d="M0-5 5 0 0 5-5 0Z"/>
      <path class="loose" d="M1-8-6 1h5l-1 7 8-10H1Z"/>
      <path class="case" d="M-2-6h4v4h4v4h-4v4h-4v-4h-4v-4h4Z"/>
      <path class="landing" fill-rule="evenodd"
        d="M0-14a14 14 0 1 1 0 28 14 14 0 1 1 0-28ZM0-11a11 11 0 1 1 0 22 11 11 0 1 1 0-22ZM-7-4l7 6 7-6v4L0 6-7 0Z"/>
    </svg>
    <i></i><span></span>`
  parent.append(node)
  return { node, label: node.querySelector('span')!, arrow: node.querySelector('i')!, diamond: node.querySelector('svg')! }
}

export class Markers {
  private marks: ReturnType<typeof marker>[]

  constructor(parent: HTMLElement) {
    this.marks = [marker(parent), marker(parent), marker(parent)]
  }

  update(world: World, touch: boolean, notice: boolean, carryingPod: boolean) {
    const w = innerWidth, h = innerHeight
    const { p, f, u, r, pixel } = view(world.camera, w, h)
    const limitX = w / 2 - 30, limitY = h / 2 - 39
    const targets = []
    const destinations = objectives(world, carryingPod)
    for (const [i, mark] of this.marks.entries()) {
      const { node, arrow, label, diamond } = mark
      const target = destinations[i]
      if (!target) {
        node.hidden = true
        continue
      }
      const offset = sub(target.p, p)
      const depth = dot(offset, f)
      const scale = 1 / (pixel * Math.max(.01, depth))
      let x = dot(offset, r) * scale
      let y = -dot(offset, u) * scale
      // When the cell is behind the camera, point along the shortest turn.
      if (depth <= 0) {
        x = (x < 0 ? -2 : 2) * limitX
        y = -offset[1] * limitY / Math.max(1, len(offset))
      }
      const outside = Math.max(1, Math.abs(x) / limitX, Math.abs(y) / limitY)
      x /= outside
      y /= outside
      const center = Math.hypot(x, y)
      const meters = Math.round(dist(target.p, world.player.p))
      // Use arrows when the target is off screen or behind a control.
      const left = x + w / 2, right = w - left
      const compact = w < 531 || h < 521
      let top = left < (compact ? 255 : 420) || (touch && right < 140) ? (compact ? 83 : 117) : 39
      if (notice && Math.abs(x) < 225) top = Math.max(top, h * .15 + 62, 125)
      // On narrow phones the clock stacks below the pause button.
      if (touch && w <= 372) top = Math.max(top, notice ? 195 : right < 90 ? 142 : 0)
      const bottom = touch ? (Math.min(left, right) < 170 ? Math.min(h - 104, 231) : 39)
        : right < 300 ? 130 : 70
      const safeY = clamp(y + h / 2, top, h - bottom)
      const edge = outside > 1 || safeY !== y + h / 2
      // Do not label a held object with the name of a goal behind it.
      if (world.player.tether && target.symbol === 'sealed' && center < h * .14) {
        node.hidden = true
        continue
      }
      // Leave space under the reticle for the jump or throw prompt.
      if (!edge && !carryingPod && (world.player.tether || world.player.grapple)
        && Math.abs(x) < (world.player.tether ? 210 : 150) && y > 24 && y < Math.min(h * .14 + 72, 182)) {
        node.hidden = true
        continue
      }
      if (edge) arrow.style.transform = `rotate(${Math.atan2(y, x)}rad)`
      // Fade the diamond as the sights line up, keeping the distance readable.
      diamond.style.opacity = String(clamp((center - 17) / (target.symbol === 'ring' ? 10 : 25), 0, 1))
      label.style.bottom = Math.abs(x) < 70 && Math.abs(y) < 65
        ? Math.max(24, y + 23) + 'px' : ''
      targets.push({ target, node, label, edge, center, meters, x: left, y: safeY })
    }

    // Favor the closest loose cell. Only show an edge arrow if it helps find a goal.
    targets.sort((a, b) => b.target.priority - a.target.priority
      || Number(a.edge) - Number(b.edge) || a.meters - b.meters)
    let named = false
    for (const [i, t] of targets.entries()) {
      const { node, label, edge, target, x, y, center, meters } = t
      const overlaps = targets.some((other, j) => j < i && !other.node.hidden &&
        Math.abs(other.x - x) < 92 && Math.abs(other.y - y) < 48)
      node.hidden = (edge && i > 0) || overlaps
      if (node.hidden) continue
      const focused: boolean = !named && (target.priority > 0 || (!edge && center < h * .14))
      if (focused) named = true
      const style = 'marker ' + target.symbol + (edge ? ' edge' : '')
      if (node.className !== style) node.className = style
      node.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`
      label.hidden = !focused
      if (focused) {
        label.style.transform = x < 95 ? 'translateX(-1rem)' : x > w - 95 ? 'translateX(calc(-100% + 1rem))' : ''
        label.classList.toggle('below', edge && y < (touch && h < 520 ? 95 : h / 2))
        const description = `${target.name} · ${meters} m`
        if (label.textContent !== description) label.textContent = description
      }
    }
  }
}
