import {
  game,
  empty,
  merge,
  shapes,
  measure,
  tick,
  replay,
  scores,
} from './engine.js'
import { bag, MT, patterns, verifySeeds, type Seed } from './random.js'
import { defaults, baseline } from './config.js'
import { play, evaluate } from './bot.js'
import { update } from './pso.js'
export function fixtures() {
  const base = empty()
  base[19] = 511
  base[18] = 7
  return [
    [1, 9, 16],
    [0, 3, 18],
    [0, 6, 18],
  ].map(([r, x, y]) => {
    const b = base.slice(),
      l = merge(b, shapes.I[r], x, y),
      f = measure(b, l)
    return { f, value: evaluate(f, [-0.1, 0.6, -0.5, -0.7]) }
  })
}
export function checks(seeds: Seed[], config = defaults) {
  const check = (label: string, fn: () => boolean) => {
    try {
      return { label, pass: !!fn() }
    } catch {
      return { label, pass: false }
    }
  }
  return [
    check(
      'MT19937 · vektor referensi',
      () => new MT(5489).next() === 3499211612,
    ),
    check('163 urutan terpisah', () => {
      verifySeeds(seeds, config.limit)
      return true
    }),
    check('Tujuh bentuk tiap kantong', () =>
      Array.from(bag(3).matchAll(/.{7}/g)).every(
        (a) => new Set(a[0]).size === 7,
      ),
    ),
    check('Keseimbangan Williams', () =>
      [0, 1, 2, 3, 4].every((i) =>
        [...'ABCDE'].every(
          (a) => patterns.filter((p) => p[i] === a).length === 2,
        ),
      ),
    ),
    check('Fitur dan evaluasi P, Q, R', () =>
      fixtures().every(
        ({ f, value }, i) =>
          f.join() === ['6,1,0,4', '16,0,0,2', '17,0,1,2'][i] &&
          Math.abs(value - [-2.8, -3, -3.6][i]) < 1e-9,
      ),
    ),
    check(
      'Penghapusan dan skor 0–4',
      () =>
        scores.join() === '0,100,300,500,800' &&
        scores.every((_, n) => {
          const g = game('I'.repeat(150))
          g.board.fill(1022, 20 - n)
          g.pose = { x: 0, y: 0, r: 1 }
          tick(g, 'drop')
          return g.lines === n && g.score === scores[n]
        }),
    ),
    check('Pembaruan PSO Bab II', () => {
      const a = update(-0.7, -0.1, -0.8, -0.95, 0.5, 0.4, 3, {
        ...defaults,
        inertia: 0.5,
        cognitive: 1,
        social: 1,
      })
      return Math.abs(a.x + 0.9) < 1e-9 && Math.abs(a.v + 0.2) < 1e-9
    }),
    check('Jejak bot dan putar ulang', () => {
      const seq = bag(5371, config.limit),
        r = play(seq, config, baseline)
      return (
        JSON.stringify(replay(seq, config, r.actions).locks) ===
        JSON.stringify(r.locks)
      )
    }),
    check('Batas waktu mendahului masukan', () => {
      const g = game(bag(72))
      g.time = 299950
      tick(g, 'drop')
      return g.end === 'time_limit' && !g.count
    }),
  ]
}
