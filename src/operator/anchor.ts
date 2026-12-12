import { add, inverse, rotate, sub } from '../math'
import type { Body, Hit, V3 } from '../types'

/** Keep the same attachment point on a train car or a rotating section. */
export class Anchor {
  readonly body: Body
  readonly p: V3
  private readonly local: V3

  constructor(hit: Hit) {
    this.body = hit.body
    this.p = [...hit.p]
    this.local = rotate(inverse(hit.body.q), sub(hit.p, hit.body.p))
  }

  follow() {
    if (this.body.dead || (!this.body.dynamic && !this.body.kinematic)) return
    const point = add(this.body.p, rotate(this.body.q, this.local))
    for (let i = 0; i < 3; i++) this.p[i] = point[i]
  }
}
