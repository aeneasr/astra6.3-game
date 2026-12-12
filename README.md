# Breakwater

[Play on GitHub Pages](https://aeneasr.github.io/astra6.3-game/) · [Watch gameplay](https://aeneasr.github.io/astra6.3-game/Gameplay.mp4) · [Download for offline play](https://aeneasr.github.io/astra6.3-game/Breakwater.zip)

Recover three power cells in a coastal district. The train moves, the tide rises,
and buildings fall when they lose support. Choose your route. You can climb the
stairs, grapple to the roof, or break an opening in a wall.

[![A pulse breaks the elevated track as a freight train crosses the wet street.](public/breakwater.jpg)](https://aeneasr.github.io/astra6.3-game/)

## Play

Use a browser with WebGL 2 and graphics acceleration. For offline play,
extract `Breakwater.html` from the ZIP and open it in your browser.
You can also build this single file from source.

Click to fire a pulse at the elevated track. Move the mouse to look around.
The first click or key press enables sound. If the browser keeps the pointer
visible, hold the right mouse button and drag to turn. Press **H** for the
field guide.

Find the gold markers on Lumen Tower, the freight train and the floodgate.
Free each cell and move close to it. You can also select the tether with
**3** and hold the left mouse button to pull a free cell towards you.
You need a clear path to the cell.

| Action | Control |
| --- | --- |
| Move, sprint, jump | W A S D, hold Shift, Space |
| Grapple to a ledge or ride the train | Point at the surface and hold F or Alt |
| Aim | Hold the right mouse button |
| Pulse | Select 1 and click or hold the left mouse button |
| Tag an object | Select 2 and click. Press E to trigger up to six tags |
| Tether | Select 3 and hold the left button to lift an object. Release to throw it |
| Tow a derailed railcar | Hold the tether and move. Release to let go |
| Follow a thrown car | Hold aim as you release the tether |
| Switch tools | 1, 2, 3 or the mouse wheel |
| Trigger a chain of building collapses | K. Press K again to return to the street |
| Slow time or resume normal speed | Q |
| Switch between first and third person | V |
| Start or cancel Airlift after recovery | B |
| Pause, open the field guide, toggle sound | Esc or P, H, M |
| Rebuild the district and start again | Hold X |

On a touch screen, drag on the left to move and on the right to look.
Push the stick to its edge to sprint. Tap a tool to select it. You can
drag on the tool button while you use it. The pause menu has more controls.

## Try another route

Attach a tag to a car, throw the car at the gate and trigger the tag in
flight. You can keep exploring after recovery. Damage lasts until you
rebuild or reload.

The recovery result shows your time and how many objects broke. The timer
starts when you move or use a tool. Slow motion counts toward your time.
Pauses do not. Your best time lasts until you reload the page.

For the optional **Airlift** job, follow the marker to the orange rescue pod.
Use the tether to pull it into the cyan ring or throw it through the ring.
The helicopter lowers a cable and lifts the pod out of the district.
If you lose the pod in the harbor, it returns to Tide Street.

[Watch a full recovery and Airlift](https://aeneasr.github.io/astra6.3-game/Recovery.mp4)
or [read the playtest report](PLAYTEST.md).

## Build from source

Use Node.js 22.12 or later and npm. Run these commands in the project directory.

```sh
npm ci
npm run dev
```

Open the local address that Vite prints. The game has no account requirement,
remote assets or backend service.

| Command | Result |
| --- | --- |
| `npm run build` | Check TypeScript and create the static site in `dist/` |
| `npm run preview` | Serve the built site locally |
| `npm run standalone` | Check TypeScript and bundle the game, media and notices in `release/Breakwater.html` |
| `npm test` | Exercise gameplay through the fixed simulation loop |
| `npm run test:playwright` | Open Chromium and test controls, damage, pause and rebuild |

For the browser test, install the Playwright browser once with
`npx playwright install chromium`.

The GitHub repository keeps the source on `master`. GitHub Pages serves
the root of `gh-pages`. The site uses the contents of `dist/`, a
`.nojekyll` file, the recordings and a ZIP of the standalone HTML.
The game loads no video files.

## Engine

The game uses a custom WebGL 2 renderer, a rigid body simulation and Web Audio.
Vite builds the TypeScript and bundles the local assets.

- [The browser entry point](src/main.ts) handles controls, focus, pause and the frame clock.
  [The session](src/session.ts) advances the world at 90 simulation steps per second of game time.
- [Physics](src/physics.ts) tests oriented boxes in a spatial grid. The
  [support solver](src/physics/support.ts) tracks the parts that carry each floor.
  [Falling sections](src/physics/section.ts) can tilt and split into debris.
- [The operator](src/operator.ts) controls the camera, movement and tools.
  [Transit](src/transit.ts) manages the train, gate, water and cell recovery.
- [The renderer](src/renderer.ts) draws batches of geometry, shadow maps,
  reflections, water and particles. [Sound](src/sound.ts) mixes synthesized
  events and environmental sounds in stereo.

Breakwater is a single-player game. Its playable area is the central district.
The distant shore is scenery. Small trim pieces share collision boxes with
their supports. The simulation limits the number of loose fragments during
large collapses. The flood uses a moving surface that also moves the player,
cars and debris.

See the [material credits](public/materials/CREDITS.md) and the font notices
for [Barlow Condensed](public/fonts/Barlow-Condensed-OFL.txt) and
[IBM Plex Mono](public/fonts/IBM-Plex-Mono-OFL.txt).
