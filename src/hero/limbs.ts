import { Model, alloy, beacon, brass, ceramic, grip, jacket, navy, orange, reflector, rubber, slate, steel, trim, webbing } from './rig'

export function leg(s: number) {
  const thigh = new Model()
  thigh.add('capsule', navy, [0, -184, 0], [186, 521, 212])
  thigh.add('sphere', [0x273b4b, 'fabric'], [12*s, -143, -9], [179, 381, 210])
  thigh.add('sphere', navy, [0, -330, -3], [165, 295, 182])
  thigh.add('cylinder', webbing, [0, -93, -3], [211, 53, 241], [0.11, 0, -0.22*s])
  thigh.add('cylinder', webbing, [0, -275, -1], [197, 40, 220], [-0.06, 0, 0.04*s])
  thigh.add('box', rubber, [12*s, -272, 108], [48, 47, 15], [-0.06, 0.1*s, 0.04*s])
  thigh.add('box', alloy, [12*s, -272, 116], [25, 30, 7], [-0.06, 0.1*s, 0.04*s])
  thigh.add('shell', webbing, [87*s, -196, 0], [74, 196, 156], [-0.04, 0, -0.07*s])
  thigh.add('shell', slate, [103*s, -220, -2], [62, 155, 141], [-0.04, 0, -0.07*s])
  thigh.add('shell', navy, [111*s, -140, -3], [62, 72, 152], [-0.04, 0, -0.07*s])
  thigh.add('box', brass, [142*s, -164, 0], [8, 29, 47])
  thigh.add('sphere', slate, [0, -344, 1], [180, 51, 196], [-0.16, 0, 0.09*s])
  thigh.add('cylinder', grip, [0, -396, 0], [171, 42, 177])

  const shin = new Model()
  shin.add('sphere', navy, [0, -139, 14], [155, 380, 189])
  shin.add('capsule', navy, [0, -252, 1], [139, 402, 151])
  shin.add('sphere', grip, [0, 0, -18], [169, 180, 193])
  shin.add('shell', alloy, [0, -15, -81], [147, 167, 107], [0.25, 0, 0])
  shin.add('shell', rubber, [0, -13, -91], [136, 153, 100], [0.25, 0, 0])
  shin.add('cylinder', grip, [0, -102, 12], [164, 38, 196], [0.04, 0, 0.1*s])
  shin.add('cylinder', slate, [0, -208, 12], [158, 22, 185], [0, 0, 0.12*s])
  shin.add('cylinder', trim, [0, -240, 8], [163, 59, 184], [0.06, 0, -0.02*s])
  shin.add('cylinder', reflector, [0, -237, 8], [166, 30, 187], [0.06, 0, -0.02*s])
  shin.add('cylinder', grip, [0, -340, 0], [154, 143, 166])
  shin.add('cylinder', rubber, [0, -286, 0], [161, 39, 170])
  shin.add('shell', rubber, [0, -343, -72], [116, 135, 32], [-0.08, 0, 0])
  shin.add('box', orange, [0, -309, 86], [34, 71, 16])
  shin.add('box', rubber, [0, -309, 94], [14, 43, 5])
  for (let i = 0; i < 3; i++) {
    shin.add('box', slate, [0, -315-i*25, -89], [106, 11, 7], [0, 0, i%2 ? 0.18 : -0.18])
  }
  shin.add('cylinder', alloy, [74*s, -383, 0], [50, 21, 50], [0, 0, Math.PI/2])

  const boot = new Model()
  boot.add('shell', grip, [0, 4, 5], [149, 144, 170])
  boot.add('shell', rubber, [0, -26, -50], [139, 112, 279])
  boot.add('shell', grip, [0, -8, -87], [128, 113, 159], [-0.49, 0, 0])
  boot.add('shell', rubber, [0, -28, -146], [145, 94, 135])
  boot.add('shell', alloy, [0, -61, -60], [152, 28, 311])
  boot.add('shell', rubber, [0, -77, -60], [156, 31, 317])
  boot.add('shell', brass, [0, -51, 91], [90, 29, 15])
  for (let i = 0; i < 6; i++) {
    boot.add('box', grip, [0, -93, 60 - i*48], [130, 14, 30], [0, s*(i%2 - 0.5)*0.28, 0])
  }
  return { thigh, shin, boot }
}

export function arm(s: number) {
  const sleeve = new Model()
  sleeve.add('capsule', jacket, [0, -125, 0], [151, 396, 159])
  sleeve.add('sphere', jacket, [0, -67, 0], [184, 307, 208])
  sleeve.add('sphere', jacket, [0, -185, 0], [162, 282, 181])
  sleeve.add('sphere', jacket, [0, -25, 8], [179, 217, 204], [-0.1, 0, 0.22*s])
  sleeve.add('cylinder', trim, [0, -142, 0], [182, 63, 201], [0.06, 0, -0.06*s])
  sleeve.add('cylinder', reflector, [0, -140, 0], [185, 36, 204], [0.06, 0, -0.06*s])
  sleeve.add('cylinder', reflector, [0, -168, 0], [185, 7, 204], [0.06, 0, -0.06*s])
  sleeve.add('sphere', jacket, [0, -209, 0], [169, 104, 183], [-0.18, 0, 0.26*s])
  sleeve.add('sphere', trim, [0, -241, 0], [163, 37, 171], [0.17, 0, 0.08*s])
  sleeve.add('sphere', jacket, [0, -258, 0], [151, 60, 151], [0.06, 0, 0.16*s])
  sleeve.add('shell', navy, [88*s, -55, 11], [23, 106, 92], [0.05, 0, 0.05*s])
  sleeve.add('box', reflector, [101*s, -52, 11], [6, 53, 18], [0.05, 0, 0.05*s])
  sleeve.add('box', reflector, [101*s, -52, 11], [6, 18, 53], [0.05, 0, 0.05*s])

  const cuff = new Model()
  cuff.add('sphere', navy, [0, 0, 0], [150, 154, 148])
  cuff.add('shell', grip, [0, -24, 49], [143, 161, 80], [-0.24, 0, 0])
  cuff.add('capsule', jacket, [0, -92, 0], [144, 233, 150])
  cuff.add('sphere', trim, [0, -110, 0], [155, 44, 161], [-0.14, 0, -0.2*s])
  cuff.add('sphere', jacket, [0, -127, 0], [151, 74, 159], [-0.1, 0, -0.11*s])
  cuff.add('cylinder', grip, [0, -190, 0], [146, 81, 153])
  cuff.add('cylinder', reflector, [0, -166, 0], [151, 21, 158])
  cuff.add('cylinder', rubber, [0, -238, 0], [118, 75, 120])
  cuff.add('cylinder', alloy, [0, -229, 0], [140, 22, 145])
  cuff.add('cylinder', orange, [0, -231, 0], [142, 10, 147])
  cuff.add('capsule', webbing, [0, -268, 0], [110, 142, 112])
  if (s < 0) {
    cuff.add('shell', alloy, [-62, -183, 15], [47, 105, 98])
    cuff.add('shell', ceramic, [-80, -183, 15], [23, 86, 86])
    cuff.add('shell', rubber, [-91, -183, 15], [12, 72, 72])
    cuff.add('box', beacon, [-98, -183, 15], [6, 12, 47])
  }

  // The thumb opposes the curled fingers. The single finger and the other
  // three digits have separate knuckle pivots at the front of the palm.
  const palm = new Model()
  palm.add('shell', webbing, [38*s, 0, 13], [54, 103, 90], [0.07, 0, 0.08*s])
  palm.add('shell', grip, [52*s, 0, 7], [39, 90, 80], [0.07, 0, 0.08*s])
  palm.add('shell', navy, [31*s, -9, 49], [78, 99, 71], [-0.13, 0, 0.16*s])
  palm.add('capsule', navy, [5*s, 37, 28], [36, 76, 35], [0, 0, 1.12*s])
  palm.add('capsule', grip, [-26*s, 44, 1], [31, 63, 31], [1.32, 0.33*s, 0])
  palm.add('shell', brass, [62*s, 0, 11], [23, 45, 28])

  const finger = new Model()
  finger.add('shell', navy, [-21*s, 0, -10], [58, 24, 28], [0, -0.34*s, 0])
  finger.add('shell', grip, [-53*s, 0, -6], [36, 24, 26], [0, 0.71*s, 0])
  finger.add('shell', rubber, [-64*s, 0, 14], [26, 22, 33], [0, -0.15*s, 0])
  finger.add('shell', grip, [10*s, 0, 6], [30, 25, 39], [0, 0.3*s, 0])
  return { sleeve, cuff, palm, finger }
}

export const winch = new Model()
winch.add('shell', grip, [0, 0, 54], [65, 66, 135])
winch.add('octagon', steel, [0, 0, 16], [68, 29, 68], [Math.PI/2, 0, 0])
winch.add('cylinder', beacon, [0, 0, 1], [56, 6, 56], [Math.PI/2, 0, 0])
winch.add('cylinder', rubber, [0, 0, -2], [41, 5, 41], [Math.PI/2, 0, 0])
