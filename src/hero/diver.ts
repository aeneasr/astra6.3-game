import { Model, alloy, beacon, brass, ceramic, grip, jacket, navy, orange, reflector, rubber, slate, steel, trim, webbing } from './rig'

const axial: [number, number, number] = [Math.PI / 2, 0, 0]
const lateral: [number, number, number] = [0, 0, Math.PI / 2]
const sides = [-1, 1]

export const helmet = new Model()
// Compression seal, smoked faceplate and wrapped rear position light.
helmet.add('sphere', rubber, [0, -20, 0], [300, 292, 336])
helmet.add('shell', grip, [0, -14, -71], [289, 178, 236])
helmet.add('shell', [0x114759, 'glass'], [0, -13, -95], [278, 148, 204])
helmet.add('shell', ceramic, [0, -78, 89], [257, 117, 153], [0.26, 0, 0])
helmet.add('cylinder', rubber, [0, -24, 4], [309, 55, 345])
helmet.add('cylinder', alloy, [0, -18, 5], [311, 26, 347])
helmet.add('cylinder', beacon, [0, -18, 5], [313, 15, 349])
helmet.add('cylinder', ceramic, [0, 21, 4], [315, 33, 350])
helmet.add('cylinder', rubber, [0, 40, -8], [333, 16, 377])
helmet.add('cylinder', ceramic, [0, 51, -8], [338, 16, 382])
helmet.add('sphere', ceramic, [0, 43, 0], [322, 267, 358])
helmet.add('sphere', orange, [0, 58, 0], [110, 254, 362])
helmet.add('sphere', ceramic, [0, 58, 0], [34, 258, 365])
helmet.add('shell', rubber, [0, -96, -112], [179, 75, 141], [-0.31, 0, 0])
helmet.add('octagon', alloy, [0, -97, -174], [101, 28, 57], axial)
helmet.add('octagon', grip, [0, -97, -190], [85, 6, 42], axial)
helmet.add('shell', orange, [0, -78, 163], [58, 60, 10], [0.18, 0, 0])
helmet.add('box', reflector, [0, -78, 169], [36, 12, 4], [0.18, 0, 0])
helmet.add('box', reflector, [0, -78, 169], [12, 36, 4], [0.18, 0, 0])
for (const s of sides) {
  helmet.add('capsule', grip, [140*s, -26, 10], [47, 161, 98], [0.15, 0, -0.1*s])
  helmet.add('cylinder', rubber, [154*s, -19, 3], [111, 32, 111], lateral)
  helmet.add('cylinder', steel, [172*s, -19, 3], [96, 7, 96], lateral)
  helmet.add('cylinder', grip, [176*s, -19, 3], [87, 7, 87], lateral)
  helmet.add('octagon', orange, [180*s, -19, 3], [49, 7, 49], lateral)
  helmet.add('cylinder', alloy, [184*s, -19, 3], [29, 7, 29], lateral)
  helmet.add('shell', ceramic, [129*s, -74, -51], [34, 128, 40], [0.71, 0, -0.4*s])
  helmet.add('shell', grip, [94*s, 75, 137], [30, 43, 20], [0, s*0.63, -s*0.2])
  helmet.add('shell', reflector, [94*s, 76, 144], [14, 33, 14], [0, s*0.63, -s*0.2])
  helmet.add('shell', grip, [69*s, -78, 162], [52, 33, 14], [0.2, s*0.13, 0])
  for (const i of [-1, 1]) {
    helmet.add('box', steel, [69*s, -78+i*5, 169+i], [53, 4, 4], [0.2, s*0.13, 0])
  }
  helmet.add('cylinder', alloy, [108*s, -77, 149], [14, 12, 14], [Math.PI/2, s*0.56, 0])
}
helmet.add('shell', grip, [-152, 74, -44], [44, 44, 107], [0.09, 0, 0.1])
helmet.add('cylinder', steel, [-152, 78, -98], [38, 12, 38], axial)
helmet.add('cylinder', beacon, [-152, 78, -105], [27, 4, 27], axial)

export const coat = new Model()
// The lower jacket overlaps the harness. A flotation yoke closes at the neck.
coat.add('shell', trim, [0, 149, 0], [364, 215, 260])
coat.add('shell', jacket, [0, 291, 0], [400, 431, 287])
coat.add('sphere', jacket, [0, 403, 1], [525, 240, 318])
coat.add('sphere', trim, [0, 475, 0], [424, 148, 318])
coat.add('cylinder', navy, [0, 505, 0], [331, 72, 299])
coat.add('cylinder', jacket, [0, 514, 0], [350, 50, 316])
coat.add('cylinder', reflector, [0, 535, 0], [353, 10, 320])
coat.add('cylinder', rubber, [0, 602, 0], [218, 155, 229])
coat.add('cylinder', alloy, [0, 558, 0], [250, 26, 258])
coat.add('box', trim, [0, 300, -146], [47, 360, 28])
coat.add('box', webbing, [0, 300, -160], [15, 360, 8])
for (const s of sides) {
  coat.add('shell', trim, [166*s, 241, 2], [84, 236, 190], [0, 0, -0.08*s])
  coat.add('shell', jacket, [171*s, 237, 0], [83, 238, 164], [0, 0, -0.08*s])
  coat.add('shell', webbing, [181*s, 251, 2], [72, 50, 249], [0.24, 0, -0.08*s])
  coat.add('box', steel, [218*s, 259, 38], [12, 56, 51], [0.24, 0, -0.08*s])
  coat.add('box', grip, [224*s, 259, 38], [8, 41, 28], [0.24, 0, -0.08*s])
  coat.add('shell', webbing, [133*s, 456, 0], [68, 118, 301], [0, 0, -0.26*s])
  coat.add('shell', webbing, [123*s, 296, -120], [62, 382, 66], [0, 0.22*s, -0.13*s])
  coat.add('shell', webbing, [119*s, 319, 122], [69, 365, 73], [0, 0, -0.15*s])
  coat.add('shell', slate, [148*s, 472, 81], [54, 60, 137], [-0.4, 0, -0.26*s])
  coat.add('box', steel, [128*s, 338, -155], [67, 55, 16], [0, 0, -0.13*s])
  coat.add('box', rubber, [128*s, 338, -164], [49, 29, 12], [0, 0, -0.13*s])
  coat.add('shell', reflector, [107*s, 187, -152], [38, 86, 8], [0, 0, -0.13*s])
  coat.add('shell', jacket, [179*s, 391, 92], [106, 157, 125], [-0.14, 0, 0.29*s])
  coat.add('shell', trim, [193*s, 371, 144], [42, 138, 19], [-0.19, 0.21*s, 0.28*s])
  coat.add('shell', reflector, [193*s, 371, 153], [20, 109, 12], [-0.19, 0.21*s, 0.28*s])
}
coat.add('box', webbing, [0, 280, -161], [255, 40, 20])
coat.add('shell', alloy, [0, 280, -174], [78, 52, 23])
coat.add('shell', brass, [0, 280, -186], [48, 30, 10])

export const pack = new Model()
// Compact turbine pack with a sprung skid and separate pressure bottle.
pack.add('shell', rubber, [0, 309, 155], [335, 399, 125])
pack.add('shell', slate, [0, 298, 187], [320, 379, 110])
pack.add('shell', grip, [0, 308, 214], [287, 351, 130])
pack.add('shell', alloy, [0, 411, 225], [280, 153, 100])
pack.add('shell', ceramic, [0, 428, 233], [264, 104, 99])
pack.add('box', rubber, [0, 433, 282], [165, 36, 7], [0.05, 0, 0], 'RESCUE')
pack.add('shell', rubber, [0, 477, 195], [160, 70, 38])
pack.add('shell', alloy, [0, 505, 195], [159, 21, 31])
pack.add('shell', grip, [0, 494, 195], [105, 18, 41])
for (const s of sides) {
  pack.add('capsule', rubber, [139*s, 284, 238], [33, 300, 34])
  pack.add('capsule', steel, [139*s, 286, 238], [36, 190, 36])
  pack.add('shell', orange, [120*s, 384, 261], [64, 90, 51], [0, 0, -s*0.32])
  pack.add('shell', orange, [119*s, 198, 250], [64, 117, 59], [0, 0, s*0.32])
  pack.add('cylinder', steel, [106*s, 384, 289], [17, 11, 17], axial)
  pack.add('cylinder', steel, [106*s, 198, 281], [17, 11, 17], axial)
}
pack.add('cylinder', rubber, [0, 286, 269], [240, 53, 240], axial)
pack.add('cylinder', steel, [0, 286, 296], [225, 15, 225], axial)
pack.add('cylinder', alloy, [0, 286, 305], [211, 7, 211], axial)
pack.add('cylinder', rubber, [0, 286, 309], [193, 5, 193], axial)
pack.add('cylinder', beacon, [0, 286, 312], [180, 5, 180], axial)
pack.add('cylinder', rubber, [0, 286, 315], [166, 5, 166], axial)
pack.add('shell', rubber, [0, 145, 223], [205, 91, 124])
pack.add('shell', ceramic, [0, 154, 246], [190, 64, 83])
pack.add('box', grip, [0, 154, 289], [138, 30, 6])
for (let i = -2; i <= 2; i++) {
  pack.add('box', i === -2 ? orange : beacon, [i*26, 154, 293], [15, 18, 3], [0, 0, -0.22])
}
// Bottle bands, regulator and radio aerial.
pack.add('capsule', orange, [-164, 282, 181], [77, 322, 77])
pack.add('cylinder', ceramic, [-164, 289, 181], [79, 159, 79])
for (const y of [204, 369]) {
  pack.add('cylinder', rubber, [-164, y, 181], [86, 30, 86])
  pack.add('cylinder', steel, [-164, y, 181], [88, 14, 88])
}
pack.add('octagon', brass, [-164, 445, 181], [37, 34, 37])
pack.add('cylinder', grip, [-164, 466, 181], [52, 12, 52])
pack.add('shell', rubber, [162, 312, 192], [60, 182, 91], [0, 0, -0.06])
pack.add('cylinder', alloy, [173, 408, 193], [48, 52, 48])
pack.add('cylinder', brass, [173, 418, 193], [51, 15, 51])
pack.add('shell', alloy, [187, 315, 185], [26, 138, 69], [0, 0, -0.06])
pack.add('box', grip, [199, 313, 184], [14, 92, 48], [0, 0, -0.06])
for (let i = -2; i <= 2; i++) {
  pack.add('box', steel, [206+i, 313+i*14, 184], [5, 5, 41], [0.2, 0, -0.06])
}

export const rotor = new Model()
for (let i = 0; i < 10; i++) {
  const phase = i * Math.PI / 5
  rotor.add('box', alloy, [Math.cos(phase)*51, Math.sin(phase)*51, 0], [60, 20, 7], [0, 0, phase + 0.42])
}
rotor.add('cylinder', rubber, [0, 0, 3], [75, 19, 75], axial)
rotor.add('octagon', brass, [0, 0, 14], [60, 10, 60], axial)
rotor.add('cylinder', steel, [0, 0, 21], [35, 7, 35], axial)
rotor.add('octagon', grip, [0, 0, 25], [19, 4, 19], axial)

export const harness = new Model()
harness.add('shell', navy, [0, 3, 0], [368, 228, 292])
harness.add('shell', trim, [0, 66, 0], [404, 97, 310], [-0.06, 0, 0])
harness.add('shell', webbing, [0, 91, 0], [423, 93, 320])
harness.add('shell', slate, [0, 91, 0], [430, 50, 322])
harness.add('shell', rubber, [0, 86, -157], [121, 86, 37])
harness.add('shell', steel, [0, 85, -176], [88, 63, 11])
harness.add('shell', alloy, [0, 85, -183], [63, 36, 7])
for (const s of sides) {
  harness.add('shell', webbing, [105*s, 65, 155], [116, 131, 81], [0, 0.18*s, 0])
  harness.add('shell', slate, [105*s, 93, 173], [117, 64, 63], [0, 0.18*s, 0])
  harness.add('box', rubber, [105*s, 75, 206], [33, 85, 10], [0, 0.18*s, 0])
  harness.add('box', steel, [105*s, 68, 213], [38, 24, 9], [0, 0.18*s, 0])
  harness.add('shell', rubber, [197*s, 56, 23], [69, 155, 124], [0, 0.1*s, 0.08*s])
  harness.add('box', reflector, [199*s, 71, 88], [35, 43, 9], [0, 0.1*s, 0.08*s])
  harness.add('box', webbing, [229*s, 51, 21], [11, 114, 37], [0, 0.1*s, 0.08*s])
  harness.add('box', steel, [235*s, 60, 21], [9, 28, 43], [0, 0.1*s, 0.08*s])
}

export const clip = new Model()
clip.add('capsule', brass, [0, -42, -24], [14, 95, 14], [-0.14, 0, 0])
clip.add('capsule', brass, [0, -42, 24], [14, 95, 14], [0.14, 0, 0])
clip.add('capsule', brass, [0, 0, 0], [14, 73, 14], axial)
clip.add('capsule', brass, [0, -83, 0], [14, 52, 14], axial)
clip.add('cylinder', steel, [0, -41, 24], [23, 49, 23], [0.14, 0, 0])
