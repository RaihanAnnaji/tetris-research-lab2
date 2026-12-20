export const VERSION = '1.0.0',
  ENGINE = 'grid-1.0'
export const settings = { tick: 50, gravity: 1000, limit: 150, seconds: 300 }
export type Rules = typeof settings
export const defaults = {
  ...settings,
  particles: 12,
  steps: 15,
  runs: 3,
  inertia: 0.729,
  cognitive: 1.49445,
  social: 1.49445,
  initial: 0.1,
  velocity: 0.2,
  optimizer: 380715,
  allocation: 88543,
}
export type Config = typeof defaults
export const fields: Record<keyof Config, [string, number, number, number]> = {
  tick: ['Interval perintah (ms)', 25, 100, 1],
  gravity: ['Gravitasi (ms)', 500, 2000, 1],
  limit: ['Batas keping', 10, 300, 1],
  seconds: ['Durasi (detik)', 30, 600, 1],
  particles: ['Partikel', 2, 32, 1],
  steps: ['Pembaruan', 1, 50, 1],
  runs: ['Pengulangan', 1, 5, 1],
  inertia: ['Inersia', 0, 1, 0.001],
  cognitive: ['Kognitif', 0, 3, 0.00001],
  social: ['Sosial', 0, 3, 0.00001],
  initial: ['Kecepatan awal', 0, 0.5, 0.01],
  velocity: ['Batas kecepatan', 0.01, 1, 0.01],
  optimizer: ['Seed PSO', 1, 4294967290, 1],
  allocation: ['Seed alokasi', 1, 4294967290, 1],
}
export function rules(c: Rules): Rules {
  return {
    tick: c.tick,
    gravity: c.gravity,
    limit: c.limit,
    seconds: c.seconds,
  }
}
export function validate(c: Config) {
  for (const key of Object.keys(fields) as (keyof Config)[]) {
    const [name, min, max, step] = fields[key],
      n = c[key]
    if (
      !Number.isFinite(n) ||
      n < min ||
      n > max ||
      (step === 1 && !Number.isInteger(n))
    )
      throw Error('Periksa ' + name)
  }
  if (c.gravity % c.tick || 1000 % c.tick || c.initial > c.velocity)
    throw Error(
      'Interval harus membagi 1.000 dan gravitasi. Kecepatan awal tidak boleh melampaui batas.',
    )
}
export type Group = 'human' | 'baseline' | 'pso'
export type Phase = 'main' | 'pilot' | 'sandbox'
export const labels = {
  human: 'Manusia',
  baseline: 'Acuan',
  pso: 'PSO',
  main: 'Utama',
  pilot: 'Pendahuluan',
  sandbox: 'Lokal',
}
export type Weights = number[]
export const baseline = [-0.510066, 0.760666, -0.35663, -0.184483]
export const features = [
  'Aggregate height',
  'Complete lines',
  'Holes',
  'Bumpiness',
]
export function checkWeights(w: number[]) {
  if (
    !Array.isArray(w) ||
    w.length !== 4 ||
    !w.every(
      (x, i) =>
        Number.isFinite(x) && (i === 1 ? x >= 0 && x <= 1 : x >= -1 && x <= 0),
    )
  )
    throw Error('Bobot tidak valid.')
}
export function uid() {
  return crypto.randomUUID()
}
