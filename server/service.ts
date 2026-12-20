import {
  createHmac,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto'
import { rules, ENGINE, VERSION, checkWeights } from '../src/core/config.js'
import { assignments, bag } from '../src/core/random.js'
import { verify, type Protocol } from '../src/core/experiment.js'
import { replay } from '../src/core/engine.js'
import { select, mean, type Candidate } from '../src/core/pso.js'
import { study } from '../src/study.js'
export type Store = (q: any) => Promise<any>
export function remote(url: string, secret: string): Store {
  return async (payload) => {
    if (
      !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url) ||
      secret.length < 32
    )
      throw Error('CONFIG')
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      redirect: 'follow',
      signal: AbortSignal.timeout(26000),
      body: JSON.stringify({ ...payload, secret }),
    })
    if (!r.ok) throw Error('STORE')
    const j = await r.json()
    if (j.error || !j.data) throw Error(j.error || 'STORE')
    return j.data
  }
}
type Auth = { local: boolean; password: string; secret: string }
const equal = (x: string, y: string) =>
  x.length === y.length &&
  Buffer.byteLength(x) === Buffer.byteLength(y) &&
  timingSafeEqual(Buffer.from(x), Buffer.from(y))
const assert = (ok: any, msg = 'INVALID') => {
  if (!ok) throw Error(msg)
}
function idFor(p: any) {
  return p.phase === 'pilot' ? 'P0' + (p.trial + 1) : p.order[p.trial]
}
function pack(person: any, cfg: any, now: number, op: string) {
  const {
    participantId,
    state,
    training,
    trial,
    next,
    phase,
    active,
    experience,
    frequency,
    deviceType,
  } = person
  const proto: Protocol = cfg.p
  assert(cfg.engineVersion === ENGINE && cfg.appVersion === VERSION, 'VERSION')
  const seedId = op === 'train' ? 'W' : op === 'start' ? idFor(person) : null
  const seq = seedId
    ? bag(proto.seeds.find((s) => s.id === seedId)!.seed, proto.c.limit)
    : undefined
  return {
    participantId,
    state,
    trial,
    phase,
    training,
    now,
    next,
    active,
    experience,
    frequency,
    deviceType,
    seq,
    rules: rules(proto.c),
    experimentId: proto.id,
  }
}
export function service(store: Store, auth: Auth) {
  const h = (s: string) =>
    createHmac('sha256', auth.secret).update(s).digest('hex')
  const throttle = new Map<string, { time: number; count: number }>()
  return async function call(b: any, cookie = '', ip = 'local') {
    assert(b && typeof b.op === 'string')
    const { op } = b
    let setCookie = ''
    function put(role: string, id: string, age: number) {
      const p = [role, id, Date.now() + age * 1000].join('.')
      setCookie =
        'trl_' +
        role +
        '=' +
        p +
        '.' +
        h(p) +
        '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
        age +
        (auth.local ? '' : '; Secure')
    }
    function get(role: string) {
      const c =
        cookie
          .split(';')
          .map((x) => x.trim())
          .find((s) => s.startsWith('trl_' + role + '='))
          ?.split('=')[1] ?? ''
      const [a, id, expires, sig] = c.split('.')
      return a === role &&
        Number(expires) > Date.now() &&
        sig &&
        equal(h([a, id, expires].join('.')), sig)
        ? id
        : ''
    }
    if (!auth.local && auth.secret.length < 32) throw Error('CONFIG')
    const admin = get('admin') === 'ok',
      hash = get('participant')
    const done = (data: any) => ({ data, setCookie })
    if (op === 'who')
      return done({ admin, local: auth.local, participant: !!hash })
    if (op === 'leave') {
      put('participant', '-', 0)
      return done(true)
    }
    if (op === 'logout') {
      put('admin', '-', 0)
      return done(true)
    }
    if (op === 'login' || op === 'redeem') {
      const key = op + ip,
        now = Date.now()
      if (throttle.size >= 5000) {
        for (const [k, v] of throttle)
          if (now - v.time > 60000) throttle.delete(k)
      }
      assert(throttle.size < 5000 || throttle.has(key), 'RATE')
      const a = throttle.get(key) ?? { time: now, count: 0 }
      if (now - a.time > 60000) {
        a.count = 0
        a.time = now
      }
      throttle.set(key, a)
      assert(++a.count <= 15, 'RATE')
      if (op === 'login') {
        assert(
          auth.local ||
            (auth.password.length >= 14 &&
              typeof b.password === 'string' &&
              equal(h(b.password), h(auth.password))),
          'DENIED',
        )
        put('admin', 'ok', 28800)
        return done(true)
      }
      assert(
        typeof b.token === 'string' && /^[\w-]{22,60}$/.test(b.token),
        'DENIED',
      )
      const hash = h('invite:' + b.token)
      const r = await store({ op: 'context', hash })
      put('participant', hash, 86400)
      return done(pack(r.person, r.cfg, r.now, op))
    }
    if (['ping', 'publish', 'issue', 'list', 'bots'].includes(op)) {
      assert(admin, 'ADMIN')
      if (op === 'ping') return done(await store({ op }))
      if (op === 'publish') {
        const p: Protocol = b.p
        verify(p)
        assert(['pilot', 'main'].includes(b.phase))
        if (b.phase === 'main') {
          const candidates: Candidate[] = b.candidates
          assert(
            p.locked &&
              p.final &&
              Array.isArray(candidates) &&
              candidates.length === p.c.runs,
          )
          for (const [idx, t] of candidates.entries()) {
            checkWeights(t.weights)
            assert(
              t.run === idx + 1 &&
                Number.isFinite(t.fitness) &&
                Array.isArray(t.scores) &&
                t.scores.length === 20 &&
                t.scores.every(
                  (a) =>
                    Number.isInteger(a) &&
                    a >= 0 &&
                    a % 100 === 0 &&
                    a <= p.c.limit * 800,
                ) &&
                t.validation === mean(t.scores),
            )
          }
          const chosen = select(candidates)
          assert(chosen.weights.every((n, i) => n === p.final![i]))
        }
        if (!auth.local)
          assert(study.approved && study.contact && study.retention, 'STUDY')
        const key = p.configId + ':' + b.phase
        const data = {
          key,
          experimentId: p.id,
          p,
          phase: b.phase,
          orders: assignments(p.c.allocation),
          candidates: b.candidates,
          appVersion: VERSION,
          engineVersion: ENGINE,
        }
        return done(await store({ op, data }))
      }
      assert(
        typeof b.key === 'string' && /^[a-f0-9-]{36}:(pilot|main)$/.test(b.key),
      )
      if (op === 'issue') {
        const token = randomBytes(24).toString('base64url')
        const r = await store({
          op,
          key: b.key,
          hash: h('invite:' + token),
          replace: b.replace,
        })
        return done({ ...r, token })
      }
      if (op === 'bots') {
        assert(
          Array.isArray(b.rows) &&
            b.rows.length <= 25 &&
            b.rows.every(
              (r: any) =>
                ['baseline', 'pso'].includes(r.group) &&
                r.configurationId + ':' + r.phase === b.key &&
                Number.isInteger(r.score) &&
                r.score >= 0 &&
                /^[A-Za-z0-9_-]{1,140}$/.test(r.sessionId),
            ),
        )
        return done(await store({ op, key: b.key, rows: b.rows }))
      }
      const offset = b.offset ?? 0
      assert(Number.isSafeInteger(offset) && offset >= 0 && offset < 100000)
      return done(await store({ op, key: b.key, offset }))
    }
    assert(hash, 'TOKEN')
    if (op === 'submit') {
      const { id, actions, focus, summary } = b
      assert(typeof id === 'string' && /^[\da-f-]{36}$/.test(id))
      const r = await store({ op: 'context', hash, id })
      if (r.duplicate) return done({ id, saved: true, duplicate: true })
      const p = r.person,
        cfg = r.cfg.p as Protocol
      assert(
        p.active?.id === id && p.trial < 5 && p.state === 'registered',
        'DENIED',
      )
      assert(
        r.cfg.engineVersion === ENGINE && r.cfg.appVersion === VERSION,
        'VERSION',
      )
      const seed = cfg.seeds.find((a) => a.id === idFor(p))!
      const v = replay(bag(seed.seed, cfg.c.limit), cfg.c, actions)
      for (const k of [
        'score',
        'lineClear',
        'tetrominoCount',
        'survivalTime',
        'endStatus',
      ] as const)
        assert(summary?.[k] === v[k], 'REPLAY')
      assert(
        Array.isArray(focus) &&
          focus.length <= 250 &&
          focus.every(
            (a) =>
              Array.isArray(a) &&
              a.length === 2 &&
              Number.isInteger(a[0]) &&
              a[0] >= 0 &&
              a[0] <= cfg.c.seconds * 1000 &&
              ['blur', 'focus', 'hidden', 'visible', 'lag'].includes(a[1]),
          ),
      )
      const row = {
        ...v,
        actions,
        focus,
        key: p.key,
        sessionId: id,
        experimentId: cfg.id,
        group: 'human',
        phase: p.phase,
        trial: p.trial + 1,
        seedId: seed.id,
        randomSeed: seed.seed,
        timestamp: new Date(p.active.started).toISOString(),
        participantId: p.participantId,
        deviceType: p.deviceType,
        inputMethod: 'keyboard',
        experience: p.experience,
        frequency: p.frequency,
        appVersion: VERSION,
        engineVersion: ENGINE,
        configurationId: cfg.configId,
        weightId: '-',
        validity: focus.length || p.attempt ? 'review' : 'valid',
        technicalInterruption: [
          p.attempt ? 'retry' : '',
          focus.length ? 'focus/lag' : '',
        ]
          .filter(Boolean)
          .join(','),
        breakExtraMs:
          p.trial || p.attempt ? Math.max(0, p.active.started - p.next) : 0,
        attempt: p.attempt + 1,
      }
      return done(await store({ op: 'commit', hash, row }))
    }
    assert(
      ['state', 'train', 'start', 'consent', 'interrupt', 'withdraw'].includes(
        op,
      ),
    )
    let info
    if (op === 'consent') {
      const a = b.info
      assert(
        a.age18 === true &&
          a.consent === true &&
          a.keyboard === true &&
          ['laptop', 'desktop'].includes(a.deviceType) &&
          ['never', 'played'].includes(a.experience) &&
          ['0', '1-3', '4+'].includes(a.frequency) &&
          (a.experience !== 'never' || a.frequency === '0'),
      )
      info = {
        deviceType: a.deviceType,
        frequency: a.frequency,
        experience: a.experience,
      }
    }
    if (op === 'interrupt')
      assert(typeof b.id === 'string' && /^[\da-f-]{36}$/.test(b.id))
    const r = await store({
      op,
      hash,
      info,
      version: study.consentVersion,
      id: op === 'start' ? randomUUID() : b.id,
    })
    if (op === 'withdraw') {
      put('participant', '-', 0)
      return done(true)
    }
    return done(pack(r.person, r.cfg, r.now, op))
  }
}
export const messages: Record<string, string> = {
  CONFIG: 'Konfigurasi server belum lengkap.',
  DENIED: 'Akses ditolak. Periksa kredensial atau undangan.',
  ADMIN: 'Silakan masuk sebagai peneliti.',
  TOKEN: 'Masukkan kembali kode undangan Anda.',
  WAIT: 'Periksa waktu latihan atau jeda antarsesi.',
  FULL: 'Kuota penuh atau penggantian tidak diizinkan.',
  IMMUTABLE: 'Konfigurasi sudah diterbitkan dan tidak dapat ditimpa.',
  CLOCK: 'Waktu server tidak sesuai. Tunggu sebentar lalu coba lagi.',
  INVALID: 'Parameter tidak valid.',
  PUBLISH: 'Terbitkan konfigurasi tahap ini lebih dahulu.',
  STUDY:
    'Lengkapi informasi persetujuan dan persetujuan etik sebelum menerbitkan.',
  REPLAY: 'Hasil berbeda dari pemutaran ulang server. Hubungi peneliti.',
  RATE: 'Percobaan terlalu sering. Tunggu satu menit.',
  VERSION: 'Versi sistem berubah. Hubungi peneliti.',
  SETUP: 'Jalankan setup di Apps Script.',
}
