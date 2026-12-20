import { type DataRow } from '../core/experiment'
import { mean } from '../core/pso'
export function describe(a: number[]) {
  if (!a.length) return null
  const sorted = a.slice().sort((x, y) => x - y)
  function q(t: number) {
    const j = (a.length - 1) * t,
      i = Math.floor(j)
    return sorted[i] + (sorted[Math.ceil(j)] - sorted[i]) * (j - i)
  }
  const avg = mean(a)
  return {
    n: a.length,
    min: sorted[0],
    q1: q(0.25),
    median: q(0.5),
    mean: avg,
    q3: q(0.75),
    max: sorted.at(-1),
    sd:
      a.length > 1
        ? Math.sqrt(a.reduce((s, x) => s + (x - avg) ** 2, 0) / (a.length - 1))
        : null,
  }
}
export function stats(rows: DataRow[]) {
  const valid = rows.filter((a) => a.phase === 'main' && a.validity === 'valid')
  const shared = valid.filter((a) => /^[A-E]$/.test(a.seedId))
  const pairs = valid
    .filter((a) => a.group === 'baseline')
    .flatMap((a) => {
      const b = valid.find(
        (b) =>
          b.group === 'pso' &&
          a.seedId === b.seedId &&
          a.randomSeed === b.randomSeed &&
          a.configurationId === b.configurationId,
      )
      return b
        ? [
            {
              seedId: a.seedId,
              baseline: a.score,
              pso: b.score,
              delta: b.score - a.score,
            },
          ]
        : []
    })
  const d = pairs.map((p) => p.delta)
  const ids = [
    ...new Set(
      shared.filter((a) => a.group === 'human').map((a) => a.participantId),
    ),
  ]
  const complete = ids
    .map((i) => shared.filter((r) => r.participantId === i))
    .filter((x) => x.length === 5 && new Set(x.map((a) => a.seedId)).size === 5)
  const measures = [
    'score',
    'lineClear',
    'tetrominoCount',
    'survivalTime',
  ] as const
  const summary = measures.map((key) => {
    const human = complete.map((x) => mean(x.map((a) => a[key])))
    const bots = ['baseline', 'pso'].map((group) => {
      const b = shared.filter((a) => a.group === group)
      if (b.length !== 5) return null
      const value = mean(b.map((a) => a[key]))
      const below = human.filter((x) => x < value).length,
        same = human.filter((x) => x === value).length,
        above = human.filter((x) => x > value).length
      const median = describe(human)?.median
      return {
        group,
        value,
        below,
        same,
        above,
        deltaMedian: median == null ? null : value - median,
        percentages: [below, same, above].map((n) =>
          human.length ? (n * 100) / human.length : null,
        ),
      }
    })
    const perSeed = [...'ABCDE'].map((seedId) => {
      const get = (group: string) =>
        shared.find((x) => x.seedId === seedId && x.group === group)?.[key] ??
        null
      return {
        seedId,
        baseline: get('baseline'),
        pso: get('pso'),
        median:
          describe(
            complete.map((rows) => rows.find((x) => x.seedId === seedId)![key]),
          )?.median ?? null,
      }
    })
    return { key, human, distribution: describe(human), bots, perSeed }
  })
  const ends = ['baseline', 'pso', 'human'].map((group) => {
    const list =
      group === 'human'
        ? complete.flat()
        : shared.filter((a) => a.group === group)
    const clearCounts = [1, 2, 3, 4].map((lines) =>
      list.reduce(
        (acc, a) => acc + a.locks.filter((v) => v.lines === lines).length,
        0,
      ),
    )
    return {
      group,
      n: list.length,
      clearCounts,
      status: ['game_over', 'tetromino_limit', 'time_limit'].map((end) => {
        const sessions = list.filter((a) => a.endStatus === end)
        return {
          end,
          n: sessions.length,
          percent: list.length ? (sessions.length * 100) / list.length : null,
          byMetric: measures.map((key) => ({
            key,
            ...describe(sessions.map((s) => s[key])),
          })),
        }
      }),
    }
  })
  const directions = [
    d.filter((x) => x > 0).length,
    d.filter((x) => x === 0).length,
    d.filter((x) => x < 0).length,
  ].map((n) => (d.length ? (n * 100) / d.length : null))
  const participantMeans = complete.map((x, i) => ({
    participantId: x[0].participantId,
    ...Object.fromEntries(summary.map((s) => [s.key, s.human[i]])),
  }))
  return {
    directions,
    participantMeans,
    baseline: describe(pairs.map((a) => a.baseline)),
    pso: describe(pairs.map((a) => a.pso)),
    pairs,
    change: describe(d),
    positive: d.filter((x) => x > 0).length,
    zero: d.filter((x) => x === 0).length,
    negative: d.filter((x) => x < 0).length,
    meanAbsolute: d.length ? mean(d.map(Math.abs)) : null,
    players: complete.length,
    summary,
    ends,
  }
}
