import { clamp } from '../math'
import type { Input } from '../types'

type Send = (code: string, down: boolean) => void
type Contact = { code: string, x: number, y: number, element: HTMLElement }

/** Capture each finger independently, so movement, aim and tools can overlap. */
export function bindControls(root: HTMLElement, send: Send, input: Input) {
  const pad = root.querySelector<HTMLElement>('#pad')!
  const aim = pad.querySelector<HTMLButtonElement>('[data-code="Mouse2"]')!
  const stick = root.querySelector<HTMLElement>('#stick')!
  const thumb = stick.firstElementChild as HTMLElement
  const contacts = new Map<number, Contact>()
  let reach = 0

  function setAim(active: boolean) {
    aim.setAttribute('aria-pressed', String(active))
    send('Mouse2', active)
  }

  function release(id: number) {
    const contact = contacts.get(id)
    if (!contact) return
    contacts.delete(id)
    const { code, element } = contact
    if (code === 'move') {
      input.moveX = input.moveY = 0
      send('ShiftLeft', false)
      reach = 0
      stick.style.left = stick.style.top = thumb.style.transform = ''
    } else if (code !== 'look') {
      element.classList.remove('held')
      send(code, false)
    }
  }

  function cancel() {
    for (const id of contacts.keys()) release(id)
    if (aim.getAttribute('aria-pressed') === 'true') setAim(false)
  }

  root.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !(event.target instanceof Element)) return
    if (pad.contains(event.target) && event.pointerType !== 'touch') return
    const button = event.target.closest('button')
    if (!button && !pad.contains(event.target)) return
    const { clientX: x, clientY: y, pointerId: id } = event
    const code = button === aim ? 'look'
      : button?.dataset.code ?? (x < innerWidth * .4 && !reach ? 'move' : 'look')
    // Keep native click and focus handling for the pause menu.
    if (button && !pad.contains(button) && code !== 'KeyX') return
    if (button?.classList.contains('held')) return
    event.preventDefault()
    const element = button ?? pad
    if (!document.pointerLockElement) element.setPointerCapture(id)
    contacts.set(id, { code, x, y, element })
    // A zoom toggle lets two thumbs steer and fire at the same time.
    if (button === aim) {
      setAim(!input.down.has('Mouse2'))
    } else if (code === 'move') {
      reach = stick.offsetWidth * .4
      stick.style.left = x + 'px'
      stick.style.top = y + 'px'
    } else if (button) {
      button.classList.add('held')
      send(code, true)
    }
  })

  root.addEventListener('pointermove', event => {
    const contact = contacts.get(event.pointerId)
    if (!contact) return
    const { code, x, y } = contact
    const dx = event.clientX - x
    const dy = event.clientY - y
    if (code === 'move') {
      const length = Math.hypot(dx, dy)
      const scale = clamp((length / reach - .1) / .8, 0, 1) / Math.max(length, 1)
      input.moveX = dx * scale
      input.moveY = -dy * scale
      thumb.style.transform = `translate(${input.moveX * reach}px, ${-input.moveY * reach}px)`
      send('ShiftLeft', length > reach)
    } else if (code === 'look' || code === 'Mouse0' || code === 'KeyF') {
      input.dx += dx * 2.6
      input.dy += dy * 2.6
      contact.x = event.clientX
      contact.y = event.clientY
    }
  })

  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
    root.addEventListener(event, e => release(e.pointerId))
  }

  root.addEventListener('click', event => {
    if (!(event.target instanceof Element)) return
    const button = event.target.closest('button')
    const code = button?.dataset.code
    if (!button || !code || code === 'KeyX' || (pad.contains(button) && event.detail)) return
    if (button === aim) return setAim(!input.down.has('Mouse2'))
    send(code, true)
    send(code, false)
  })

  const reset = root.querySelector<HTMLButtonElement>('[data-code="KeyX"]')!
  for (const event of ['keydown', 'keyup'] as const) {
    reset.addEventListener(event, e => {
      if (e.code !== 'Space' && e.code !== 'Enter') return
      e.preventDefault()
      if (!e.repeat) send('KeyX', event === 'keydown')
    })
  }
  reset.addEventListener('blur', () => send('KeyX', false))
  window.addEventListener('blur', cancel)
  root.addEventListener('contextmenu', event => event.preventDefault())
  return cancel
}
