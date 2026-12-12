import { rng } from '../math'
import { bladeRate, blades } from '../aircrew/rotor'
import { Sample } from './synthesis'

/** Inharmonic modes of the pieces most likely to strike the street. */
const modes = {
  stone: [205, 403, 682, 1061],
  metal: [272, 487, 731, 1422, 2795],
  wood: [178, 384, 614, 822],
  glass: [1341, 2374, 3213, 5140, 6385],
}

function strike(s: Sample, material: keyof typeof modes) {
  const scale = .79 + .45 * s.random()
  const decay = { stone: .026, metal: .16, glass: .098, wood: .046 }[material]
  s.noise(0, 2950, .6, .28, .005)
  if (material !== 'glass') {
    s.noise(0, 203, .95, .17, .044)
    s.ring(0, 255, .46, .032, 103, .014)
  }
  modes[material].forEach((hz, i) => {
    s.ring(0, hz * scale, .5 / (1 + i), decay / (1 + i * .29))
  })
  if (material === 'wood') s.noise(.014, 977, 1.4, .18, .018)
  if (material === 'stone') s.scatter(.004, .12, 4)
}

function blast(s: Sample) {
  // Pressure front, a ragged crack, then the lower turbulent tail.
  const tail = .66 + s.random() * .58
  s.ring(0, 175 + s.random() * 65, .84, .118, 59, .023)
  s.ring(.007, 224 + s.random() * 68, .43, .074, 94, .031)
  s.noise(0, 1760, .49, .46, .027, .0003)
  s.noise(.004, 365, .69, .52, .117 * tail)
  s.noise(.009, 130, 1.05, .33, .19 * tail, .012)
  s.noise(.024, 75, 1.55, .16, .26 * tail, .038)
  s.noise(.035, 929, .72, .167, .27 * tail, .063)
  s.noise(.054, 3600, .9, .084, .146, .048)
  for (let i = 0; i < 13; i++) {
    const t = .019 + .58 * s.random() ** 2
    s.noise(t, 480 + s.random() * 2370, .8, .26 * Math.exp(-t * 5), .016)
  }
}

function collapse(s: Sample) {
  s.noise(0, 77, 1.5, .21, .46, .18)
  s.noise(.013, 246, .92, .17, .51, .225)
  s.noise(.036, 1128, .68, .15, .55, .32)
  s.noise(.126, 3320, .85, .087, .39, .186)
  for (let i = 0; i < 27; i++) {
    const t = 1.62 * s.random() ** 1.8
    s.noise(t, 120 + 380 * s.random(), .8, .36 * (1 - t / 2), .058)
    s.noise(t, 2115, .82, .17 * (1 - t / 2), .012)
  }
  s.scatter(.074, 1.52, 48)
}

function landing(s: Sample) {
  // A massive slab hits on one edge and strikes flat a moment later.
  s.noise(0, 415, .68, .31, .071)
  s.ring(.004, 123, .58, .12, 72)
  s.noise(.092, 1660, .72, .4, .051)
  s.noise(.102, 158, 1, .53, .161)
  s.ring(.107, 133, .84, .14, 51, .028)
  s.noise(.134, 83, 1.4, .24, .268, .045)
  s.noise(.176, 860, .71, .18, .301, .035)
  s.scatter(.144, .94, 31)
}

function boot(s: Sample) {
  s.noise(0, 570, 1, .23, .017)
  s.noise(.008, 122, 1, .25, .038)
  s.ring(.004, 153, .46, .029, 75)
  const toe = .042 + s.random() * .03
  s.noise(toe, 211, .9, .18, .027)
  s.noise(toe, 1982, .7, .07, .031)
  s.noise(.053, 5520, .86, .034, .071, .026)
  for (let i = 0; i < 10; i++) {
    s.noise(.005 + .094 * s.random(), 3300 + 4200 * s.random(), 1, .063, .004)
  }
}

function splash(s: Sample) {
  s.noise(0, 317, 1, .28, .085, .011)
  s.noise(.004, 1900, .81, .21, .134, .059)
  s.noise(.017, 5100, .92, .09, .178, .062)
  for (let i = 0; i < 68; i++) {
    const hz = 476 + 3290 * s.random() ** 2
    const t = s.random() ** 1.5 * .5
    s.ring(t, hz, .14 * (1 - t), .009, hz * 1.28)
  }
}

function pulse(s: Sample) {
  s.noise(0, 2788, .67, .3, .017)
  s.noise(.005, 465, .63, .28, .061)
  s.ring(0, 832, .52, .073, 109, .022)
  s.ring(.002, 316, .74, .084, 68, .019)
  s.ring(.013, 1912, .16, .052, 514, .05)
  s.noise(.033, 2330, .59, .081, .119, .051)
  s.noise(.118, 1485, 1, .11, .008)
  s.ring(.118, 1277, .098, .047)
}

function horn(s: Sample) {
  // Several coupled reeds with slightly different starts. The attack and
  // release move in pitch as the air pressure rises and falls.
  for (const [i, hz] of [203, 258, 306, 348].entries()) {
    const at = .016 * i
    for (let n = 1; n <= 6; n++) {
      const level = .65 / (n + .35)
      s.ring(at, hz * n * .94, level, .49, hz * n, .031, .102)
      s.ring(at + .28, hz * n, level * .41, .105, hz * n * .923, .74, .288)
    }
    s.noise(at, hz * 3, 7, .079, .3, .09)
  }
  s.noise(0, 1550, 1, .082, .13, .047)
}

function chime(s: Sample, pitches: number[], decay = .188) {
  pitches.forEach((hz, i) => {
    const t = i * .101
    s.ring(t, hz, .52, decay, hz, .04, .009)
    s.ring(t + .004, hz * 2.003, .13, decay * .49)
    s.ring(t, hz * 3.018, .046, decay * .24)
    s.noise(t, 1810, .75, .052, .012)
  })
}

export function makeBank() {
  const random = rng(94281)
  function make(seconds: number, draw: (s: Sample) => void, loop = false) {
    const s = new Sample(seconds, random)
    draw(s)
    return s.finish(loop)
  }
  function variants(seconds: number, draw: (s: Sample) => void, n = 4) {
    return Array.from({ length: n }, () => make(seconds, draw))
  }
  return {
    stone: variants(.35, s => strike(s, 'stone')),
    wood: variants(.31, s => strike(s, 'wood')),
    metal: variants(.82, s => strike(s, 'metal')),
    glass: variants(.51, s => strike(s, 'glass')),
    chip: variants(.48, s => {
      const pitch = 1640 + random() * 1540
      s.noise(0, 3820, .8, .116, .044)
      s.ring(0, pitch, .21, .057, pitch * .79, .061)
      s.ring(.003, pitch * 1.37, .13, .065, pitch, .077)
      s.scatter(.127, .12, 3)
    }),
    shards: variants(1.11, s => {
      s.noise(0, 3120, .68, .22, .029)
      s.scatter(.004, .81, 46, true)
    }, 3),
    grit: variants(.91, s => {
      s.noise(0, 351, .92, .21, .084)
      s.noise(.007, 1520, .68, .14, .059)
      s.scatter(.016, .72, 30)
    }),
    blast: variants(1.42, blast),
    collapse: variants(2.42, collapse, 3),
    landing: make(1.36, landing),
    derail: make(2.07, s => {
      s.noise(0, 190, .7, .3, .43, .091)
      s.noise(.11, 1204, .92, .24, .33, .18)
      for (const f of [469, 723, 953, 1486, 2520]) {
        s.ring(0, f * .8, .1, .21, f, .23, .287)
        s.ring(.41, f, .13, .17, f * .79, .29, .174)
      }
      s.scatter(.054, 1.51, 26)
    }),
    boot: variants(.31, boot, 5),
    splash: variants(.79, splash),
    pulse: variants(.51, pulse, 3),
    horn: make(1.57, horn),
    honk: make(.45, s => {
      for (const f of [389, 496]) {
        for (let i = 1; i < 7; i++) {
          s.ring(0, f * i * .97, .44 / i, .059, f * i, .01, .034)
          s.ring(.029, f * i, .47 / i, .038, f * i * .962, .45, .123)
        }
      }
    }),
    scrape: make(.49, s => {
      s.noise(0, 727, 1.4, .18, .066, .068)
      s.noise(0, 2744, 1.9, .16, .084, .052)
      for (let i = 0; i < 7; i++) {
        const t = .019 * i
        s.noise(t, 1370, .7, .14, .007)
        s.ring(t, 487 + 6 * i, .121, .034)
      }
      s.ring(.111, 1309, .142, .052, 833, .074)
    }),
    latch: make(.31, s => {
      s.noise(0, 851, .7, .18, .013)
      s.noise(.062, 2140, .82, .17, .007)
      s.ring(.062, 680, .24, .03)
      s.ring(.063, 2630, .17, .047)
    }),
    pull: make(.45, s => {
      s.noise(0, 1570, .6, .18, .073)
      s.ring(0, 177, .4, .077, 811, .112)
      s.ring(.008, 362, .174, .056, 1656, .118)
    }),
    slow: make(.93, s => {
      s.ring(0, 329, .42, .25, 55, .12, .027)
      s.noise(0, 477, .62, .2, .131, .07)
    }),
    tag: make(.246, s => chime(s, [659], .055)),
    ready: make(.426, s => chime(s, [659, 988], .069)),
    pickup: make(1.23, s => chime(s, [392, 587, 784, 988])),
    complete: make(1.67, s => chime(s, [294, 392, 494, 587, 784, 988, 1175, 1568])),
    rebuild: make(1.03, s => {
      s.noise(0, 410, .86, .18, .116, .344)
      s.ring(0, 97, .35, .117, 392, .18, .34)
      chime(s, [196, 294, 392])
    }),
    air: make(6.91, s => {
      s.noise(0, 128, 1.18, .18, 60)
      s.noise(0, 421, 1, .14, 60)
      s.noise(0, 2022, .62, .07, 60)
      s.noise(.35, 562, 1.47, .092, 1.29, 1.16)
      s.noise(2.65, 212, 2.24, .16, 1.1, 1.62)
    }, true),
    surge: make(4.53, s => {
      s.noise(0, 93, 1.16, .213, 60)
      s.noise(0, 362, .86, .22, 60)
      s.noise(0, 1862, .58, .25, 60)
      s.noise(.33, 4160, 1, .12, .96, .81)
      s.noise(2.18, 3160, .8, .15, .69, .58)
    }, true),
    rails: make(3.293, s => {
      s.noise(0, 88, 1.1, .24, 60)
      s.noise(0, 255, 1.37, .18, 60)
      s.noise(0, 1132, .9, .12, 60)
      for (let i = 0; i < 4; i++) {
        for (const dt of [0, .112, .455, .567]) {
          const t = .26 + i * (11.6 / 15) + dt
          s.noise(t, 171, .94, .33, .06)
          s.noise(t, 1993, 1.43, .21, .027)
          s.ring(t, 518, .135, .117)
        }
      }
    }, true),
    drive: make(2.41, s => {
      s.noise(0, 112, 2.26, .21, 60)
      s.noise(0, 2547, .68, .126, 60)
      for (const f of [139, 277, 424, 831, 1111]) {
        s.ring(0, f, .098, 60)
        s.noise(0, f, 31, .058, 60)
      }
    }, true),
    cable: make(1.37, s => {
      s.noise(0, 541, 3.41, .117, 60)
      s.noise(0, 2490, .91, .073, 60)
      s.ring(0, 201, .16, 60)
      s.ring(0, 209, .147, 60)
      s.ring(0, 807, .063, 60)
    }, true),
  }
}

export type Bank = ReturnType<typeof makeBank>

/** Build the rotor only on dispatch. Fit whole revolutions into the loop,
 * with a short overlap for Sample.finish to crossfade the air noise. */
export function rotorSound() {
  const interval = 2 * Math.PI / bladeRate
  const duration = interval * blades * 10 + .2
  const random = rng(7688)
  const s = new Sample(duration, random)
  s.noise(0, 174, 1.24, .093, 60)
  s.noise(0, 762, .57, .074, 60)
  s.noise(0, 3260, .8, .036, 60)
  // Shaft harmonics and the higher pitched turbine behind the blade pulses.
  s.ring(0, 8 / interval, .078, 60)
  s.ring(0, 29 / interval, .039, 60)
  s.ring(0, 53 / interval, .023, 60)
  s.noise(0, 1920, 37, .021, 60)
  for (let i = 0; i * interval < duration; i++) {
    const t = i * interval
    const lift = (i % blades === 0 ? 1.21 : .88) + .16 * random()
    s.ring(t, 137, .44 * lift, .013, 66, .006, .002)
    s.noise(t, 128, 1.7, .192 * lift, .017, .004)
    s.noise(t + .005, 516, .85, .123 * lift, .012, .003)
    s.noise(t + .012, 2360, .74, .072 * lift, .009, .004)
  }
  return s.finish(true)
}
