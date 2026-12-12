import { icon, type Icon } from './icons'
import { tools } from '../types'

function button(code: string, label: string, symbol: Icon) {
  return `<button type="button" data-code="${code}" aria-label="${label}">${icon(symbol)}</button>`
}

function menuAction(code: string, key: string, label: string, symbol: Icon) {
  return `<button type="button" data-code="${code}">${icon(symbol)}<span>${label}</span>
    <kbd>${key}</kbd></button>`
}

function guideRow(action: string, keyboard: string, touch: string) {
  return `<li><span>${action}</span><b class="keyboard">${keyboard}</b><b class="touch">${touch}</b></li>`
}

const guide = `
  <section id="guide" hidden>
    <div class="guide-head">
      <h1>Field guide</h1>
      <button type="button" data-code="KeyH">${icon('back')} Back <kbd>H</kbd></button>
    </div>
    <section class="mission">
      <h2>${icon('cell')} Recover three power cells</h2>
      <p>Blast the tower crown, hit the train or its tracks, and breach the floodgate.
        Follow the markers. Move close to each released cell or hold the tether on it to reel it in.</p>
      <p class="keyboard">Left-click to fire and lock the pointer. If the pointer stays free, drag to look around.</p>
      <p class="touch">Drag on the tool button to aim while you use it.</p>
    </section>
    <div class="guide-columns">
      <div>
        <h2>Movement</h2>
        <ul>
          ${guideRow('Look', 'Mouse', 'Drag right side')}
          ${guideRow('Move', 'W A S D', 'Drag left side')}
          ${guideRow('Sprint', 'Hold Shift', 'Push stick to edge')}
          ${guideRow('Jump', 'Space', 'Up arrow')}
          ${guideRow('Grapple', 'Hold F or Alt', 'Hold hook')}
          ${guideRow('Slow time', 'Q', 'Clock')}
          ${guideRow('Switch view', 'V', 'Pause menu')}
          ${guideRow('Pause', 'Esc or P', 'Pause button')}
        </ul>
      </div>
      <div>
        <h2>Equipment</h2>
        <ul>
          ${guideRow('Change tool', '1 2 3 or wheel', 'Tap tool')}
          ${guideRow('Aim', 'Hold right mouse', 'Tap crosshair')}
          ${guideRow('Pulse', 'Hold left mouse', 'Hold pulse')}
          ${guideRow('Place tag', 'Left mouse', 'Tap tag')}
          ${guideRow('Trigger tags', 'E', 'Burst button')}
          ${guideRow('Grab and throw', 'Hold left, then release', 'Hold tether, then release')}
          ${guideRow('Cascade', 'K', 'Pause menu')}
          ${guideRow('Rebuild', 'Hold X', 'Pause menu')}
        </ul>
      </div>
    </div>
    <p class="tip keyboard">Aim as you throw a tethered car to follow it. Press K to topple buildings in a chain reaction.
      Press K again to leave the aerial view. The collapse continues. Recover all cells to unlock the airlift (B).</p>
    <p class="tip touch">Aim as you throw a tethered car to follow it. A cascade topples buildings in a chain reaction.
      Tap Return to street to leave the aerial view. The collapse continues. Recover all cells to unlock Airlift.</p>
  </section>`

const menu = `
  <div id="overlay" role="dialog" aria-modal="true" aria-label="Breakwater" hidden>
    <div class="menu-body">
      <div class="brand">${icon('cell')} Breakwater</div>
      <section id="pause">
        <h1>Paused</h1>
        <p id="summary"></p>
        <p id="history" hidden></p>
        <div class="pause-commands">
          ${menuAction('KeyP', 'P', 'Resume', 'play')}
          ${menuAction('KeyH', 'H', 'Field guide', 'guide')}
          ${menuAction('KeyV', 'V', 'Switch view', 'eye')}
          ${menuAction('KeyM', 'M', 'Sound', 'sound')}
          ${menuAction('KeyK', 'K', 'Start cascade', 'trigger')}
          ${menuAction('KeyB', 'B', 'Start airlift', 'airlift')}
          ${menuAction('KeyX', 'X', 'Hold to rebuild', 'reset')}
        </div>
      </section>
      ${guide}
    </div>
  </div>`

const field = `
  <div id="objective">
    <div id="badge">${icon('cell')}${icon('airlift')}</div>
    <div>
      <strong id="goal"></strong>
      <div id="advice"></div>
    </div>
    <div id="count"><b>0</b><i>/</i>3</div>
    <button id="job" type="button" data-code="KeyB" hidden><kbd>B</kbd><b></b></button>
  </div>
  <div id="sight" aria-hidden="true">
    <svg viewBox="-25 -25 50 50">
      <g fill="none" stroke="currentColor" stroke-width="2" id="aperture">
        <path class="pulse" d="M-9-6Q-13 0-9 6 M9-6Q13 0 9 6 M0-12v5 M0 7v5"/>
        <path class="tag" d="M-6-10H6L9-5 M12 0l-6 10H2 M-2 10H-6L-12 0 M-9-5l3-5"/>
        <path class="tether" d="M-7-10h-4V10h4 M7-10h4V10H7"/>
      </g>
      <circle r="2" fill="white"/>
      <path id="hit" fill="none" stroke="var(--signal)" stroke-width="3" d="M-8-8l-6-6 M8 8l6 6 M-8 8l-6 6 M8-8l6-6"/>
    </svg>
  </div>
  <div id="notice" role="status" hidden>
    <strong></strong><span></span>
  </div>
  <div id="action" hidden></div>
  <div id="rebuild" hidden>Rebuilding</div>`

const equipment = `
  <div id="shortcuts" class="keyboard">
    <span><kbd>WASD</kbd> Move</span>
    <span id="hook"><kbd>F</kbd> Hold to grapple</span>
    <span id="time"><kbd>Q</kbd> Slow</span>
    <span><kbd>K</kbd> Cascade</span>
    <button type="button" data-code="KeyH"><kbd>H</kbd> Controls</button>
  </div>
  <div id="equipment">
    <div id="actions" class="keyboard">
      <span id="trigger" hidden><kbd>E</kbd> Trigger <b></b></span>
      <span>${icon('mouse')}<b id="primary"></b></span>
      <span id="zoom">${icon('mouse')}<b id="look"></b></span>
    </div>
    <div id="tools">
      ${tools.map((name, i) => `<button type="button" aria-label="${name}" data-code="Digit${i + 1}">
        <small>${i + 1}</small>${icon(name)}<span>${name}</span></button>`).join('')}
    </div>
  </div>`

const pad = `
  <div id="pad" class="touch">
    <div id="stick"><div></div></div>
    ${button('KeyP', 'Pause', 'pause')}
    ${button('KeyQ', 'Slow time', 'slow')}
    ${button('Mouse2', 'Aim', 'aim')}
    ${button('KeyF', 'Grapple', 'grapple')}
    ${button('Space', 'Jump', 'jump')}
    <button type="button" aria-label="Trigger tags" data-code="KeyE">${icon('trigger')}<small id="links"></small></button>
    <button type="button" aria-label="Use tool" data-code="Mouse0">
      ${tools.map(icon).join('')}
    </button>
  </div>`

export const layout = `
  <div id="play">
    ${pad}${field}${equipment}
    <button id="return" type="button" data-code="KeyK"><kbd>K</kbd> Return to street</button>
  </div>
  ${menu}`
