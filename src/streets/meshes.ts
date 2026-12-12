import { add, cross, mul, norm, rng, sub, type V3 } from '../math'
import { Mesh } from '../render/geometry'

/** Leaf fans on short, overlapping shoots. Varying the azimuth of the whole
 * spray in the tree model lets the crowns share a single indexed mesh. */
function spray() {
  const mesh = new Mesh()
  const random = rng(38473)
  const lobes = 20
  for (let i = 0; i < lobes; i++) {
    const a = i * 2.4 + (random() - 0.5) * 0.42
    const y = 2 * (i + 0.5) / lobes - 1
    const r = Math.sqrt(1 - y * y)
    const axis: V3 = [r * Math.sin(a), y, r * Math.cos(a)]
    const tangent: V3 = [Math.cos(a), 0, -Math.sin(a)]
    const normal = cross(axis, tangent)
    const tip = mul(axis, 0.313 + 0.136 * random())
    const center = mul(axis, 0.217 + 0.054 * random())
    const outer = mesh.point(tip, axis)
    const inner = mesh.point(mul(axis, 0.017), mul(axis, -1))
    const ring: number[] = []
    for (let j = 0; j < 5; j++) {
      const angle = j * 2 * Math.PI / 5 + a
      const radial = add(mul(tangent, Math.cos(angle)), mul(normal, Math.sin(angle)))
      const offset = mul(radial, 0.131 + 0.086 * random())
      ring.push(mesh.point(add(center, offset), norm(add(axis, mul(radial, 1.22)))))
    }
    for (let j = 0; j < 5; j++) {
      const next = ring[(j + 1) % 5]
      mesh.indices.push(outer, ring[j], next, inner, next, ring[j])
    }
    // Narrow, two-sided blades break the silhouette and catch the light.
    for (const side of [-1, 1]) {
      const stem = add(center, mul(tangent, side * 0.084))
      const reach = add(mul(axis, 0.139 + random() * 0.107), mul(tangent, side * (0.075 + random() * 0.09)))
      const mid = add(stem, mul(reach, 0.49))
      const half = mul(normal, 0.039 + random() * 0.035)
      const point = add(stem, reach)
      point[1] -= 0.074 * random()
      mesh.face(stem, add(mid, half), point, sub(mid, half))
      mesh.face(stem, sub(mid, half), point, add(mid, half))
    }
  }
  return mesh
}

/** A rounded sill, wheel openings and a rolled belt line. The first and
 * last cross sections are narrower to wrap the ends around the bumpers. */
function coachwork() {
  const mesh = new Mesh()
  const rings: number[][] = []
  function section(z: number, bottom: number, taper = 1) {
    const shoulder = 0.32 - (1 - taper) * 0.5
    const profile: V3[] = [
      [0.427, bottom, 0], [0.489, bottom + 0.049, 0.47], [0.5, shoulder, 0.505],
      [0.488, 0.414, 0.625], [0.441, 0.486, 0.835], [0.355, 0.5, 1],
    ]
    const ring: number[] = []
    for (const s of [1, -1]) {
      const side = s > 0 ? profile : profile.slice().reverse()
      for (const [x, y, blend] of side) {
        const angle = Math.PI * blend
        ring.push(mesh.point([s * taper * x, y, z],
          [s * Math.sin(angle), -Math.cos(angle), Math.sign(z) * (1 - taper) * 8]))
      }
    }
    const previous = rings.at(-1)
    if (previous) {
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length
        mesh.quad(previous[i], previous[j], ring[j], ring[i])
      }
    }
    rings.push(ring)
  }
  section(-0.5, -0.421, 0.8)
  section(-0.488, -0.45, 0.947)
  section(-0.46, -0.48)
  for (const axle of [-0.325, 0.325]) {
    section(axle - 0.092, -0.5)
    for (let i = 0; i <= 8; i++) {
      const angle = i * Math.PI / 8
      section(axle - 0.09 * Math.cos(angle), -0.33 + 0.583 * Math.sin(angle))
    }
    section(axle + 0.092, -0.5)
  }
  section(0.46, -0.48)
  section(0.488, -0.45, 0.947)
  section(0.5, -0.421, 0.8)
  for (const s of [-1, 1]) {
    const center = mesh.point([0, 0, 0.5 * s], [0, 0, s])
    const ring = s < 0 ? rings[0].reverse() : rings[rings.length - 1]
    for (let i = 0; i < ring.length; i++) mesh.indices.push(center, ring[i], ring[(i + 1) % ring.length])
  }
  return mesh
}

export function streetMeshes() {
  return { spray: spray(), coachwork: coachwork() }
}
