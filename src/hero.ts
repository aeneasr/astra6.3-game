import { add, clamp, dist, euler, inverse, lerp, mix3, mul, norm, qmul, rotate, sub } from './math'
import type { Frame, Player, Q4, Tool, V3, World } from './types'
import { footPose, sprintSpeed, travelHeading, walkSpeed } from './hero/gait'
import { clip, coat, harness, helmet, pack, rotor } from './hero/diver'
import { arm, leg, winch } from './hero/limbs'
import { drawResonator, support, tip } from './hero/resonator'
import { bend, bone, joint, point, type Joint } from './hero/rig'

const limbs = [-1, 1].map(side => ({ side, ...arm(side), ...leg(side) }))
type Limb = typeof limbs[number]
const winchOffset: V3 = [-0.072, 0.057, -0.024]

function viewModel(world: World) {
  return world.player.firstPerson && !world.aerial
}

function cameraJoint({ camera }: World): Joint {
  return { p: camera.p, q: euler(camera.pitch, -camera.yaw, -camera.roll) }
}

// Simulation and presentation sample the same hand transform. No previous
// rendered pose is needed to launch a pulse.
function resonator(world: World): Joint {
  const { player, time } = world
  const { aim, gait, kick, pitch, yaw, v } = player
  const speed = Math.hypot(v[0], v[2])
  const run = clamp(speed / sprintSpeed, 0, 1) * (player.grounded ? 1 : 0)
  const sway = Math.sin(gait) * run * (1 - 0.65 * aim)
  const rise = Math.sin(2.5*time)*0.004 - Math.sin(2*gait)*run*0.024
  const pull = player.tether ? 0.038 + Math.sin(time*22)*0.004 : 0
  if (viewModel(world)) {
    const field = Math.tan(world.camera.fov / 2)
    const offset = Math.min(0.242 - aim*0.117, 0.23 * field * (world.camera.aspect ?? 16/9))
    return joint(cameraJoint(world), [
      offset + sway*0.016,
      -0.154 - field*0.22 + rise*0.48 + kick*0.012,
      -0.493 - aim*0.067 + kick*0.057 + pull,
    ], euler(0.024 + kick*0.085 - 0.049*aim, 0.45*offset, -0.045 + 0.03*sway))
  }
  // Tuck the elbows when looking up. Reach forward to clear the knees when
  // looking down, especially at the top of a ledge.
  const up = Math.max(0, pitch / 1.4)
  const down = Math.max(0, -pitch / 1.4)
  const root = { p: player.p, q: euler(0, -yaw, 0) }
  const pivot = joint(root, [0, 1.39 + 0.14*aim + rise, -0.01 - (0.36 + run*0.06)*down], euler(pitch*0.9, 0, 0))
  return joint(pivot, [
    0.359 - aim*0.107 + sway*0.04, -0.157 - run*0.055 + kick*0.026 + 0.063*up,
    -0.314 - aim*0.055 + kick*0.071 + pull + up*(0.109 + aim*0.085),
  ], euler(pitch*0.1 + kick*0.135 - run*0.06, 0.061 - 0.045*aim, sway*0.09 - 0.045))
}

function climbingHand(world: World, chest: Joint, anchor: V3): Joint {
  const { camera } = world
  if (viewModel(world)) {
    const side = Math.min(0.213, 0.26 * Math.tan(camera.fov / 2) * (camera.aspect ?? 16/9))
    return joint(cameraJoint(world), [-side, -0.146, -0.535], euler(0, -0.19, 0.22))
  }
  const shoulder = point(chest, [-0.205, 0.449, 0])
  const dir = norm(sub(anchor, shoulder))
  return {
    p: add(shoulder, mul(dir, 0.647)),
    q: euler(Math.asin(clamp(dir[1], -1, 1)), Math.atan2(-dir[0], -dir[2]), 0.19),
  }
}

function reachFromGrip(grip: Joint, target: Joint, t: number): Joint {
  // Sweep clear of the second handle, taking the shorter wrist rotation.
  const a = grip.q, b = target.q
  const sign = a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3] < 0 ? -1 : 1
  const q: Q4 = [0, 0, 0, 0]
  for (let i = 0; i < 4; i++) q[i] = lerp(a[i], sign*b[i], t)
  const length = Math.hypot(...q)
  for (let i = 0; i < 4; i++) q[i] /= length
  const arc = 4*t*(1-t)
  return { p: add(mix3(grip.p, target.p, t), rotate(grip.q, [-0.075*arc, -0.083*arc, 0.04*arc])), q }
}

export function emitter(world: World): V3 {
  return point(resonator(world), tip)
}

function drawArm(frame: Frame, limb: Limb, player: Player, chest: Joint, hand: Joint, eye?: Joint, reach = 0) {
  const s = limb.side
  const wrist = point(hand, [0.033*s, -0.01, 0.066])
  let elbow: V3
  if (eye) {
    const near = point(eye, [0.32*s, -0.36, -0.068])
    elbow = add(wrist, mul(norm(sub(near, wrist)), 0.293))
  } else {
    const shoulder = point(chest, [0.205*s, 0.449, 0])
    const pole = rotate(chest.q, [0.62*s, -1, 0.62])
    elbow = bend(shoulder, wrist, pole, 0.321, 0.293)
    limb.sleeve.draw(frame, bone(shoulder, elbow, chest.q))
  }
  limb.cuff.draw(frame, bone(elbow, wrist, hand.q))
  limb.palm.draw(frame, hand)
  for (let i = 0; i < 4; i++) {
    const curl = s < 0 ? reach*(0.34 - 0.08*i) : (i === 0 ? player.kick*0.16 : 0)
    limb.finger.draw(frame, joint(hand, [0.036*s, 0.036 - 0.024*i, -0.024 + i*0.002],
      euler(0, -s*curl, s*(i-1)*0.044)))
  }
  if (s < 0) {
    const socket = joint(hand, winchOffset)
    winch.draw(frame, socket)
    if (player.grapple) frame.grappleOrigin = socket.p
  }
}

function drawLeg(frame: Frame, limb: Limb, player: Player, root: Joint, pelvis: Joint, velocity: V3, air: number, heading: number) {
  const s = limb.side
  const { ankle, toe, yaw } = footPose(s, player, velocity, heading, air)
  const hip = point(pelvis, [s*0.095, 0, 0])
  const localHip = rotate(inverse(root.q), sub(hip, root.p))
  const flat = Math.hypot(localHip[0]-ankle[0], localHip[2]-ankle[2])
  ankle[1] = Math.max(ankle[1], localHip[1] - Math.sqrt(Math.max(0, 0.87**2 - flat**2)))
  const boot = joint(root, ankle, euler(toe, yaw, 0))
  const x = Math.cos(heading), z = Math.sin(heading)
  const pole = rotate(root.q, [s*0.2*x + z, 0, -x + s*0.2*z])
  const knee = bend(hip, boot.p, pole, 0.44, 0.437)
  limb.thigh.draw(frame, bone(hip, knee, pelvis.q))
  limb.shin.draw(frame, bone(knee, boot.p, qmul(root.q, euler(0, -heading, 0))))
  limb.boot.draw(frame, boot)
}

// Corrugated breathing hose. Both ends are attached to the fittings, while
// the bend follows the helmet independently of the pack.
function breathingHose(frame: Frame, chest: Joint, head: Joint) {
  const start = point(chest, [0.173, 0.429, 0.193])
  const bendA = point(chest, [0.181, 0.563, 0.207])
  const bendB = point(head, [0.207, -0.094, 0.187])
  const end = point(head, [0.12, -0.087, 0.1])
  let a = start
  for (let i = 1; i <= 12; i++) {
    const t = i / 12
    const middle = mix3(bendA, bendB, t)
    const b = mix3(mix3(mix3(start, bendA, t), middle, t), mix3(middle, mix3(bendB, end, t), t), t)
    const q = bone(a, b, chest.q).q
    const p = mix3(a, b, 0.5)
    frame.parts.push({ p, q, size: [0.033, dist(a,b) + 0.033, 0.033], mat: 'rubber', color: 0x18202b, shape: 'capsule' })
    frame.parts.push({ p, q, size: [0.036, 0.008, 0.036], mat: 'metal', color: i > 10 ? 0xf6a039 : 0x405465, shape: 'cylinder' })
    a = b
  }
}

export class Hero {
  private lastTime = 0
  private lastYaw = 0
  private lastTool?: Tool
  private vertical = 0
  private air = 0
  private landedAt = 0
  private impact = 0
  private turn = 0
  private heading = 0
  private changing = 0
  private anchor: V3 | null = null
  private reach = 0

  draw(world: World, frame: Frame) {
    const { player, time } = world
    const { yaw, pitch, gait, aim, kick, tool } = player
    const dt = clamp(time - this.lastTime, 0, 0.15)
    const delta = yaw - this.lastYaw
    if (this.lastTool && dt > 0) {
      const rate = Math.atan2(Math.sin(delta), Math.cos(delta)) / dt
      this.turn = lerp(this.turn, clamp(rate*0.11, -1, 1), 1 - Math.exp(-13*dt))
      if (tool !== this.lastTool) this.changing = 1
      if (player.grounded && this.vertical < -2) {
        this.landedAt = time
        this.impact = clamp(-this.vertical / 9, 0, 1)
      }
      this.air = lerp(this.air, player.grounded ? 0 : 1, 1 - Math.exp(-16*dt))
    } else if (!this.lastTool) {
      this.air = player.grounded ? 0 : 1
      this.reach = player.grapple ? 1 : 0
    }
    this.reach = clamp(this.reach + dt*(player.grapple ? 8.5 : -6.5), 0, 1)
    if (player.grapple) this.anchor = player.grapple
    else if (!this.reach) this.anchor = null
    this.lastTime = time
    this.lastYaw = yaw
    this.lastTool = tool
    this.vertical = player.v[1]
    // Load the knees over 75 ms after contact, then recover more slowly.
    const age = Math.max(0, time - this.landedAt) / 0.075
    const landing = this.impact * age * Math.exp(1 - age)
    this.changing *= Math.exp(-8*dt)

    const root: Joint = { p: player.p, q: euler(0, -yaw, 0) }
    const velocity = rotate(inverse(root.q), player.v)
    const speed = Math.hypot(velocity[0], velocity[2])
    const run = clamp(speed/walkSpeed, 0, 1) * (1 - this.air)
    const sprint = clamp((speed-walkSpeed)/(sprintSpeed-walkSpeed), 0, 1)
    const breath = Math.sin(time*2.5)
    const shift = Math.cos(gait-0.65) * run
    const bob = -Math.sin(2*gait)*run*(0.024 + 0.012*sprint)
    const sway = run*Math.sin(gait)
    const hips: V3 = [shift*0.022 + 0.006*breath, 0.94 - 0.056*run + bob - landing*0.129, 0.024*(1-run)]
    // Keep both leg tracks on opposite sides of travel even in a full strafe.
    // The upper body can still twist to face the aiming direction.
    const direction = travelHeading(velocity) * (1 - this.air)
    this.heading = lerp(this.heading, direction, 1 - Math.exp(-25*dt))
    const pelvis = joint(root, hips, euler(0, -0.21*(1-run) - 0.75*this.heading + 0.14*shift + this.turn*0.31, 0.035*sway))
    const lean = clamp(velocity[0]/sprintSpeed, -1, 1)
    const chest = joint(root, hips, euler(
      -0.101 - run*(0.115 + 0.115*sprint)*clamp(1+pitch, 0, 1) + pitch*0.32 + kick*0.098 - landing*0.17 + 0.009*breath,
      -0.53 - aim*0.1 - shift*0.13 + this.turn*0.12,
      -0.025 + 0.04*sway - 0.132*lean - this.turn*0.085 - this.reach*0.097,
    ))
    const eye = viewModel(world) ? cameraJoint(world) : undefined
    if (!eye) {
      harness.draw(frame, pelvis)
      clip.draw(frame, joint(pelvis, [0.229, 0.071, 0.089], euler(-0.2 + 0.46*sway, 0.31, 0.11 + 0.2*this.air)))
      coat.draw(frame, chest)
      pack.draw(frame, chest)
      rotor.draw(frame, joint(chest, [0, 0.286, 0.322], euler(0, 0, -time*3 + kick)))
      const head = {
        p: point(chest, [0, 0.72 + 0.005*breath, -0.037]),
        q: euler(pitch*0.79 - 0.043 + kick*0.033, -yaw - 0.038 + this.turn*0.06, -lean*0.06 + sway*0.044),
      }
      helmet.draw(frame, head)
      breathingHose(frame, chest, head)
      for (const limb of limbs) drawLeg(frame, limb, player, root, pelvis, velocity, this.air, this.heading)
    }
    const firstPart = frame.parts.length
    const firstSprite = frame.sprites.length
    const hand = resonator(world)
    const grip = joint(hand, support)
    const left = this.anchor ? reachFromGrip(grip, climbingHand(world, chest, this.anchor), this.reach) : grip
    drawArm(frame, limbs[0], player, chest, left, eye, this.reach)
    drawArm(frame, limbs[1], player, chest, hand, eye)
    drawResonator(frame, hand, world, this.changing)
    if (eye) {
      // Reserve the space inside the collision capsule for first-person
      // geometry. A uniform scale about the eye preserves screen position
      // even at a wall. The pulse and line still use world-space sockets.
      const scale = 0.23
      for (let i = firstPart; i < frame.parts.length; i++) {
        const part = frame.parts[i]
        part.p = mix3(eye.p, part.p, scale)
        part.size = mul(part.size, scale)
        part.repeat = (part.repeat ?? 1) / scale
      }
      for (let i = firstSprite; i < frame.sprites.length; i++) {
        const sprite = frame.sprites[i]
        sprite.p = mix3(eye.p, sprite.p, scale)
        sprite.size *= scale
      }
    }
  }
}
