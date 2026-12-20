import { it, expect } from 'vitest'
import { advance, initPSO, update, mean, budget, select } from '../src/core/pso'
import { defaults, baseline } from '../src/core/config'
import {
  batchRow,
  finalize,
  fresh,
  officialSeeds,
} from '../src/core/experiment'
import { stats } from '../src/data/stats'
import { bag } from '../src/core/random'
import { play } from '../src/core/bot'
it('Bab II: gerak dimensi bumpiness', () => {
  const r = update(-0.7, -0.1, -0.8, -0.95, 0.5, 0.4, 3, {
    ...defaults,
    inertia: 0.5,
    cognitive: 1,
    social: 1,
  })
  expect(r.v).toBeCloseTo(-0.2)
  expect(r.x).toBeCloseTo(-0.9)
})
it('batas kedua tanda bobot dan kecepatan', () => {
  expect(update(-0.9, -1, -1, -1, 1, 1, 0, defaults)).toEqual({ x: -1, v: 0 })
  expect(update(0.9, 1, 1, 1, 1, 1, 1, defaults)).toEqual({ x: 1, v: 0 })
  expect(update(-0.45, 1, 0, 0, 1, 1, 0, defaults).v).toBe(0.2)
  expect(budget(defaults)).toBe(4668)
  expect(budget(defaults, true)).toBe(96)
})
it('fitness hanya rata-rata skor dan cek resume deterministik', () => {
  const p = fresh(),
    c = { ...defaults, limit: 12, particles: 3, steps: 2 }
  const z = initPSO(p.configId, false)
  advance(z, c, p.seeds)
  const x = z.log[0].x
  expect(z.log[0].fitness).toBe(
    mean(
      p.seeds
        .filter((a) => a.pool === 'T')
        .map((a) => play(bag(a.seed, 12), c, x).score),
    ),
  )
  const copy = JSON.parse(JSON.stringify(z))
  while (!z.winner) advance(z, c, p.seeds)
  const modified = p.seeds.map((k) =>
    k.pool === 'X' || k.pool === 'shared' ? { ...k, seed: 93 } : k,
  )
  while (!copy.winner) advance(copy, c, modified)
  expect(z.log).toEqual(copy.log)
  expect(z.winner).toEqual(copy.winner)
  expect(z.count).toBe(budget(c))
  expect(z.candidates).toHaveLength(3)
  for (const k of z.candidates) {
    expect(k.scores).toHaveLength(20)
    expect(k.validation).toBe(mean(k.scores))
  }
  for (let i = 1; i < z.points.length; i++)
    if (z.points[i].iteration > 0)
      expect(z.points[i].global).toBeGreaterThanOrEqual(z.points[i - 1].global)
  expect(() => finalize(p, z)).toThrow()
  const frozen = finalize({ ...p, locked: true, c }, z)
  expect(frozen.final).toEqual(z.winner!.weights)
  expect(() => finalize(frozen, z)).toThrow()
})
it('seri validasi memilih pencarian pertama', () => {
  const k = { weights: baseline, scores: [0], fitness: 0, validation: 25 }
  expect(
    select([
      { ...k, run: 1 },
      { ...k, run: 2 },
    ]).run,
  ).toBe(1)
})
it('pemisahan tahap, pasangan dan unit peserta', () => {
  const p = fresh(),
    seed = officialSeeds(p)[0]
  expect(officialSeeds(p)).toHaveLength(100)
  expect(() => batchRow(p, seed, 'pso', false)).toThrow()
  expect(() => batchRow(p, seed, 'baseline', true)).toThrow()
  const locked = { ...p, locked: true, final: baseline, weightId: 'test' }
  const rows = officialSeeds(locked)
    .slice(0, 6)
    .flatMap((a) => [
      batchRow(locked, a, 'baseline', false),
      batchRow(locked, a, 'pso', false),
    ])
  const players = rows
    .filter((a) => a.group === 'baseline')
    .slice(0, 5)
    .map((a) => ({ ...a, group: 'human' as const, participantId: 'fixture' }))
  const s = stats([...rows, ...players])
  expect(s.pairs).toHaveLength(6)
  expect(s.zero).toBe(6)
  expect(s.players).toBe(1)
  expect(s.ends.map((k) => k.n)).toEqual([5, 5, 5])
  expect(stats(players.slice(1)).players).toBe(0)
})
