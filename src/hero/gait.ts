import { add, clamp, euler, lerp, rotate } from '../math'
import type { Player, V3 } from '../types'

export const walkSpeed = 4.1
export const sprintSpeed = 8.5

export function stepLength(speed: number) {
  return lerp(1.67, 2.14, clamp((speed - walkSpeed) / (sprintSpeed - walkSpeed), 0, 1))
}

export function travelHeading(velocity: V3) {
  const speed = Math.hypot(velocity[0], velocity[2])
  const back = velocity[2] > 0.2 * speed
  return clamp(speed / walkSpeed, 0, 1) * Math.atan2(back ? -velocity[0] : velocity[0], Math.abs(velocity[2]))
}

// The boot rolls first about the heel, then about the toe. Hold the active
// point on the sole fixed relative to the ground during each rotation.
function pivot(roll: number): V3 {
  return [0, -0.1, roll > 0 ? 0.076 : -0.195]
}

export function footPose(side: number, player: Player, velocity: V3, heading: number, air: number) {
  const speed = Math.hypot(velocity[0], velocity[2])
  const run = clamp(speed / 2.5, 0, 1)
  const sprint = clamp((speed - walkSpeed) / (sprintSpeed - walkSpeed), 0, 1)
  const right = speed > 0 ? velocity[0] / speed : 0
  const forward = speed > 0 ? -velocity[2] / speed : 0
  // At phase zero the heel strikes. During contact the foot travels backward
  // by exactly the distance covered by the player. Ease into the recovery
  // with the same velocity at both ends of the swing.
  const phase = (player.gait / (2*Math.PI) + (side < 0 ? 0.5 : 0)) % 1
  const stride = 2 * stepLength(speed)
  const reach = 0.34 - 0.03*Math.abs(right)
  const contact = 2*reach / stride
  const stance = Math.min(1, phase / contact)
  const swing = clamp((phase - contact) / (1 - contact), 0, 1)
  const ease = swing * (1 - swing)
  const advance = swing > 0
    ? reach * (2*swing - 1) - stride * ease * (1 - 2*swing) * (1 - 2.8*ease)
    : reach - stride * phase
  const recovery = Math.sin(Math.PI * swing)
  const lift = recovery * (0.13 + 0.11*sprint) * (1.5 - swing)
  const x = Math.cos(heading), z = Math.sin(heading)
  const roll = (forward*x + right*z) * (swing > 0
    ? -0.48 + 0.63*swing - recovery*0.63
    : 0.15*(1 - stance)**3 - 0.48*stance**4)
  // The foot in recovery leads a jump. Draw both knees up at the apex,
  // then extend the legs before touchdown. A taut line trails both boots.
  const lead = Math.cos(player.gait - 0.7)*side < 0
  const rise = clamp(velocity[1]/9, 0, 1)
  const drop = player.grounded ? 1 : clamp((0.6 - velocity[1])/8, 0, 1)
  const tuck = (1 - drop) * (1 - 0.6*rise)
  const trail = player.grapple ? clamp(speed/17, 0, 1) : 0
  const airLift = (lead ? 0.33 : 0.19)*tuck + 0.1*trail
  const airZ = lead ? -0.17 - 0.075*rise + 0.34*trail : 0.17 + 0.17*tuck + 0.1*trail
  const airRoll = lead ? -0.38*(1-drop) + 0.09*drop : -0.17 - 0.86*tuck
  const toe = lerp(roll*run, airRoll, air)
  const yaw = -side*0.13 - heading
  const contactPoint = pivot(toe)
  const offset = rotate(euler(toe, 0, 0), contactPoint)
  const rock = (contactPoint[2] - offset[2]) * (1 - recovery) * (1 - air)
  const ankle: V3 = [
    lerp(side*0.178, side*0.108*x + right*advance, run*(1-air)) + Math.sin(yaw)*rock,
    -offset[1] + lerp(lift*run, airLift, air),
    lerp(lerp(side*0.112, side*0.108*z - advance*forward, run), airZ, air) + Math.cos(yaw)*rock,
  ]
  // When the operator changes direction on landing, the hips still follow
  // their previous heading. Keep each boot on its own side until they turn.
  const clearance = side*(x*ankle[0] + z*ankle[2])
  const separate = side*Math.max(0, 0.1 - clearance)
  ankle[0] += x*separate
  ankle[2] += z*separate
  return { ankle, toe, yaw }
}

/** World position of the sole at the current footfall, for sound and water. */
export function stepContact(player: Player): V3 {
  const side = Math.floor(player.gait / Math.PI) % 2 === 0 ? 1 : -1
  const velocity = rotate(euler(0, player.yaw, 0), player.v)
  const { ankle, toe, yaw } = footPose(side, player, velocity, travelHeading(velocity), 0)
  const contact = add(ankle, rotate(euler(toe, yaw, 0), pivot(toe)))
  return add(player.p, rotate(euler(0, -player.yaw, 0), contact))
}
