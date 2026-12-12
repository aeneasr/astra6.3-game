import { cross, norm, sub, type V3 } from '../math'
import { Mesh } from '../render/geometry'

export const hullSize: V3 = [2.4, 2.4, 6.4]

// Stations from the chin to the tail boom. Each row gives the longitudinal
// position, half beam, keel, window sill and crown in metres.
const sections = [
  [-3.20, .04, -.46, -.41, -.36],
  [-3.16, .32, -.57, -.37, -.22],
  [-3.05, .57, -.69, -.34,  .02],
  [-2.84, .78, -.78, -.33,  .35],
  [-2.54, .93, -.85, -.31,  .66],
  [-2.20, 1.04, -.92, -.28, .87],
  [-1.77, 1.12, -.98, -.23, 1.01],
  [-1.30, 1.17, -1.02, -.18, 1.08],
  [-.86, 1.20, -1.04, -.14, 1.10],
  [ .50, 1.20, -1.04, -.12, 1.10],
  [ 1.14, 1.17, -.98, -.10, 1.08],
  [ 1.62, 1.06, -.84, -.04, 1.03],
  [ 2.08, .89, -.61, .06, .94],
  [ 2.52, .68, -.32, .19, .85],
  [ 2.91, .54, -.14, .29, .80],
  [ 3.20, .43, -.04, .38, .76],
]

// The shared sill and spine let the canopy frame follow the curved glazing.
const profile = [
  [0, -1], [.43, -.98], [.78, -.87], [.94, -.61], [1, 0],
  [1, .32], [.97, .61], [.89, .81], [.73, .94], [.42, .99], [0, 1],
]
const count = 2 * (profile.length - 1)
const rings = sections.map(([z, width, keel, sill, crown]) =>
  Array.from({ length: count }, (_, i): V3 => {
    const [x, h] = profile[Math.min(i, count - i)]
    return [width * x * (i > count / 2 ? -1 : 1), sill + h * (h > 0 ? crown - sill : sill - keel), z]
  }))

const front = 1, rear = 8, right = 4, left = count - right
export const windshield = rings.slice(front, rear + 1).map(ring => ring.slice(right, left + 1))

export function aircraftMeshes() {
  const fuselage = new Mesh(), canopy = new Mesh()
  const skin: number[] = [], glass: number[] = []
  // Estimate the tangent plane across both materials. Undo the per-instance
  // scale here so the shader restores these normals at the authored size.
  const [w, h, l] = hullSize
  for (const [j, ring] of rings.entries()) {
    const before = rings[j - 1] ?? ring, after = rings[j + 1] ?? ring
    for (const [i, [x, y, z]] of ring.entries()) {
      const along = sub(after[i], before[i])
      const around = sub(ring[(i + 1) % count], ring[(i + count - 1) % count])
      const [a, b, c] = cross(around, along)
      const normal = norm([a*w, b*h, c*l])
      const point: V3 = [x/w, y/h, z/l]
      // Only seam vertices belong to both meshes.
      const index = j*count + i
      if (j >= front && j <= rear && i >= right && i <= left) glass[index] = canopy.point(point, normal)
      if (j <= front || j >= rear || i <= right || i >= left) skin[index] = fuselage.point(point, normal)
    }
    if (!j) continue
    for (let i = 0; i < count; i++) {
      const a = (j - 1)*count + i, b = (j - 1)*count + (i + 1) % count
      const window = j > front && j <= rear && i >= right && i < left
      const mesh = window ? canopy : fuselage
      const ringIndices = window ? glass : skin
      mesh.quad(ringIndices[a], ringIndices[b], ringIndices[b + count], ringIndices[a + count])
    }
  }
  const last = (rings.length - 1) * count
  for (let i = 1; i < count - 1; i++) {
    fuselage.indices.push(0, i + 1, i, skin[last], skin[last + i], skin[last + i + 1])
  }
  return { fuselage, canopy }
}
