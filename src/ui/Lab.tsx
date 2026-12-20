import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation, Link } from 'react-router-dom'
import {
  Boxes,
  Users,
  FlaskConical,
  Sliders,
  Table2,
  Activity,
  Gamepad2,
  LogOut,
  LockKeyhole,
  ChartNoAxesCombined,
  LayoutDashboard,
} from 'lucide-react'
import {
  type Config,
  fields,
  baseline,
  features,
  ENGINE,
  VERSION,
  validate,
} from '../core/config'
import { type Seed, bag, verifySeeds, generate, sizes } from '../core/random'
import {
  verify,
  finalize,
  fresh,
  officialSeeds,
  type Protocol,
  type DataRow,
} from '../core/experiment'
import { checks } from '../core/validation'
import { type Progress, budget, initPSO } from '../core/pso'
import { api, get, put, scan, error, download } from '../data/store'
import { Header, Logo, Empty, Exports, fmt } from './Common'
import { Arena } from './Arena'
import { Metrics, Summary, Dataset, short, pilotDiagnostics } from './Dataset'
type Snapshot = {
  p: Protocol
  pilot?: Progress
  z?: Progress
  tested?: boolean
  accepted?: boolean
}
const nav = [
  ['home', 'Ringkasan', LayoutDashboard],
  ['people', 'Peserta', Users],
  ['seed', 'Daftar seed', Boxes],
  ['bot', 'Pengujian bot', Activity],
  ['pso', 'Pelatihan PSO', ChartNoAxesCombined],
  ['check', 'Validasi sistem', FlaskConical],
  ['dataset', 'Dataset', Table2],
  ['config', 'Pengaturan', Sliders],
] as const
const resultsKey = (p: Protocol) => 'rows:' + p.configId + ':'
function Import({ label, load }: { label: string; load: (v: any) => void }) {
  return (
    <label className="subtle file">
      {label}
      <input
        type="file"
        accept=".json"
        onChange={async (e) => {
          const file = e.target.files?.[0]
          if (file) {
            try {
              load(JSON.parse(await file.text()))
            } catch (e) {
              alert(error(e))
            }
          }
          e.target.value = ''
        }}
      />
    </label>
  )
}
export default function Lab() {
  const [user, U] = useState<{ local: boolean; admin: boolean }>(),
    [pass, P] = useState(''),
    [err, E] = useState('')
  useEffect(() => {
    api('who')
      .then(U)
      .catch((e) => E(error(e)))
  }, [])
  if (user?.admin) return <Admin local={user.local} />
  return (
    <>
      <Header />
      <main className="wrap narrow">
        <h2>Ruang peneliti</h2>
        <form
          className="card stack"
          onSubmit={async (e) => {
            e.preventDefault()
            try {
              await api('login', { password: pass })
              U(await api('who'))
            } catch (e) {
              E(error(e))
            }
          }}
        >
          {err && <p className="warning">{err}</p>}
          {user?.local ? (
            <p>
              Server lokal di perangkat Anda. Integrasi peserta menggunakan
              emulator terpisah dan tidak menulis ke Google Sheets.
            </p>
          ) : (
            <label>
              Kata sandi peneliti
              <input
                type="password"
                autoComplete="current-password"
                value={pass}
                required
                onChange={(e) => P(e.target.value)}
              />
            </label>
          )}
          <button className="primary" disabled={!user}>
            <LockKeyhole /> {user?.local ? 'Masuk ke lab lokal' : 'Masuk'}
          </button>
        </form>
      </main>
    </>
  )
}
function Chart({ z }: { z: Progress }) {
  const max = Math.max(...z.points.map((a) => a.global), 1)
  return (
    <div className="plot">
      <svg
        viewBox="0 0 620 150"
        role="img"
        aria-label="Grafik fitness per pengulangan"
      >
        {[0, 1, 2, 3].map((k) => (
          <path key={k} d={'M10 ' + (10 + 42 * k) + 'h600'} stroke="#e5e8ef" />
        ))}
        {(['global', 'average'] as const).map((k, i) =>
          [...new Set(z.points.map((a) => a.run))].map((run) => (
            <polyline
              key={k + run}
              fill="none"
              stroke={i ? '#1da48e' : '#6756eb'}
              strokeWidth="3"
              strokeLinecap="round"
              points={z.points
                .map((a, j) =>
                  a.run === run
                    ? 10 +
                      (j * 600) / Math.max(1, z.points.length - 1) +
                      ',' +
                      (136 - (126 * a[k]) / max)
                    : '',
                )
                .join(' ')}
            />
          )),
        )}
      </svg>
      <small>
        Ungu · global best &nbsp; Hijau · rata-rata fitness &nbsp;|&nbsp; Sumbu
        Y 0–{fmt(max)} · X iterasi tiap pencarian
      </small>
    </div>
  )
}
type Person = {
  participantId: string
  phase: string
  state: string
  order: string
  trial: number
  experience: string
  frequency: string
}
function Admin({ local }: { local: boolean }) {
  const route = useLocation().pathname.split('/')[2] || 'home'
  const [snap, S] = useState<Snapshot>(),
    [rows, R] = useState<DataRow[]>([]),
    [msg, M] = useState(''),
    [job, J] = useState(''),
    [progress, Q] = useState(0)
  const [pilot, H] = useState(true),
    [people, L] = useState<Person[]>([]),
    [inv, I] = useState(''),
    [group, G] = useState('pair'),
    [visual, show] = useState(false),
    [sid, choose] = useState('P01')
  const [test, T] = useState<ReturnType<typeof checks>>(),
    [busy, B] = useState(false)
  const worker = useRef<Worker | null>(null)
  const [form, F] = useState<Config>()
  const [selected, Z] = useState(''),
    [known, K] = useState<Snapshot[]>([])
  const [ready, Y] = useState(false)
  async function refresh(a: Snapshot) {
    verify(a.p)
    S(a)
    F(a.p.c)
    L([])
    I('')
    Y(false)
    T(undefined)
    Z(a.p.configId)
    H(true)
    show(false)
    choose('P01')
    await put('active', a.p.configId)
    await put('plan:' + a.p.configId, a)
    K(await scan<Snapshot>('plan:'))
    R(await scan<DataRow>(resultsKey(a.p)))
  }
  useEffect(() => {
    ;(async () => {
      const id = await get<string>('active')
      await refresh((await get<Snapshot>('plan:' + id)) ?? { p: fresh() })
    })().catch((e) => M(error(e)))
    return () => worker.current?.terminate()
  }, [])
  useEffect(() => {
    show(false)
    M('')
    L([])
    I('')
    Y(false)
  }, [route, pilot])
  if (!snap || !form)
    return <main className="wrap mt-10">{msg || 'Membuka IndexedDB…'}</main>
  const a = snap,
    p = a.p,
    c = p.c,
    z = pilot ? a.pilot : a.z,
    phase = pilot ? 'pilot' : 'main',
    key = p.configId + ':' + phase
  const choices = pilot
    ? p.seeds.filter((s) => s.pool === 'P')
    : officialSeeds(p)
  const w = pilot ? a.pilot?.winner?.weights : p.final
  const active = !!job
  const disabled = active || busy
  const main = rows.filter((x) => x.phase === 'main' && x.validity === 'valid')
  const pilots = rows.filter((x) => x.phase === 'pilot' && x.group !== 'human')
  const bots = rows.filter((x) => x.phase === phase && x.group !== 'human')
  const diagnostic = pilotDiagnostics(bots, c.tick)
  function save(next: Snapshot) {
    S(next)
    return put('plan:' + next.p.configId, next).catch((e) => {
      M('Penyimpanan gagal · ' + error(e))
      stop()
    })
  }
  async function task(fn: () => Promise<void>) {
    B(true)
    M('')
    try {
      await fn()
    } catch (e) {
      M(error(e))
    } finally {
      B(false)
    }
  }
  function stop() {
    worker.current?.terminate()
    worker.current = null
    J('')
    M('Dihentikan. Kemajuan tersimpan sampai checkpoint terakhir.')
  }
  function launch(train: boolean) {
    if (worker.current) return
    if (train && (z?.winner || (!pilot && !p.locked) || (pilot && p.locked)))
      return
    if (!train && !pilot && !p.final) return
    const remaining = choices.flatMap((seed) =>
      (['baseline', 'pso'] as const)
        .filter((g) => group === 'pair' || group === g)
        .filter((g) => !bots.some((b) => b.group === g && b.seedId === seed.id))
        .map((group) => ({ seed, group })),
    )
    if (!train && !remaining.length) {
      M('Semua kombinasi yang dipilih sudah tersimpan.')
      return
    }
    const process = new Worker(new URL('../workers/lab.ts', import.meta.url), {
      type: 'module',
    })
    worker.current = process
    J((train ? 'Pelatihan PSO' : 'Batch bot') + ' · ' + phase)
    Q(0)
    M('')
    let completed = 0
    process.onmessage = ({ data: v }) => {
      if (worker.current !== process) return
      if (v.error || v.done) {
        process.terminate()
        worker.current = null
        J('')
        M(v.error || 'Selesai. Periksa dataset dan ekspor cadangan.')
        return
      }
      if (v.z) {
        void save({ ...a, [pilot ? 'pilot' : 'z']: v.z })
        Q(v.z.count / budget(c, pilot))
      } else if (v.row) {
        const row = v.row as DataRow
        void put(resultsKey(p) + row.sessionId, row).catch((e) => {
          stop()
          M(error(e))
        })
        R((prev) => [...prev, row])
        Q(++completed / remaining.length)
      }
    }
    process.onerror = (e) => {
      stop()
      M(e.message)
    }
    process.postMessage({
      p,
      pilot,
      z: train ? z || initPSO(p.configId, pilot) : undefined,
      items: remaining,
      temp: w,
    })
  }
  function revise(config: Config, seeds: Seed[]) {
    if (p.locked || disabled) return
    validate(config)
    verifySeeds(seeds, config.limit)
    if (!confirm('Buat revisi kosong dan arsipkan hasil konfigurasi ini?'))
      return
    void task(() => refresh({ p: { ...fresh(), c: config, seeds } }))
  }
  const toggle = (
    <div className="tabs">
      <button
        disabled={disabled || visual}
        className={pilot ? 'on' : ''}
        onClick={() => {
          H(true)
          choose('P01')
        }}
      >
        Pendahuluan
      </button>
      <button
        disabled={disabled || visual}
        className={!pilot ? 'on' : ''}
        onClick={() => {
          H(false)
          choose('A')
        }}
      >
        Utama
      </button>
    </div>
  )
  function review(row: DataRow, decision: string) {
    const reason = prompt(
      'Alasan keputusan audit (hanya disimpan lokal)',
    )?.trim()
    if (!reason) return
    const record = {
      ...row,
      validity: decision,
      review: { reason, date: new Date().toISOString() },
    }
    void task(async () => {
      await put(resultsKey(p) + row.sessionId, record)
      R(rows.map((r) => (r === row ? record : r)))
    })
  }
  async function sync() {
    let res = await api('list', { key })
    const all = [...res.rows]
    while (res.next != null) {
      res = await api('list', { key, offset: res.next })
      all.push(...res.rows)
    }
    L(res.people)
    Y(res.published)
    const existing = await scan<DataRow>(resultsKey(p))
    for (const row of all) {
      const r = local
        ? { ...row, phase: 'sandbox', sourcePhase: row.phase, validity: 'demo' }
        : row
      const old = existing.find((d) => d.sessionId === r.sessionId)
      const revoked = res.people.some(
        (a: Person) =>
          a.participantId === r.participantId && a.state === 'revoked',
      )
      if (!old || revoked || local)
        await put(
          resultsKey(p) + r.sessionId,
          revoked ? { ...r, revoked: true, validity: 'excluded' } : r,
        )
    }
    R(await scan(resultsKey(p)))
    M(
      (res.published ? 'Konfigurasi terbit' : 'Konfigurasi belum terbit') +
        ' · ' +
        all.length +
        ' hasil di server.',
    )
  }
  async function invite(replace?: string) {
    const b = await api('issue', { key, replace })
    I(b.id + ' · ' + b.token)
    await sync()
  }
  const overview = (
    <>
      <Metrics
        values={[
          ['Sesi utama', main.length + ' / 300'],
          [
            'Acuan',
            String(main.filter((v) => v.group === 'baseline').length) +
              ' / 100',
          ],
          ['Bot PSO', main.filter((v) => v.group === 'pso').length + ' / 100'],
          [
            'Manusia',
            main.filter((v) => v.group === 'human').length + ' / 100',
          ],
        ]}
      />
      <section className="card stack">
        <h3>Urutan kerja penelitian</h3>
        {(
          [
            ['check', 'Periksa mesin dan prosedur', !!a.tested],
            ['pso', 'Uji PSO pada D01–D04', !!a.pilot?.winner],
            ['bot', 'Jalankan 30 pasangan pendahuluan', pilots.length === 60],
            [
              'config',
              'Konfirmasi pilot manusia dan kunci konfigurasi',
              p.locked,
            ],
            ['pso', 'Latih, validasi, dan kunci bobot', !!p.final],
            [
              'bot',
              'Uji 100 pasangan bot',
              main.filter((x) => x.group !== 'human').length === 200,
            ],
            [
              'people',
              'Sinkronkan lima sesi per peserta',
              new Set(
                main
                  .filter((x) => x.group === 'human')
                  .map((x) => x.participantId)
                  .filter(
                    (id) =>
                      main.filter((x) => x.participantId === id).length === 5,
                  ),
              ).size === 20,
            ],
          ] as const
        ).map(([to, t, done], i) => (
          <Link key={i} to={'/lab/' + to} className="lineLink">
            <span>
              {i + 1}. {t}
            </span>
            <small>{done ? 'Selesai ✓' : 'Buka →'}</small>
          </Link>
        ))}
      </section>
      <Summary rows={rows} />
    </>
  )
  const seeds = (
    <div className="card stack">
      <div className="between">
        <h3>163 urutan · MT19937 / 7-Bag</h3>
        <Exports
          data={p.seeds.map((s) => ({
            ...s,
            generator: 'MT19937-FY-1',
            sequence: bag(s.seed, c.limit),
          }))}
          name={'seeds-' + p.id}
        />
      </div>
      <p>
        Daftar ini privat. Distribusikan hanya kode undangan. Setelah
        konfigurasi dikunci, daftar dan parameter tidak dapat diedit.
      </p>
      {!p.locked && !disabled && (
        <div className="row">
          <button
            className="subtle"
            onClick={() => revise(c, generate(c.limit))}
          >
            Buat daftar baru
          </button>
          <Import
            label="Impor JSON"
            load={(v) =>
              revise(
                c,
                v.map(({ pool, id, seed }: Seed) => ({ pool, id, seed })),
              )
            }
          />
        </div>
      )}
      <div className="scroll long">
        <table>
          <thead>
            <tr>
              <th>Tahap</th>
              <th>ID</th>
              <th>Nilai</th>
              <th>14 keping pertama</th>
            </tr>
          </thead>
          <tbody>
            {p.seeds.map((s) => (
              <tr key={s.id}>
                <td>
                  {s.pool} · {sizes[s.pool]}
                </td>
                <td>{s.id}</td>
                <td>{s.seed}</td>
                <td>
                  <code>
                    {(s.pool === 'X' || s.pool === 'shared') && !p.final
                      ? 'Tertutup'
                      : bag(s.seed, 14)}
                  </code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
  const config = (
    <>
      <section className="card stack">
        <h3>Protokol {p.locked ? 'terkunci' : 'awal'}</h3>
        <small>{p.configId}</small>
        <div className="two">
          {(Object.keys(fields) as (keyof Config)[]).map((k) => {
            const [name, min, max, step] = fields[k]
            return (
              <label key={k}>
                {name}
                <input
                  type="number"
                  min={min}
                  max={max}
                  step={step}
                  disabled={p.locked || disabled}
                  value={form[k]}
                  onChange={(e) => F({ ...form, [k]: Number(e.target.value) })}
                />
              </label>
            )
          })}
        </div>
        {!p.locked && (
          <>
            <button
              className="subtle"
              disabled={disabled}
              onClick={() => {
                try {
                  revise(form, p.seeds)
                } catch (e) {
                  M(error(e))
                }
              }}
            >
              Simpan sebagai revisi baru
            </button>
            <p>
              Kunci setelah pemeriksaan sistem dan 60 sesi pilot bot. Perubahan
              menghasilkan revisi kosong.
            </p>
            <label className="check">
              <input
                type="checkbox"
                checked={!!a.accepted}
                disabled={disabled}
                onChange={(e) =>
                  void save({ ...a, accepted: e.target.checked })
                }
              />
              Pilot manusia selesai, protokol disetujui, dan waktu serta kontrol
              telah diperiksa.
            </label>
            <button
              className="primary"
              disabled={
                disabled ||
                !a.tested ||
                !a.accepted ||
                pilots.length !== 60 ||
                JSON.stringify(c) !== JSON.stringify(form)
              }
              onClick={() =>
                confirm(
                  'Kunci konfigurasi serta daftar seed ini secara permanen?',
                ) && void save({ ...a, p: { ...p, locked: true } })
              }
            >
              <LockKeyhole />
              Kunci eksperimen
            </button>
          </>
        )}
      </section>
      <section className="card stack">
        <h3>Ruang kerja lokal</h3>
        <p>
          Cadangan privat berisi konfigurasi, checkpoint dan sesi bot.
          Sinkronkan hasil manusia dari server. Ekspor audit dan keputusan
          peninjauan secara terpisah di Dataset.
        </p>
        <select
          value={selected}
          disabled={disabled}
          onFocus={async () => K(await scan('plan:'))}
          onChange={(e) =>
            void task(async () => {
              const v = await get<Snapshot>('plan:' + e.target.value)
              if (v) await refresh(v)
            })
          }
        >
          {known.map((b) => (
            <option key={b.p.configId} value={b.p.configId}>
              {b.p.id}
            </option>
          ))}
        </select>
        <div className="row">
          <button
            className="subtle"
            disabled={disabled}
            onClick={() =>
              download('config.json', {
                p,
                engineVersion: ENGINE,
                appVersion: VERSION,
                generated: new Date().toISOString(),
              })
            }
          >
            Konfigurasi JSON
          </button>
          <button
            className="subtle"
            disabled={disabled}
            onClick={() =>
              download(p.id + '-private.json', {
                a,
                rows: rows.filter((r) => r.group !== 'human'),
              })
            }
          >
            Cadangan JSON
          </button>
          {!disabled && (
            <Import
              label="Pulihkan cadangan"
              load={(v) =>
                void task(async () => {
                  verify(v.a.p)
                  if (await get('plan:' + v.a.p.configId))
                    throw Error('Ruang kerja ini sudah tersedia.')
                  if (
                    !Array.isArray(v.rows) ||
                    v.rows.some(
                      (r: DataRow) =>
                        r.configurationId !== v.a.p.configId ||
                        r.experimentId !== v.a.p.id ||
                        r.group === 'human',
                    )
                  )
                    throw Error(
                      'Hanya cadangan bot tanpa data peserta yang dapat diimpor. Sinkronkan manusia dari server.',
                    )
                  for (const r of v.rows)
                    await put(resultsKey(v.a.p) + r.sessionId, r)
                  await refresh(v.a)
                })
              }
            />
          )}
          <button
            disabled={disabled}
            className="ghost"
            onClick={() =>
              confirm('Arsipkan eksperimen ini dan mulai ruang kosong?') &&
              void task(() => refresh({ p: fresh() }))
            }
          >
            Eksperimen baru
          </button>
        </div>
      </section>
    </>
  )

  const training = (
    <>
      {toggle}
      <div className="card stack">
        <div className="between">
          <h3>{pilot ? 'Uji awal · D01–D04' : 'Pelatihan T dan validasi V'}</h3>
          <Link to="/lab/config">Parameter →</Link>
        </div>
        <p>
          {pilot
            ? '6 partikel · 3 pembaruan · 4 urutan. Hasil hanya untuk pilot.'
            : c.particles +
              ' partikel · ' +
              c.steps +
              ' pembaruan · ' +
              c.runs +
              ' pencarian. Delapan urutan pelatihan tetap. Setiap kandidat diuji pada 20 urutan validasi.'}
        </p>
        <Metrics
          values={[
            ['Simulasi', (z?.count ?? 0) + ' / ' + budget(c, pilot)],
            ['Komputasi', fmt((z?.millis ?? 0) / 1000) + ' s'],
            ['Pencarian', z?.points.at(-1)?.run ?? '—'],
            ['Iterasi', z?.points.at(-1)?.iteration ?? '—'],
          ]}
        />
        {!z?.winner && (pilot ? p.locked : !p.locked) ? (
          <p className="notice">
            {pilot
              ? 'Pilot sudah ditutup.'
              : 'Kunci konfigurasi di Pengaturan lebih dahulu.'}
          </p>
        ) : (
          !z?.winner && (
            <button
              className="primary"
              disabled={disabled}
              onClick={() => launch(true)}
            >
              {z ? 'Lanjutkan checkpoint' : 'Mulai pelatihan'}
            </button>
          )
        )}
        {z ? (
          <>
            <Chart z={z} />
            <div className="row">
              <button
                className="subtle"
                onClick={() => download('pso-' + phase + '.csv', z.log)}
              >
                Log CSV
              </button>
              <button
                className="subtle"
                onClick={() => download('pso-' + phase + '.json', z)}
              >
                Checkpoint JSON
              </button>
              {z.winner && (
                <button
                  className="subtle"
                  onClick={() =>
                    download('weights-' + phase + '.json', {
                      configurationId: p.configId,
                      baseline,
                      candidates: z.candidates,
                      winner: z.winner,
                      weightId: pilot ? 'pilot' : p.weightId,
                      locked: !pilot && !!p.final,
                    })
                  }
                >
                  Bobot JSON
                </button>
              )}
            </div>
          </>
        ) : (
          <Empty text="Grafik akan muncul setelah evaluasi awal." />
        )}
      </div>
      {z?.candidates.map((v) => (
        <div className="card stack" key={v.run}>
          <h3>
            Kandidat {v.run}
            {z.winner?.run === v.run ? ' · Terpilih' : ''}
          </h3>
          <p>
            Fitness {fmt(v.fitness)} · Validasi {fmt(v.validation)}
          </p>
          <dl>
            {v.weights.map((value, i) => (
              <div key={i}>
                <dt>{features[i]}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {!!v.scores.length && (
            <small>Skor V01–V20 · {v.scores.join(' / ')}</small>
          )}
        </div>
      ))}
      {z?.winner && !pilot && (
        <button
          className="primary"
          disabled={disabled || !!p.final}
          onClick={() => {
            if (
              confirm(
                'Kunci bobot terpilih? Pengujian utama tidak dapat mengubahnya.',
              )
            )
              void save({ ...a, p: finalize(p, z) })
          }}
        >
          {p.final ? 'Bobot akhir terkunci' : 'Kunci bobot akhir'}
        </button>
      )}
    </>
  )
  const bot = (
    <>
      {toggle}
      <div className="card stack">
        <div className="between">
          <h3>Simulasi tanpa tampilan</h3>
          <Exports name={'bot-' + phase} data={short(bots)} />
        </div>
        <p>
          {pilot
            ? '30 urutan pendahuluan. Gunakan kandidat dari uji singkat PSO.'
            : '100 pasangan dengan bobot terkunci. Setiap kombinasi yang sudah tersimpan dilewati.'}
        </p>
        <select
          value={group}
          disabled={disabled || visual}
          onChange={(e) => G(e.target.value)}
        >
          <option value="pair">Kedua bot berpasangan</option>
          <option value="baseline">Heuristik acuan</option>
          <option value="pso">Heuristik + PSO</option>
        </select>
        <button
          className="primary"
          disabled={
            disabled ||
            visual ||
            (!pilot && !p.final) ||
            (pilot && p.locked) ||
            (group !== 'baseline' && !w)
          }
          onClick={() => launch(false)}
        >
          Jalankan batch
        </button>
        {!w && (
          <p className="notice">
            {pilot
              ? 'Selesaikan uji awal PSO untuk membandingkan kedua bot.'
              : 'Bobot akhir harus dipilih dan dikunci.'}
          </p>
        )}
        <progress value={bots.length} max={choices.length * 2} />
        <small>
          {bots.length} dari {choices.length * 2} sesi tersimpan
        </small>
        {bots.length > 0 && (
          <>
            <div className="two">
              {(['baseline', 'pso'] as const).map((g) => {
                const b = bots.filter((a) => a.group === g)
                return (
                  <div key={g}>
                    <b>{g === 'baseline' ? 'Acuan' : 'PSO'}</b>
                    <p>
                      {b.length} sesi · rata-rata skor{' '}
                      {b.length
                        ? fmt(b.reduce((s, r) => s + r.score, 0) / b.length)
                        : '—'}
                    </p>
                    <small>
                      Mencapai batas keping{' '}
                      {
                        b.filter((v) => v.endStatus === 'tetromino_limit')
                          .length
                      }{' '}
                      kali
                    </small>
                  </div>
                )
              })}
            </div>
            <p>
              Skor seri · {diagnostic.ties} pasangan. Jejak identik ·{' '}
              {diagnostic.identical} pasangan. Waktu perencanaan terlama ·{' '}
              {fmt(Math.max(...bots.map((x) => x.slowest)))} ms.
            </p>
            {pilot && diagnostic.ceiling && (
              <p className="warning">
                Kedua bot mencapai batas keping sekurangnya 27 kali. Periksa
                efek batas atas sebelum mengunci protokol.
              </p>
            )}
            {pilot && diagnostic.ties >= 24 && (
              <p className="warning">
                Sedikitnya 24 skor seri. Periksa jejak dan keadaan akhir tiap
                pasangan.
              </p>
            )}
            {!!diagnostic.slow && (
              <p className="warning">
                {diagnostic.slow} sesi memiliki perencanaan lebih lama dari
                interval {c.tick} ms. Periksa beban perangkat dan latensi.
              </p>
            )}
            <button
              className="subtle"
              disabled={disabled}
              onClick={() =>
                void task(async () => {
                  let added = 0
                  for (let i = 0; i < bots.length; i += 20) {
                    added += (
                      await api('bots', {
                        key,
                        rows: short(bots.slice(i, i + 20)),
                      })
                    ).added
                  }
                  M(added + ' hasil baru dikonfirmasi penyimpanan server.')
                })
              }
            >
              Salin ringkasan ke {local ? 'emulator' : 'Sheets'} setelah
              penerbitan
            </button>
          </>
        )}
      </div>
      <div className="card stack">
        <h3>Pengamatan visual · di luar dataset</h3>
        {visual ? (
          <Arena
            seq={bag(choices.find((s) => s.id === sid)!.seed, c.limit)}
            c={c}
            weights={group === 'pso' ? w : baseline}
            inspect
            touch
            title={group === 'pso' ? 'Bot PSO' : 'Bot acuan'}
            onStop={() => show(false)}
            onEnd={(o) => {
              show(false)
              M('Visual selesai · ' + o.summary.score + ' poin')
            }}
          />
        ) : (
          <>
            <select value={sid} onChange={(e) => choose(e.target.value)}>
              {choices.map((s) => (
                <option key={s.id}>{s.id}</option>
              ))}
            </select>
            <button
              className="subtle"
              disabled={
                disabled || (!pilot && !p.final) || (group === 'pso' && !w)
              }
              onClick={() => show(true)}
            >
              Amati {group === 'pso' ? 'bot PSO' : 'bot acuan'}
            </button>
          </>
        )}
      </div>
    </>
  )
  const participants = (
    <>
      {toggle}
      <section className="card stack">
        <h3>
          {local ? 'Integrasi lokal · emulator' : 'Integrasi Google Sheets'}
        </h3>
        <p>
          {local
            ? 'Tidak ada data di halaman ini yang dikirim ke Google. Gunakan undangan lokal hanya untuk pengujian teknis.'
            : 'Terbitkan protokol dari perangkat peneliti. Bagikan alamat halaman peserta dan kode melalui saluran privat.'}
        </p>
        <div className="row">
          <button
            className="subtle"
            disabled={disabled}
            onClick={() =>
              void task(async () => {
                const v = await api('ping')
                M(
                  v.ok
                    ? 'Tujuh tab dan audit tersedia.'
                    : 'Periksa setup spreadsheet.',
                )
              })
            }
          >
            Uji koneksi
          </button>
          <button
            className="subtle"
            disabled={disabled || (!pilot && !p.final) || ready}
            onClick={() =>
              void task(async () => {
                await api('publish', {
                  phase,
                  p: pilot
                    ? {
                        ...p,
                        locked: false,
                        final: undefined,
                        weightId: undefined,
                      }
                    : p,
                  candidates: pilot ? [] : a.z!.candidates,
                })
                await sync()
              })
            }
          >
            Terbitkan {phase}
          </button>
          <button
            className="subtle"
            disabled={disabled}
            onClick={() => void task(sync)}
          >
            Sinkronkan
          </button>
        </div>
        {!pilot && !p.final && (
          <small>Pengujian utama menunggu bobot terkunci.</small>
        )}
        <div className="row">
          <button
            className="primary"
            disabled={disabled || !ready}
            onClick={() => void task(() => invite())}
          >
            Buat undangan
          </button>
          <Link to="/join" target="_blank">
            Halaman peserta ↗
          </Link>
        </div>
        {inv && (
          <div className="notice select-text">
            <b>Kode ditampilkan sekali. Simpan sekarang.</b>
            <br />
            {inv}
          </div>
        )}
      </section>
      <section className="card stack">
        <div className="between">
          <h3>Daftar peserta · {people.length}</h3>
          <Exports data={people} name={'peserta-' + phase} />
        </div>
        {!people.length ? (
          <Empty text="Sinkronkan untuk membaca status peserta. Undangan baru tersedia setelah protokol terbit." />
        ) : (
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {[
                    'Kode',
                    'Pola',
                    'Sesi',
                    'Status',
                    'Pengalaman',
                    'Tindakan',
                  ].map((x) => (
                    <th key={x}>{x}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {people.map((r) => (
                  <tr key={r.participantId}>
                    <td>{r.participantId}</td>
                    <td>{r.order}</td>
                    <td>{r.trial}/5</td>
                    <td>{r.state}</td>
                    <td>
                      {r.experience || '—'} · {r.frequency}
                    </td>
                    <td>
                      <button
                        className="ghost"
                        disabled={
                          disabled || ['done', 'revoked'].includes(r.state)
                        }
                        onClick={() =>
                          confirm(
                            'Cabut kode lama dan terbitkan pengganti untuk pola ini?',
                          ) && void task(() => invite(r.participantId))
                        }
                      >
                        Ganti
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  )
  const validation = (
    <div className="card stack">
      <h3>Uji konsistensi</h3>
      <p>
        Gunakan data acuan terpisah untuk memeriksa implementasi. Skenario
        tambahan dapat dijalankan dengan npm test.
      </p>
      <button
        disabled={disabled}
        className="primary"
        onClick={() => {
          const r = checks(p.seeds, c)
          T(r)
          void save({ ...a, tested: r.every((k) => k.pass) })
        }}
      >
        Jalankan pemeriksaan
      </button>
      {test ? (
        test.map((t) => (
          <div key={t.label} className="between">
            <span>{t.label}</span>
            <b>{t.pass ? 'Lulus' : 'Gagal'}</b>
          </div>
        ))
      ) : (
        <Empty
          text={
            a.tested
              ? 'Pemeriksaan terakhir lulus. Jalankan kembali untuk melihat rincian.'
              : 'Belum diperiksa untuk konfigurasi ini.'
          }
        />
      )}
    </div>
  )
  const screens: Record<string, ReactNode> = {
    home: overview,
    people: participants,
    seed: seeds,
    config,
    bot,
    pso: training,
    check: validation,
    dataset: <Dataset rows={rows} review={review} />,
  }
  return (
    <div className="lab">
      <aside>
        <Logo />
        <div className="menu">
          {nav.map(([k, t, Icon]) => (
            <NavLink
              key={k}
              className={k === route ? 'current' : ''}
              to={'/lab/' + k}
            >
              <Icon size={18} />
              {t}
            </NavLink>
          ))}
          <Link target="_blank" to="/play">
            <Gamepad2 size={18} />
            Playground
          </Link>
        </div>
        <button
          disabled={disabled}
          className="ghost"
          onClick={() =>
            task(async () => {
              await api('logout')
              location.href = location.pathname
            })
          }
        >
          <LogOut />
          Keluar
        </button>
      </aside>
      <main className="dash stack">
        <div className="eyebrow">
          {local ? 'Lab lokal' : 'Lab peneliti'} &nbsp; / &nbsp; {p.id} ·{' '}
          {p.locked ? 'Terkunci' : 'Draf'}
        </div>
        <h2>{nav.find(([k]) => k === route)?.[1] || 'Ringkasan'}</h2>
        {msg && (
          <div className="notice" role="status">
            {msg}
          </div>
        )}
        {busy && <progress />}
        {job && (
          <section className="card">
            <div className="between">
              <b>
                {job} · {Math.floor(progress * 100)}%
              </b>
              <button className="subtle" onClick={stop}>
                Hentikan
              </button>
            </div>
            <progress value={progress} max={1} />
          </section>
        )}
        {screens[route] || overview}
      </main>
    </div>
  )
}
