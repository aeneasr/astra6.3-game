import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({
  server: { middlewareMode: true, ws: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
const { Session, createInput, drainInput, tick } = await vite.ssrLoadModule('/src/session.ts')
const { dist, sub } = await vite.ssrLoadModule('/src/math.ts')
await vite.close()

function play() {
  const session = new Session(16 / 9)
  const { world } = session
  const input = createInput()
  const notices = []
  function advance(seconds) {
    for (let i = 0; i < Math.round(seconds / tick); i++) {
      session.step(input)
      for (const event of world.physics.events) {
        if (event.type === 'complete' || event.type === 'airlift') notices.push(event.text ?? event.type)
      }
      world.physics.events.length = 0
      drainInput(input)
    }
  }
  function aim(point) {
    const [x, y, z] = sub(point, world.camera.p)
    const sensitivity = 0.00245 // Radians per mouse pixel without zoom.
    input.dx = (Math.atan2(x, -z) - world.player.yaw) / sensitivity
    input.dy = (world.player.pitch - Math.atan2(y, Math.hypot(x, z))) / sensitivity
  }
  function nearest(kind) {
    const { p } = world.player
    return world.physics.bodies.filter(b => b.kind === kind)
      .sort((a, b) => dist(p, a.p) - dist(p, b.p))[0]
  }
  return { world, input, advance, aim, nearest, notices }
}

test('cascades release the tower cell and leave no suspended windows or stairs', () => {
  const { world, input, advance } = play()
  const tower = world.cells.find(cell => cell.kind === 'tower')
  assert.equal(tower.free, false)
  // Each cascade takes down a different avenue. Allow time for the next charge.
  for (let i = 0; i < 3; i++) {
    input.pressed.add('KeyK')
    advance(tick)
    assert.ok(world.aerial)
    advance(14)
    assert.ok(!world.aerial)
  }
  // Only the foundation and objects resting directly on it may stay fixed.
  // Check the base of each tread, including those on the ground floor.
  const suspended = world.physics.bodies.find(b =>
    b.building && !b.dynamic && (b.kind === 'window' || b.p[1] - b.size[1] / 2 > 0.3))
  if (suspended) {
    const { building, floor, kind, id } = suspended
    assert.fail(`Building ${building} still has a fixed ${kind} (${id}) on floor ${floor}`)
  }

  assert.ok(tower.free && !tower.collected)
  input.dx = 115 // Run toward the tower side of the boulevard.
  input.down.add('KeyW').add('ShiftLeft')
  advance(4.5)
  assert.ok(tower.collected)
})

test('the player can grapple onto the train, ride it and jump on the roof', () => {
  const { world, input, advance } = play()
  const { player } = world
  input.down.add('KeyF')
  advance(1.8)
  input.down.clear()
  assert.ok(player.grounded && player.p[1] > 11)
  const [x, roof] = player.p
  const offset = world.train[0] - x
  advance(1)
  assert.ok(player.grounded && player.p[0] > x + 10)
  assert.ok(Math.abs(world.train[0] - player.p[0] - offset) < 0.2)

  input.pressed.add('Space')
  advance(0.2)
  assert.ok(!player.grounded && player.p[1] > roof + 1)
  advance(0.7)
  assert.ok(player.grounded && Math.abs(player.p[1] - roof) < 0.1)
})

test('a roof grapple keeps the third-person camera steady through landing', () => {
  const { world, input, advance } = play()
  const { player, camera } = world
  input.dx = -19
  input.dy = -146 // Aim at the tower roof above the train.
  input.down.add('KeyF')
  advance(tick) // Exclude the initial mouse turn.
  let peak = 0
  for (let i = 0; i < Math.round(3 / tick); i++) {
    const eye = [...camera.p]
    advance(tick)
    assert.equal(player.firstPerson, false)
    peak = Math.max(peak, dist(eye, camera.p))
  }
  assert.ok(player.grounded && player.p[1] > 30)
  // The climb moves the player about 0.31 m per tick at full speed.
  assert.ok(peak < 0.5, `The camera moved ${peak.toFixed(3)} m in one tick`)
})

test('a tag derails the train and the tether tows a grounded car without throwing it', () => {
  const { world, input, advance, aim, nearest } = play()
  const train = world.cells.find(cell => cell.kind === 'train')
  assert.ok(world.train && !train.free)
  input.pressed.add('Digit2').add('Mouse0')
  advance(tick)
  assert.equal(world.tags.length, 1)
  const x = world.tags[0][0]
  advance(0.35)
  assert.ok(world.tags[0][0] > x + 4)
  assert.ok(!world.derailed)

  input.pressed.add('KeyE')
  advance(2)
  assert.equal(world.tags.length, 0)
  assert.ok(world.derailed && !world.train)
  assert.ok(world.physics.bodies.some(b => b.kind === 'train' && b.dynamic && b.p[1] < 6))
  assert.ok(train.free && !train.collected)

  input.dx = 165 // Turn north from the starting view.
  input.down.add('KeyW').add('ShiftLeft')
  advance(2)
  assert.ok(train.collected)
  assert.ok(!world.complete)

  input.down.clear()
  input.pressed.add('KeyV').add('Digit3')
  advance(0.4)
  const { player } = world
  const coach = nearest('train')
  const z = coach.p[2]
  aim(coach.p)
  input.down.add('Mouse0')
  advance(0.1)
  assert.ok(player.tether)
  aim([0, 10, 28]) // Pull toward the starting street and look up.
  advance(2)
  assert.ok(coach.p[2] > z + 2 && coach.p[1] < 3)
  input.down.clear()
  advance(tick)
  assert.ok(!player.tether && Math.hypot(...coach.v) < 10)
})

test('the tether can resume a cell pickup without grabbing another object', () => {
  const { world, input, advance, aim, nearest } = play()
  const { player } = world
  const tower = world.cells.find(cell => cell.kind === 'tower')
  input.pressed.add('KeyV')
  advance(tick)
  aim(tower.p)
  input.pressed.add('Mouse0')
  advance(0.8)
  const start = dist(player.p, tower.p)
  assert.ok(tower.free && start > 40)

  aim(tower.p)
  input.pressed.add('Digit3')
  input.down.add('Mouse0')
  advance(0.6)
  assert.ok(player.reeling === tower && dist(player.p, tower.p) < start - 10)
  const [x, , z] = tower.p
  input.down.clear()
  advance(1.7)
  assert.ok(!player.reeling && !player.tether && !tower.collected)
  assert.ok(tower.p[1] < 2 && Math.hypot(tower.p[0] - x, tower.p[2] - z) < 1)

  aim(tower.p)
  input.down.add('Mouse0')
  advance(0.1)
  const car = nearest('car')
  aim(car.p) // Keep holding the button through pickup.
  advance(2)
  assert.ok(tower.collected && !player.reeling)
  assert.ok(!player.tether && !car.dynamic, 'Holding the button must not grab the car after pickup')
  input.down.clear()
  advance(tick)
  input.down.add('Mouse0')
  advance(tick)
  assert.ok(player.tether && car.dynamic, 'A new press must grab the car')
})

test('a pulse opens the gate and the player can run through the flood to collect the cell', () => {
  const { world, input, advance } = play()
  const gate = world.cells.find(cell => cell.kind === 'gate')
  assert.ok(!gate.free && !world.waterLevel)
  // Aim down the boulevard, under the rail bridge.
  input.dx = 165
  input.dy = 120
  input.pressed.add('Mouse0')
  advance(2)
  assert.ok(gate.free && !gate.collected)
  assert.ok(world.waterLevel > 0)
  assert.ok(!world.derailed)

  input.down.add('KeyW').add('ShiftLeft')
  advance(12)
  assert.ok(world.floodFront > 0)
  assert.ok(world.player.p[2] < -35)
  assert.ok(gate.collected)
})

test('all three cells unlock an airlift and the helicopter leaves with the tethered pod', () => {
  const { world, input, advance, aim, notices } = play()
  const { tower, train, gate } = Object.fromEntries(world.cells.map(cell => [cell.kind, cell]))
  // Follow the moving markers, including cells displaced by debris or the flood.
  function approach(goal) {
    input.down.add('KeyW').add('ShiftLeft')
    for (let i = 0; i < 120 && !goal.collected; i++) {
      const point = goal.p ?? goal
      const [x, , z] = sub(point, world.player.p)
      if (Math.hypot(x, z) < 1.9) break
      aim(point)
      advance(0.1)
    }
    input.down.clear()
    advance(0.3)
  }

  input.pressed.add('KeyV')
  advance(tick)
  for (const cell of [tower, train, gate]) {
    aim(cell.p)
    advance(tick)
    input.pressed.add('Mouse0')
    advance(0.6)
  }
  advance(2)
  approach(train)
  approach(tower)
  assert.ok(train.collected && tower.collected && !gate.collected)
  input.pressed.add('KeyB')
  advance(tick)
  assert.ok(!world.airlift, 'Two cells must not unlock an airlift')
  approach(gate)
  assert.ok(gate.collected && world.complete)
  assert.deepEqual(notices, ['complete'])

  input.pressed.add('KeyB')
  advance(6)
  const job = world.airlift
  assert.equal(job?.phase, 'ready')
  const [x, y, z] = job.target
  approach([0, y, z])
  approach([job.pod.p[0] + 16, y, job.pod.p[2]])
  aim(job.pod.p)
  input.pressed.add('Digit3')
  input.down.add('Mouse0')
  advance(1)
  assert.ok(world.player.tether && dist(world.player.tether, job.pod.p) < 0.5)
  aim([x, y + 1.5, z])
  advance(0.7)
  input.down.clear()
  advance(1)
  assert.equal(job.phase, 'hoist')
  const height = job.pod.p[1]
  advance(4)
  assert.equal(job.phase, 'depart')
  assert.ok(job.pod.p[1] > height + 2)
  advance(6)
  assert.ok(!world.airlift, 'The airlift must end after departure')
  assert.ok(dist(job.helicopter, job.target) > 70 && dist(job.pod.p, job.helicopter) < 15)
  assert.ok(job.pod.dead && world.complete)
  assert.equal(notices.at(-1), 'success')
})
