import { advance, type Progress } from '../core/pso.js'
import { batchRow, type Protocol } from '../core/experiment.js'
import type { Seed } from '../core/random.js'
type Job = {
  p: Protocol
  z?: Progress
  items?: { seed: Seed; group: 'pso' | 'baseline' }[]
  pilot: boolean
  temp?: number[]
}
self.onmessage = ({ data: j }: MessageEvent<Job>) => {
  try {
    if (j.z) {
      const z = j.z
      while (!z.winner) {
        advance(z, j.p.c, j.p.seeds)
        self.postMessage({ z })
      }
    } else
      for (const item of j.items!)
        self.postMessage({
          row: batchRow(j.p, item.seed, item.group, j.pilot, j.temp),
        })
    self.postMessage({ done: true })
  } catch (e) {
    self.postMessage({ error: String(e) })
  }
}
