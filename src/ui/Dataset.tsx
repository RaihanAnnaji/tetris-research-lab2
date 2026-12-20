import { useMemo, useState } from 'react'
import type { DataRow } from '../core/experiment'
import { labels } from '../core/config'
import { stats } from '../data/stats'
import { download } from '../data/store'
import { Empty, fmt } from './Common'
import { status } from './Arena'
export const short = (rows: DataRow[]) =>
  rows.map(({ actions, locks, board, focus, ...other }) => ({
    ...other,
    focusCount: focus?.length ?? 0,
  }))
export function pilotDiagnostics(bots: DataRow[], tick: number) {
  const base = bots.filter((x) => x.group === 'baseline'),
    opt = bots.filter((x) => x.group === 'pso')
  const ties = base.filter((b) =>
    opt.some((t) => t.seedId === b.seedId && t.score === b.score),
  )
  const identical = ties.filter((b) => {
    const t = opt.find((v) => v.seedId === b.seedId)!
    return (
      JSON.stringify(b.actions) === JSON.stringify(t.actions) &&
      JSON.stringify(b.locks) === JSON.stringify(t.locks)
    )
  })
  return {
    ties: ties.length,
    identical: identical.length,
    ceiling: [base, opt].every(
      (b) => b.filter((x) => x.endStatus === 'tetromino_limit').length >= 27,
    ),
    slow: bots.filter((x) => x.slowest > tick).length,
  }
}
function DotChart({
  data,
}: {
  data: ReturnType<typeof stats>['summary'][number]
}) {
  const max = Math.max(1, ...data.human, ...data.bots.map((b) => b?.value ?? 0))
  const x = (n: number) => 10 + (580 * n) / max
  return (
    <div>
      <small>
        {data.key} · 0–{fmt(max)} · satu titik per peserta
      </small>
      <svg viewBox="0 0 600 112" width="100%" role="img" aria-label={data.key}>
        <path d="M10 101H590" stroke="#c3bedc" />
        {data.bots.map(
          (b, i) =>
            b && (
              <line
                key={i}
                x1={x(b.value)}
                x2={x(b.value)}
                y1="5"
                y2="101"
                stroke={i ? '#6954ea' : '#ec7342'}
                strokeDasharray={i ? '5 3' : undefined}
                strokeWidth={i ? 2 : 4}
              />
            ),
        )}
        {data.human.map((v, i) => (
          <circle
            key={i}
            cx={x(v)}
            cy={9 + (86 * i) / Math.max(1, data.human.length - 1)}
            r="4"
            fill="#0b8677"
          >
            <title>{fmt(v)}</title>
          </circle>
        ))}
      </svg>
    </div>
  )
}
export function Metrics({ values }: { values: [string, number | string][] }) {
  return (
    <div className="metrics">
      {values.map(([k, v]) => (
        <div className="card" key={k}>
          <small>{k}</small>
          <h2>{v}</h2>
        </div>
      ))}
    </div>
  )
}
export function Summary({ rows }: { rows: DataRow[] }) {
  const x = useMemo(() => stats(rows), [rows])
  if (!x.change && !x.players)
    return (
      <Empty text="Analisis utama menunggu pasangan bot atau peserta dengan lima sesi valid." />
    )
  const max = Math.max(1, ...x.pairs.map((a) => Math.abs(a.delta)))
  return (
    <div className="stack">
      <div className="card stack">
        <div className="between">
          <h3>Selisih skor · PSO − Acuan</h3>
          <button
            className="subtle"
            onClick={() => download('analisis.json', x)}
          >
            Analisis JSON
          </button>
        </div>
        {x.change ? (
          <>
            <p>
              {x.change.n} pasangan · rata-rata {fmt(x.change.mean)} · median{' '}
              {fmt(x.change.median)} · simpangan baku {fmt(x.change.sd)} ·
              rerata absolut {fmt(x.meanAbsolute)} · rentang {fmt(x.change.min)}{' '}
              hingga {fmt(x.change.max)}
            </p>
            <small>
              Rerata skor acuan {fmt(x.baseline?.mean)} · PSO {fmt(x.pso?.mean)}
              . Proporsi lebih tinggi / seri / lebih rendah{' '}
              {x.directions.map((v) => fmt(v) + '%').join(' / ')}.
            </small>
            <small>
              Bingkai menandai urutan A–E. Garis tengah menunjukkan selisih nol.
            </small>
            <div className="bars">
              {x.pairs.map((v) => (
                <div
                  key={v.seedId}
                  title={v.seedId + ' · ' + v.delta}
                  style={{
                    height: Math.max(2, (Math.abs(v.delta) / max) * 49) + '%',
                    bottom:
                      (v.delta < 0 ? 50 - (Math.abs(v.delta) / max) * 49 : 50) +
                      '%',
                    outline: /^[A-E]$/.test(v.seedId)
                      ? '1px solid #212047'
                      : '',
                    background:
                      v.delta < 0
                        ? '#eb8454'
                        : v.delta === 0
                          ? '#697189'
                          : '#6850e7',
                  }}
                />
              ))}
            </div>
            <div className="between">
              <small>
                Lebih tinggi {x.positive} · Seri {x.zero} · Lebih rendah{' '}
                {x.negative}
              </small>
              <button
                className="ghost"
                onClick={() => download('pasangan.csv', x.pairs)}
              >
                Pasangan CSV
              </button>
            </div>
          </>
        ) : (
          <Empty />
        )}
      </div>
      <div className="card stack">
        <h3>Lima urutan bersama · {x.players} pemain lengkap</h3>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Rata-rata per pengendali</th>
                <th>Acuan</th>
                <th>PSO</th>
                <th>Rerata pemain</th>
                <th>Median pemain</th>
                <th>Q1 – Q3</th>
              </tr>
            </thead>
            <tbody>
              {x.summary.map((a) => (
                <tr key={a.key}>
                  <td>{a.key}</td>
                  <td>{fmt(a.bots[0]?.value)}</td>
                  <td>{fmt(a.bots[1]?.value)}</td>
                  <td>{fmt(a.distribution?.mean)}</td>
                  <td>{fmt(a.distribution?.median)}</td>
                  <td>
                    {fmt(a.distribution?.q1)} – {fmt(a.distribution?.q3)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {x.players > 0 &&
          x.summary[0].bots.map(
            (b) =>
              b && (
                <small key={b.group}>
                  Pemain di bawah / setara / di atas {b.group} · {b.below} /{' '}
                  {b.same} / {b.above} (
                  {b.percentages.map((v) => fmt(v) + '%').join(' / ')}) ·
                  Selisih bot terhadap median {fmt(b.deltaMedian)}
                </small>
              ),
          )}
        {x.players > 0 && (
          <>
            <small>
              Titik hijau menunjukkan rerata pemain. Garis oranye menunjukkan
              acuan, garis ungu putus-putus menunjukkan PSO.
            </small>
            <div className="two">
              {x.summary.map((data) => (
                <DotChart key={data.key} data={data} />
              ))}
            </div>
            <button
              className="subtle"
              onClick={() =>
                download('ringkasan-peserta.csv', x.participantMeans)
              }
            >
              Rerata peserta CSV
            </button>
          </>
        )}
        <h3>Akhir sesi pada A–E</h3>
        {x.ends.map((v) => (
          <div key={v.group}>
            <b>
              {v.group} · {v.n}
            </b>
            <div className="sbar">
              {v.status.map((a, i) => (
                <i
                  key={i}
                  style={{
                    width: (a.percent ?? 0) + '%',
                    background: ['#ef895f', '#6652df', '#31ae9a'][i],
                  }}
                />
              ))}
            </div>
            <small>
              Kalah {v.status[0].n} · Batas keping {v.status[1].n} · Batas waktu{' '}
              {v.status[2].n}
            </small>
            {v.n > 0 && (
              <p>
                Penghapusan 1 / 2 / 3 / 4 baris sekaligus ·{' '}
                {v.clearCounts.join(' / ')}
              </p>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
export function Dataset({
  rows,
  review,
}: {
  rows: DataRow[]
  review: (r: DataRow, decision: string) => void
}) {
  const [group, G] = useState(''),
    [phase, P] = useState('main'),
    [q, Q] = useState(''),
    [id, I] = useState(''),
    [page, pg] = useState(0)
  const selected = rows.find((r) => r.sessionId === id)
  const list = rows.filter(
    (r) =>
      (!group || r.group === group) &&
      (!phase || r.phase === phase) &&
      [r.seedId, r.participantId, r.sessionId, r.endStatus, r.validity]
        .join(' ')
        .toLowerCase()
        .includes(q.toLowerCase()),
  )
  const unique = new Set(list.map((a) => a.sessionId))
  return (
    <div className="stack">
      <div className="card stack">
        <div className="row filters">
          <input
            placeholder="Cari kode, status, atau sesi"
            value={q}
            onChange={(e) => {
              Q(e.target.value)
              pg(0)
            }}
          />
          <select
            value={group}
            onChange={(e) => {
              G(e.target.value)
              pg(0)
            }}
          >
            <option value="">Semua kelompok</option>
            <option value="baseline">Acuan</option>
            <option value="pso">PSO</option>
            <option value="human">Manusia</option>
          </select>
          <select
            value={phase}
            onChange={(e) => {
              P(e.target.value)
              I('')
              pg(0)
            }}
          >
            <option value="">Semua tahap</option>
            <option value="pilot">Pendahuluan</option>
            <option value="main">Utama</option>
            <option value="sandbox">Emulator lokal</option>
          </select>
        </div>
        <div className="between">
          <small>
            {list.length} baris · {list.length - unique.size} duplikat ·{' '}
            {list.filter((x) => x.validity === 'review').length} perlu diperiksa
          </small>
          <div className="row">
            <button
              className="subtle"
              disabled={!list.length}
              onClick={() => download('sesi.csv', short(list))}
            >
              CSV
            </button>
            <button
              className="subtle"
              disabled={!list.length}
              onClick={() => download('audit.json', list)}
            >
              JSON + jejak
            </button>
            <button
              className="subtle"
              disabled={!list.length}
              onClick={() =>
                download(
                  'events.ndjson',
                  list.map(({ sessionId, actions, locks, focus }) => ({
                    sessionId,
                    actions,
                    locks,
                    focus,
                  })),
                )
              }
            >
              NDJSON
            </button>
            <button
              className="subtle"
              disabled={!list.length}
              onClick={() =>
                download(
                  'audit.csv',
                  short(list).map(
                    ({
                      sessionId,
                      participantId,
                      technicalInterruption,
                      validity,
                      attempt,
                      review,
                      focusCount,
                    }) => ({
                      sessionId,
                      participantId,
                      technicalInterruption,
                      validity,
                      attempt,
                      review,
                      focusCount,
                    }),
                  ),
                )
              }
            >
              Audit CSV
            </button>
          </div>
        </div>
        {!list.length ? (
          <Empty />
        ) : (
          <>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      'Tahap',
                      'Pengendali',
                      'Urutan',
                      'Skor',
                      'Baris',
                      'Keping',
                      'Detik',
                      'Akhir',
                      'Audit',
                    ].map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {list.slice(page * 15, page * 15 + 15).map((r) => (
                    <tr key={r.sessionId}>
                      <td>{labels[r.phase]}</td>
                      <td>{r.participantId || labels[r.group]}</td>
                      <td>{r.seedId}</td>
                      <td>{r.score}</td>
                      <td>{r.lineClear}</td>
                      <td>{r.tetrominoCount}</td>
                      <td>{r.survivalTime}</td>
                      <td>{status[r.endStatus]}</td>
                      <td>
                        <button
                          className="ghost"
                          onClick={() => I(r.sessionId)}
                        >
                          {r.validity} ↗
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="between">
              <button
                className="ghost"
                disabled={!page}
                onClick={() => pg(page - 1)}
              >
                ← Sebelumnya
              </button>
              <small>
                {page + 1} / {Math.ceil(list.length / 15)}
              </small>
              <button
                className="ghost"
                disabled={(page + 1) * 15 >= list.length}
                onClick={() => pg(page + 1)}
              >
                Berikutnya →
              </button>
            </div>
          </>
        )}
        {selected && (
          <>
            <div className="row">
              {selected.group === 'human' &&
                selected.phase !== 'sandbox' &&
                !selected.revoked && (
                  <>
                    <button
                      className="subtle"
                      onClick={() => review(selected, 'valid')}
                    >
                      Tandai valid
                    </button>
                    <button
                      className="subtle"
                      onClick={() => review(selected, 'excluded')}
                    >
                      Kecualikan
                    </button>
                  </>
                )}
              <button className="ghost" onClick={() => I('')}>
                Tutup jejak
              </button>
            </div>
            <pre>{JSON.stringify(selected, null, 2)}</pre>
          </>
        )}
      </div>
      <small>
        Analisis memakai seluruh sesi utama valid pada konfigurasi aktif.
        Sinkronkan data manusia dari menu Peserta. Filter tabel hanya berlaku
        untuk ekspor sesi.
      </small>
      <Summary rows={rows} />
    </div>
  )
}
