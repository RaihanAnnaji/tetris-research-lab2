// MT19937, inisialisasi satu bilangan uint32. Indeks diambil dengan rejection sampling.
export class MT {
  state = new Uint32Array(624)
  index = 624
  constructor(seed: number) {
    this.state[0] = seed
    for (let i = 1; i < 624; i++) {
      const prev = this.state[i - 1]
      this.state[i] = (Math.imul(1812433253, prev ^ (prev >>> 30)) + i) >>> 0
    }
  }
  next() {
    if (this.index >= 624) {
      const s = this.state
      for (let i = 0; i < 624; i++) {
        const x = (s[i] & 0x80000000) | (s[(i + 1) % 624] & 0x7fffffff)
        s[i] = s[(i + 397) % 624] ^ (x >>> 1) ^ (x & 1 ? 0x9908b0df : 0)
      }
      this.index = 0
    }
    let x = this.state[this.index++]
    x ^= x >>> 11
    x ^= (x << 7) & 0x9d2c5680
    x ^= (x << 15) & 0xefc60000
    x ^= x >>> 18
    return x >>> 0
  }
  float() {
    return this.next() / 4294967296
  }
  int(n: number) {
    let x
    do {
      x = this.next()
    } while (x >= 4294967296 - (4294967296 % n))
    return x % n
  }
  shuffle<T>(a: T[]) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.int(i + 1)
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
}
export const names = 'IJLOSTZ'
export function bag(seed: number, count = 150) {
  const r = new MT(seed)
  let s = ''
  while (s.length < count) s += r.shuffle([...names]).join('')
  return s
}
export const sizes = { W: 1, D: 4, P: 30, T: 8, V: 20, shared: 5, X: 95 }
export type Pool = keyof typeof sizes
export type Seed = { id: string; pool: Pool; seed: number }
export const layout = (Object.keys(sizes) as Pool[]).flatMap((pool) =>
  Array.from({ length: sizes[pool] }, (_, i) => ({
    pool,
    id:
      pool === 'shared'
        ? 'ABCDE'[i]
        : pool === 'W'
          ? 'W'
          : pool + String(i + 1).padStart(2, '0'),
  })),
)
export function verifySeeds(list: Seed[], limit = 150) {
  if (
    !Array.isArray(list) ||
    list.length !== 163 ||
    list.some(
      (a, i) =>
        a.id !== layout[i].id ||
        a.pool !== layout[i].pool ||
        !Number.isInteger(a.seed) ||
        a.seed < 0 ||
        a.seed > 4294967295,
    )
  )
    throw Error('Struktur daftar seed tidak sesuai protokol.')
  if (
    new Set(list.map((a) => a.seed)).size !== 163 ||
    new Set(list.map((a) => bag(a.seed, limit).slice(0, limit))).size !== 163
  )
    throw Error('Ada seed atau urutan ganda.')
}
export function generate(limit = 150) {
  const list = layout.map((item) => ({
    ...item,
    seed: crypto.getRandomValues(new Uint32Array(1))[0],
  }))
  verifySeeds(list, limit)
  return list
}
export const patterns = [
  'ABECD',
  'BCADE',
  'CDBEA',
  'DECAB',
  'EADBC',
  'DCEBA',
  'EDACB',
  'AEBDC',
  'BACED',
  'CBDAE',
]
export function assignments(seed: number) {
  const rng = new MT(seed)
  return [...rng.shuffle([...patterns]), ...rng.shuffle([...patterns])]
}
