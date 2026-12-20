import {
  type Config,
  type Group,
  type Phase,
  defaults,
  baseline,
  VERSION,
  ENGINE,
  uid,
  validate,
  checkWeights,
} from './config.js'
import { type Seed, bag, generate, verifySeeds } from './random.js'
import { type Progress, select, budget } from './pso.js'
import { play } from './bot.js'
export type Protocol = {
  id: string
  configId: string
  c: Config
  seeds: Seed[]
  locked: boolean
  final?: number[]
  weightId?: string
}
export function fresh(): Protocol {
  return {
    id: 'EXP-' + uid().slice(0, 8).toUpperCase(),
    configId: uid(),
    c: { ...defaults },
    seeds: generate(),
    locked: false,
  }
}
export function verify(p: Protocol) {
  if (
    !/^EXP-[A-Z0-9]{8}$/.test(p.id) ||
    !/^[-a-f0-9]{36}$/.test(p.configId) ||
    typeof p.locked !== 'boolean'
  )
    throw Error('Identitas eksperimen tidak sah.')
  validate(p.c)
  verifySeeds(p.seeds, p.c.limit)
  if (p.final) {
    checkWeights(p.final)
    if (!p.locked || !p.weightId) throw Error('Bobot belum dikunci.')
  }
}
export function finalize(p: Protocol, z: Progress) {
  if (
    !p.locked ||
    p.final ||
    z.key !== p.configId ||
    z.pilot ||
    !z.winner ||
    z.count !== budget(p.c) ||
    z.candidates.length !== p.c.runs ||
    !z.candidates.every(
      (k) => k.scores.length === 20 && k.validation !== undefined,
    ) ||
    select(z.candidates).run !== z.winner.run
  )
    throw Error('Pelatihan atau validasi belum selesai.')
  return { ...p, final: select(z.candidates).weights, weightId: uid() }
}
export type DataRow = ReturnType<typeof play> & {
  sessionId: string
  experimentId: string
  participantId: string
  group: Group
  phase: Phase
  trial: number
  seedId: string
  randomSeed: number
  timestamp: string
  deviceType: string
  inputMethod: string
  experience: string
  appVersion: string
  engineVersion: string
  configurationId: string
  weightId: string
  validity: string
  technicalInterruption: string
  review?: { reason: string; date: string }
  revoked?: boolean
  focus?: [number, string][]
  attempt?: number
}
export function officialSeeds(p: Protocol) {
  return p.seeds.filter((a) => a.pool === 'shared' || a.pool === 'X')
}
export function batchRow(
  p: Protocol,
  seed: Seed,
  group: 'pso' | 'baseline',
  pilot: boolean,
  temp?: number[],
): DataRow {
  const list = pilot ? p.seeds.filter((s) => s.pool === 'P') : officialSeeds(p)
  const idx = list.findIndex((k) => k.seed === seed.seed && k.id === seed.id)
  if (idx < 0 || (!pilot && (!p.locked || !p.final)))
    throw Error('Tahap atau bobot belum sah.')
  const w = group === 'baseline' ? baseline : pilot ? temp : p.final
  if (!w) throw Error('Bobot tidak tersedia')
  const phase = pilot ? 'pilot' : 'main'
  return {
    ...play(bag(seed.seed, p.c.limit), p.c, w),
    sessionId: [p.id, p.configId, phase, group, seed.id].join('_'),
    experimentId: p.id,
    participantId: '',
    group,
    phase,
    trial: idx + 1,
    seedId: seed.id,
    randomSeed: seed.seed,
    timestamp: new Date().toISOString(),
    deviceType: 'worker',
    inputMethod: 'bot',
    experience: '',
    appVersion: VERSION,
    engineVersion: ENGINE,
    configurationId: p.configId,
    weightId: group === 'baseline' ? 'Lee-2013' : pilot ? 'pilot' : p.weightId!,
    validity: 'valid',
    technicalInterruption: '',
  }
}
