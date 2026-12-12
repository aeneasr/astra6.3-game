import './style.css'
import { Hud } from './hud'
import { Renderer } from './renderer'
import { Session, createInput, drainInput, tick } from './session'
import { Sound } from './sound'
import { slowRate, type Frame, type UIState } from './types'

const rebuildMs = 750
const controls = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft', 'ShiftRight',
  'Digit1', 'Digit2', 'Digit3', 'KeyE', 'KeyF', 'AltLeft', 'AltRight',
  'KeyQ', 'KeyV', 'KeyX', 'KeyP', 'KeyH', 'KeyM', 'KeyK', 'KeyB', 'Escape',
])

function viewportAspect() {
  return Math.max(1, innerWidth) / Math.max(1, innerHeight)
}

function start() {
  const canvas = document.querySelector<HTMLCanvasElement>('#game')!
  const renderer = new Renderer(canvas)
  const sound = new Sound()
  const frame: Frame = { parts: [], sprites: [], lights: [] }
  const input = createInput()
  const ui: UIState = {
    paused: false, help: false, muted: false, locked: false, rebuild: 0,
    touch: matchMedia('(pointer: coarse)').matches,
  }
  const hud = new Hud(document.getElementById('hud')!, send, input)
  let session = new Session(viewportAspect())
  let previous = 0
  let accumulator = 0
  let rebuildStart: number | null = null
  let pausedBeforeHelp = false
  let relock = false
  let interacted = false
  let contextLost = false
  let redraw = true

  function clearInput() {
    session.operator.cancelGrip()
    drainInput(input)
    input.down.clear()
    input.moveX = input.moveY = 0
    rebuildStart = null
    ui.rebuild = 0
  }

  async function lockMouse() {
    if (ui.touch || document.pointerLockElement === canvas) return
    try {
      await canvas.requestPointerLock?.()
    } catch {
      // Dragging still moves the camera if the browser blocks pointer lock.
    }
  }

  function releaseMouse() {
    // The following lock change is intentional. Only an external loss pauses play.
    ui.locked = false
    if (document.pointerLockElement === canvas) document.exitPointerLock()
  }

  function syncPause() {
    const paused = ui.paused || contextLost
    sound.setPaused(paused)
    hud.setPaused(paused)
  }

  function pause(paused: boolean, help = false) {
    clearInput()
    ui.help = help
    if (paused === ui.paused) return
    ui.paused = paused
    previous = 0
    syncPause()
    if (paused) {
      relock = ui.locked
      releaseMouse()
    } else if (relock) {
      void lockMouse()
    }
  }

  function send(code: string, down: boolean) {
    if (contextLost) return
    if (!down) {
      input.down.delete(code)
      // A release can arrive after the hold threshold but before the next frame.
      if (code === 'KeyX' && rebuildStart !== null && performance.now() - rebuildStart < rebuildMs) {
        rebuildStart = null
        ui.rebuild = 0
      }
      return
    }
    if (code === 'KeyM') {
      ui.muted = !ui.muted
      sound.setMuted(ui.muted)
    } else if (code === 'KeyH' || (code === 'Escape' && ui.help)) {
      if (ui.help) pause(pausedBeforeHelp)
      else {
        pausedBeforeHelp = ui.paused
        pause(true, true)
      }
    } else if (code === 'Escape' || code === 'KeyP') {
      pause(!ui.paused)
    } else if (code === 'KeyX') {
      if (ui.help) return
      rebuildStart ??= performance.now()
      input.pressed.add(code)
    } else {
      const resume = code === 'KeyV' || code === 'KeyK' || (code === 'KeyB' && session.world.complete)
      if (ui.paused && resume) pause(false)
      if (ui.paused || input.down.has(code)) return
      input.down.add(code)
      input.pressed.add(code)
    }
  }

  function activate() {
    interacted = true
    sound.unlock()
  }

  document.addEventListener('keydown', event => {
    if (event.metaKey || event.ctrlKey || !controls.has(event.code)) return
    if (ui.paused && event.code === 'Space' && event.target instanceof HTMLButtonElement) return
    event.preventDefault()
    if (event.repeat) return
    activate()
    send(event.code, true)
  })
  document.addEventListener('keyup', event => send(event.code, false))
  document.addEventListener('pointerdown', event => {
    const touch = event.pointerType === 'touch'
    if (touch && navigator.userActivation?.isActive === false) interacted = true
    else activate()
    if (touch === ui.touch) return
    ui.touch = touch
    session.operator.cancelGrip()
    input.dx = input.dy = 0
    for (const code of ['Mouse0', 'Mouse2']) {
      input.down.delete(code)
      input.pressed.delete(code)
    }
    if (touch) {
      relock = false
      releaseMouse()
    } else {
      hud.cancelContacts()
    }
  }, true)
  document.addEventListener('pointerup', event => {
    // Some mobile browsers grant audio playback only when the finger lifts.
    if (event.pointerType === 'touch') sound.unlock()
  }, true)
  document.addEventListener('pointercancel', event => {
    if (event.target instanceof Element && event.target.closest('[data-code="Mouse0"]')) {
      session.operator.cancelGrip()
      input.pressed.delete('Mouse0')
    }
  }, true)
  document.addEventListener('pointerlockchange', () => {
    // A previous request may finish after a pause or the switch to touch.
    if (ui.paused || ui.touch) return releaseMouse()
    const wasLocked = ui.locked
    ui.locked = document.pointerLockElement === canvas
    if (wasLocked && !ui.locked) {
      // Some browsers consume Escape and only report loss of pointer lock.
      pause(true)
      relock = true
    }
  })
  canvas.addEventListener('contextmenu', event => event.preventDefault())
  function mouseDown(event: MouseEvent) {
    if (ui.touch || ui.paused || (event.button !== 0 && event.button !== 2)) return
    event.preventDefault()
    send('Mouse' + event.button, true)
    void lockMouse()
  }
  document.addEventListener('mouseup', event => send('Mouse' + event.button, false))
  document.addEventListener('mousemove', event => {
    if (ui.paused || ui.touch) return
    if (!ui.locked && !input.down.has('Mouse0') && !input.down.has('Mouse2')) return
    input.dx += event.movementX
    input.dy += event.movementY
  })
  function wheel(event: WheelEvent) {
    event.preventDefault()
    if (!ui.paused && event.deltaY) input.wheel = Math.sign(event.deltaY)
  }
  // On a hybrid device the touch pad can still cover the first mouse event.
  for (const surface of [canvas, document.getElementById('pad')!]) {
    surface.addEventListener('mousedown', mouseDown)
    surface.addEventListener('wheel', wheel, { passive: false })
  }
  function loseFocus() {
    if (interacted && !ui.paused) pause(true)
    else clearInput()
  }
  window.addEventListener('blur', loseFocus)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) loseFocus()
  })
  window.addEventListener('resize', () => {
    session.operator.aspect = viewportAspect()
    redraw = true
  })
  canvas.addEventListener('webglcontextlost', () => {
    contextLost = true
    clearInput()
    syncPause()
  })
  canvas.addEventListener('webglcontextrestored', () => {
    // Discard any contacts and movement received while the view was frozen.
    hud.cancelContacts()
    clearInput()
    previous = 0
    contextLost = false
    redraw = true
    syncPause()
  })

  function step() {
    const { world } = session
    session.step(input)
    sound.step(world, tick)
    hud.step(world, tick)
    world.physics.events.length = 0
    drainInput(input)
  }

  function draw() {
    session.draw(frame)
    renderer.render(session.world, frame)
    redraw = false
  }

  function update(now: number) {
    if (contextLost) return
    if (rebuildStart !== null) {
      ui.rebuild = Math.max(0, (now - rebuildStart) / rebuildMs)
      if (ui.rebuild >= 1) {
        pause(false)
        sound.reset()
        session = new Session(viewportAspect())
        const { world } = session
        world.physics.events.push({ type: 'rebuild', p: world.player.p, power: 1 })
        previous = 0
        accumulator = tick
      }
    }

    // Bound the catch-up work after a long frame. Each tick consumes input once.
    const elapsed = previous ? Math.min((now - previous) / 1000, 0.1) : 0
    previous = now
    if (!ui.paused) {
      accumulator += elapsed * (session.world.slow ? slowRate : 1)
      while (accumulator >= tick) {
        step()
        accumulator -= tick
      }
    }
    if (redraw || !ui.paused) draw()
    hud.render(session.world, ui)
  }

  function animate(now: number) {
    try {
      update(now)
      requestAnimationFrame(animate)
    } catch (error) {
      pause(true)
      showError(error, false)
    }
  }
  requestAnimationFrame(animate)
}

function showError(error: unknown, startup: boolean) {
  console.error(error)
  const dialog = document.createElement('dialog')
  const title = document.createElement('h2')
  title.id = 'error-title'
  dialog.setAttribute('aria-labelledby', title.id)
  title.textContent = startup ? 'Breakwater could not start' : 'Breakwater stopped'
  const message = document.createElement('p')
  message.id = 'error-message'
  dialog.setAttribute('aria-describedby', message.id)
  message.textContent = startup
    ? 'Check that your browser supports WebGL 2 and that graphics acceleration is on.'
    : 'Reload the game to start again with a new district.'
  const retry = document.createElement('button')
  retry.textContent = 'Reload game'
  retry.onclick = () => location.reload()
  dialog.addEventListener('keydown', event => event.stopPropagation())
  dialog.addEventListener('cancel', event => event.preventDefault())
  dialog.append(title, message, retry)
  document.body.append(dialog)
  dialog.showModal()
}

try {
  start()
} catch (error) {
  showError(error, true)
}
