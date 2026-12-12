import { airliftTiming } from './airlift'
import { clamp, dot, forward, norm, sub } from './math'
import { slowRate, tagLimit, tools, type Body, type Cell, type EventType, type Input, type UIState, type World } from './types'
import { bindControls } from './hud/controls'
import { layout } from './hud/layout'
import { Markers } from './hud/markers'

const priority = { hint: 0, message: 1, airlift: 1, pickup: 2, complete: 3 }
const toolActions = new Set<EventType>(['switch', 'pulse', 'tag', 'trigger', 'tether', 'release'])
const playKeys = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'AltLeft', 'AltRight', 'Space', 'KeyE', 'KeyK', 'Mouse0']

function duration(tenths: number) {
  const seconds = (tenths % 600 / 10).toFixed(1).padStart(4, '0')
  return `${Math.floor(tenths / 600)}:${seconds}`
}

function text(node: Element, value: string) {
  if (node.textContent !== value) node.textContent = value
}

function broken(world: World) {
  const n = world.physics.destroyed
  return `${n} ${n === 1 ? 'object' : 'objects'} broken`
}

function recoveryTip(remaining: Cell[]) {
  if (remaining.some(cell => cell.free)) return 'Move close or use the tether'
  if (remaining.length === 2) return `Hit the ${remaining[0].kind} and ${remaining[1].kind}`
  if (remaining.length === 1) {
    if (remaining[0].kind === 'train') return 'Hit the train or tracks'
    if (remaining[0].kind === 'tower') return 'Hit the tower crown'
    return 'Blast the floodgate'
  }
  return 'Hit the tower, train and gate'
}

export class Hud {
  private nodes: Record<string, HTMLElement>
  private markers: Markers
  readonly cancelContacts: () => void
  private noticeTime = 0
  private noticeKind: keyof typeof priority = 'hint'
  private hitTime = 0
  private held?: Body
  private muted = false
  private started?: number
  private pausedAt?: number
  private recovery?: { time: number, detail: string }
  private best = Infinity
  private airlifted = false

  constructor(private root: HTMLElement, send: (code: string, down: boolean) => void, private input: Input) {
    root.innerHTML = layout
    this.nodes = Object.fromEntries([...root.querySelectorAll<HTMLElement>('[id]')].map(el => [el.id, el]))
    this.markers = new Markers(this.nodes.play)
    this.cancelContacts = bindControls(root, send, input)
  }

  // Use wall time so slow motion and long frames still count toward the run.
  setPaused(paused: boolean) {
    if (paused) {
      this.pausedAt ??= performance.now()
    } else if (this.pausedAt !== undefined) {
      if (this.started !== undefined) this.started += performance.now() - this.pausedAt
      this.pausedAt = undefined
    }
  }

  private notify(kind: keyof typeof priority, title: string, detail = '') {
    if (this.noticeTime > 0 && priority[this.noticeKind] > priority[kind]) return
    this.noticeKind = kind
    this.noticeTime = kind === 'complete' ? 5 : 2.2
    const { notice } = this.nodes
    text(notice.firstElementChild!, title)
    text(notice.lastElementChild!, detail)
    notice.classList.toggle('success', kind === 'complete')
    notice.hidden = false
  }

  step(world: World, dt: number) {
    if (this.started === undefined && (this.input.moveX || this.input.moveY || playKeys.some(k => this.input.pressed.has(k)))) {
      this.started = performance.now()
    }
    const elapsed = world.slow ? dt / slowRate : dt
    this.noticeTime -= elapsed
    this.hitTime = Math.max(0, this.hitTime - elapsed)
    for (const event of world.physics.events) {
      // Discard instructions for an action the player has already performed.
      if (this.noticeTime > 0 && this.noticeKind === 'hint' && toolActions.has(event.type)) {
        this.noticeTime = 0
      }
      switch (event.type) {
        case 'blast':
        case 'tag':
        case 'tether': {
          if (event.type === 'tether') this.held = event.body
          const { p, yaw, pitch } = world.camera
          if (dot(forward(yaw, pitch), norm(sub(event.p, p))) > .94) this.hitTime = .2
          break
        }
        case 'hint':
        case 'message':
          if (event.text) this.notify(event.type, event.text)
          break
        case 'switch':
          if (this.root.classList.contains('mobile')) {
            const tool = world.player.tool
            const tip = tool === 'pulse' ? 'Hold to fire' : tool === 'tag' ? 'Tap to place a tag' : 'Hold to grab'
            this.notify('hint', tool, tip)
          }
          break
        case 'pickup':
          this.notify('pickup', `${event.text ?? 'Cell'} recovered`)
          break
        case 'complete': {
          const time = this.started === undefined ? 0 : Math.round((performance.now() - this.started) / 100)
          this.recovery = { time, detail: `${duration(time)} · ${broken(world)}` }
          this.best = Math.min(this.best, time)
          this.notify('complete', 'Recovery complete', this.recovery.detail)
          break
        }
        case 'airlift':
          if (event.text === 'inbound') {
            this.noticeTime = 0
            this.notify('airlift', 'Airlift inbound', 'Move the orange pod to the cyan ring')
          } else if (event.text === 'success') {
            this.airlifted = true
            this.notify('complete', 'Airlift complete', 'Rescue pod recovered')
          }
          break
        case 'rebuild':
          this.noticeTime = this.hitTime = 0
          this.started = undefined
          this.recovery = undefined
          this.airlifted = false
          this.cancelContacts()
          this.notify('hint', 'District rebuilt')
          break
      }
    }
    if (!world.player.tether) this.held = undefined
  }

  private menu(world: World, ui: UIState, count: number) {
    const { overlay, pause, guide, summary } = this.nodes
    const changed = overlay.hidden === ui.paused || guide.hidden === ui.help
    if (changed) {
      this.cancelContacts()
      this.nodes.play.hidden = ui.paused
      overlay.hidden = !ui.paused
      guide.hidden = !ui.help
      pause.hidden = ui.help
      if (ui.paused) {
        overlay.scrollTop = 0
        const current = ui.help ? guide : pause
        current.querySelector('button')!.focus({ preventScroll: true })
      }
    }
    if (ui.paused) {
      const { recovery, best } = this
      text(summary, recovery ? 'Recovery ' + recovery.detail : `${count} / 3 cells recovered · ${broken(world)}`)
      const history = []
      if (this.airlifted) history.push('Airlift complete')
      if (best < (recovery?.time ?? Infinity)) history.push('Best recovery ' + duration(best))
      this.nodes.history.hidden = !history.length
      text(this.nodes.history, history.join(' · '))
      const job = pause.querySelector<HTMLButtonElement>('[data-code="KeyB"]')!
      job.hidden = !world.complete
      text(job.querySelector('span')!, world.airlift ? 'Cancel airlift' : 'Start airlift')
      text(pause.querySelector('[data-code="KeyM"] span')!, ui.muted ? 'Sound off' : 'Sound on')
      text(pause.querySelector('[data-code="KeyK"] span')!, world.aerial ? 'Return to street' : 'Start cascade')
    }
  }

  private objective(world: World, touch: boolean, remaining: Cell[], carryingPod: boolean) {
    const h = this.nodes
    const { airlift, complete, player } = world
    h.objective.classList.toggle('airlift', !!airlift)
    h.job.hidden = !complete
    h.count.hidden = complete
    text(h.count.firstElementChild!, String(world.cells.length - remaining.length))
    text(h.job.lastElementChild!, airlift ? 'Cancel' : 'Airlift')
    if (airlift?.pod.kinematic) {
      const { phase, elapsed } = airlift
      const attaching = phase === 'inbound' || (phase === 'hoist' && elapsed < airliftTiming.latch)
      text(h.goal, attaching ? 'Securing pod' : 'Pod secured')
      if (attaching) text(h.advice, phase === 'inbound' ? 'Helicopter inbound' : 'Attaching cable')
      else text(h.advice, phase === 'hoist' ? 'Lifting pod' : 'Helicopter departing')
    } else if (airlift) {
      text(h.goal, 'Airlift')
      if (player.tool !== 'tether') {
        text(h.advice, touch ? 'Select the tether' : 'Press 3 to select the tether')
      } else if (carryingPod) {
        text(h.advice, 'Carry or throw it into the ring')
      } else {
        text(h.advice, 'Grab the orange pod')
      }
    } else if (complete) {
      text(h.goal, 'Free play')
      text(h.advice, touch ? 'Rebuild in Pause' : 'Hold X to rebuild the district')
    } else {
      text(h.goal, 'Recover power cells')
      text(h.advice, recoveryTip(remaining))
    }
    this.markers.update(world, touch, !h.notice.hidden, carryingPod)
  }

  render(world: World, ui: UIState) {
    const h = this.nodes
    const remaining = world.cells.filter(cell => !cell.collected)
    this.root.classList.toggle('mobile', ui.touch)
    this.root.classList.toggle('locked', ui.locked)
    this.root.style.setProperty('--rebuild', String(ui.rebuild))
    if (this.muted !== ui.muted) {
      this.muted = ui.muted
      if (!ui.paused) this.notify('hint', ui.muted ? 'Sound off' : 'Sound on')
    }
    this.menu(world, ui, world.cells.length - remaining.length)
    if (ui.paused) return

    if (world.player.grapple && this.noticeKind === 'hint') this.noticeTime = 0
    if (world.airlift?.pod.kinematic && this.noticeKind === 'airlift') this.noticeTime = 0
    if (world.aerial && (!h.play.classList.contains('aerial') || this.noticeKind !== 'complete')) {
      this.noticeTime = this.hitTime = 0
    }
    h.play.classList.toggle('aerial', world.aerial)
    h.rebuild.hidden = ui.rebuild <= 0
    h.notice.hidden = this.noticeTime <= 0
    if (this.noticeTime > 0) h.notice.style.opacity = String(clamp(this.noticeTime * 4, 0, 1))
    if (world.aerial) return

    const { player, tags } = world
    const carryingPod = !!world.airlift && this.held === world.airlift.pod
    this.objective(world, ui.touch, remaining, carryingPod)

    if (this.root.dataset.tool !== player.tool) {
      this.root.dataset.tool = player.tool
      tools.forEach((name, i) => {
        h.tools.children[i].setAttribute('aria-pressed', String(name === player.tool))
      })
    }
    h.play.classList.toggle('slow', world.slow)
    h.play.classList.toggle('grappling', !!player.grapple)
    const aiming = this.input.down.has('Mouse2')
    h.play.classList.toggle('aiming', aiming)
    h.sight.classList.toggle('active', !!player.tether || player.firing)
    h.aperture.style.transform = `scale(${(1 + .85 * player.kick - .24 * player.aim).toFixed(2)})`
    h.hit.style.opacity = String(Math.min(1, this.hitTime * 8))
    h.hit.style.transform = `scale(${(1.35 - this.hitTime * 2.5).toFixed(2)})`

    text(h.look, ui.locked || aiming || player.firing ? 'Aim' : 'Hold to look')
    h.trigger.hidden = !tags.length
    text(h.trigger.lastElementChild!, `${tags.length}/${tagLimit}`)
    h.links.parentElement!.hidden = !tags.length
    text(h.links, String(tags.length))
    let primary = player.tool === 'pulse' ? 'Fire' : player.tool === 'tag' ? 'Place tag' : 'Grab'
    let action = ''
    if (player.reeling) {
      primary = 'Reel in'
      action = 'Hold to collect · Release to drop'
    } else if (this.held?.kind === 'train') {
      primary = 'Tow'
      action = 'Release to drop'
    } else if (player.tether) {
      primary = 'Throw'
      if (!carryingPod) action = 'Release to throw'
      if (this.held?.kind === 'car') action += aiming ? ' and follow' : ' · Aim to follow'
    } else if (player.grapple) {
      action = ui.touch ? 'Jump to launch' : 'Space to launch'
    }
    text(h.primary, primary)
    h.action.hidden = !action
    text(h.action, action)
  }
}
