import { expect, it } from 'vitest'
import { fresh, finalize } from '../src/core/experiment'
import { advance, initPSO, budget } from '../src/core/pso'
import { layout } from '../src/core/random'

it('anggaran lengkap pelatihan dan validasi di memori tanpa hasil penelitian', () => {
  const p = {
    ...fresh(),
    locked: true,
    seeds: layout.map((s, i) => ({ ...s, seed: 900000 + i })),
  }
  const z = initPSO(p.configId, false)
  while (!z.winner) advance(z, p.c, p.seeds)
  expect(z.count).toBe(budget(p.c))
  expect(z.count).toBe(4668)
  expect(z.log).toHaveLength(576)
  expect(z.points).toHaveLength(48)
  expect(z.candidates.map((c) => c.scores.length)).toEqual([20, 20, 20])
  expect(finalize(p, z).final).toEqual(z.winner.weights)
  console.log(
    z.count + ' simulasi internal dalam ' + Math.round(z.millis) + ' ms',
  )
}, 240000)
