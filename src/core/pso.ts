import { play } from './bot.js'
import { MT, bag, type Seed } from './random.js'
import { type Config, type Weights } from './config.js'
export const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
const clamp = (v: number, l: number, h: number) => Math.max(l, Math.min(h, v))
export function update(
  x: number,
  v: number,
  p: number,
  g: number,
  r1: number,
  r2: number,
  i: number,
  c: Config,
) {
  let speed = clamp(
    c.inertia * v + c.cognitive * r1 * (p - x) + c.social * r2 * (g - x),
    -c.velocity,
    c.velocity,
  )
  const raw = x + speed,
    pos = clamp(raw, i === 1 ? 0 : -1, i === 1 ? 1 : 0)
  if (raw !== pos) speed = 0
  return { x: pos, v: speed }
}
type Particle = { x: Weights; v: Weights; best: Weights; fit: number }
export type Point = {
  run: number
  iteration: number
  global: number
  average: number
}
export type Candidate = {
  run: number
  weights: Weights
  fitness: number
  scores: number[]
  validation?: number
}
export type ParticleLog = Point &
  Particle & {
    particle: number
    optimizerSeed: number
    scores: number[]
    fitness: number
    globalWeights: number[]
  }
export type Progress = {
  key: string
  pilot: boolean
  run: number
  iteration: number
  count: number
  millis: number
  particles: Particle[]
  points: Point[]
  log: ParticleLog[]
  best: Weights
  global: number
  random: number[]
  index: number
  candidates: Candidate[]
  winner?: Candidate
}
export const initPSO = (key: string, pilot: boolean): Progress => ({
  key,
  pilot,
  run: 0,
  iteration: 0,
  count: 0,
  millis: 0,
  particles: [],
  points: [],
  log: [],
  best: [],
  global: -Infinity,
  random: [],
  index: 0,
  candidates: [],
})
export function budget(c: Config, pilot = false) {
  return pilot ? 96 : c.runs * (c.particles * (c.steps + 1) * 8 + 20)
}
function init(n: number, rng: MT, c: Config): Particle[] {
  return Array.from({ length: n }, () => {
    const x: number[] = []
    do {
      for (let i = 0; i < 4; i++) x[i] = rng.float() * (i === 1 ? 1 : -1)
    } while (!x.some(Boolean))
    return {
      x,
      v: x.map(() => (2 * rng.float() - 1) * c.initial),
      best: [],
      fit: -Infinity,
    }
  })
}
export function select(candidates: Candidate[]) {
  return candidates.reduce((a, b) => (b.validation! > a.validation! ? b : a))
}
// Satu checkpoint = satu generasi lengkap atau satu penilaian kandidat.
export function advance(z: Progress, c: Config, seeds: Seed[]) {
  if (z.winner) return z
  const now = performance.now()
  const steps = z.pilot ? 3 : c.steps,
    runs = z.pilot ? 1 : c.runs
  const score = (seqs: string[], x: Weights) =>
    seqs.map((seq) => {
      z.count++
      return play(seq, c, x, false).score
    })
  if (z.run === runs) {
    const k = z.candidates.find((v) => v.validation === undefined)!
    k.scores = score(
      seeds.filter((s) => s.pool === 'V').map((s) => bag(s.seed, c.limit)),
      k.weights,
    )
    k.validation = mean(k.scores)
    if (z.candidates.every((x) => x.validation !== undefined))
      z.winner = select(z.candidates)
  } else {
    const optimizerSeed = c.optimizer + z.run,
      rng = new MT(optimizerSeed)
    if (z.iteration === 0) {
      z.particles = init(z.pilot ? 6 : c.particles, rng, c)
      z.best = []
      z.global = -Infinity
    } else {
      rng.state.set(z.random)
      rng.index = z.index
      for (const p of z.particles) {
        const moved = p.x.map((x, i) =>
          update(
            x,
            p.v[i],
            p.best[i],
            z.best[i],
            rng.float(),
            rng.float(),
            i,
            c,
          ),
        )
        p.x = moved.map((a) => a.x)
        p.v = moved.map((a) => a.v)
      }
    }
    z.random = Array.from(rng.state)
    z.index = rng.index
    const seqs = seeds
      .filter((s) => s.pool === (z.pilot ? 'D' : 'T'))
      .map((s) => bag(s.seed, c.limit))
    if (seqs.length !== (z.pilot ? 4 : 8))
      throw Error('Seed pelatihan tidak lengkap')
    const scores = z.particles.map((p) => score(seqs, p.x)),
      fitness = scores.map(mean)
    z.particles.forEach((p, i) => {
      if (fitness[i] > p.fit) {
        p.fit = fitness[i]
        p.best = p.x
      }
      if (p.fit > z.global) {
        z.global = p.fit
        z.best = p.best
      }
    })
    const point = {
      run: z.run + 1,
      iteration: z.iteration,
      global: z.global,
      average: mean(fitness),
    }
    z.points.push(point)
    z.particles.forEach((p, i) =>
      z.log.push({
        ...point,
        ...p,
        optimizerSeed,
        particle: i + 1,
        fitness: fitness[i],
        scores: scores[i],
        globalWeights: z.best,
      }),
    )
    if (++z.iteration > steps) {
      const candidate = {
        run: z.run + 1,
        weights: z.best,
        fitness: z.global,
        scores: [],
      }
      z.candidates.push(candidate)
      if (z.pilot) z.winner = candidate
      z.run++
      z.iteration = 0
    }
  }
  z.millis += performance.now() - now
  return z
}
