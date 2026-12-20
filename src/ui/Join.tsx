import { useEffect, useRef, useState } from 'react'
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Keyboard,
  RefreshCw,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { api, error, get, put, remove } from '../data/store'
import { study } from '../study'
import type { Rules } from '../core/config'
import { Header, time } from './Common'
import { Arena, type Outcome } from './Arena'
type State = {
  participantId: string
  experimentId: string
  phase: string
  state: string
  active?: { id: string; started: number }
  next: number
  now: number
  trial: number
  training: number
  rules: Rules
  seq?: string
}
type Packet = Outcome & { id: string }
const packetKey = (id: string) => 'pending:' + id
export default function Join() {
  const [local, setLocal] = useState(false),
    [s, assign] = useState<State>(),
    [busy, setBusy] = useState(false),
    [msg, say] = useState(''),
    [token, enter] = useState('')
  const [info, change] = useState({
    experience: '',
    frequency: '',
    deviceType: '',
    age18: false,
    keyboard: false,
    consent: false,
  })
  const [now, clock] = useState(Date.now()),
    [offset, skew] = useState(0),
    [playing, go] = useState<'train' | 'start' | ''>(''),
    [pending, setPending] = useState<Packet>(),
    [ack, confirmed] = useState(false)
  const inFlight = useRef(false)
  const phone =
    /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) ||
    (navigator.maxTouchPoints > 1 && matchMedia('(pointer:coarse)').matches)
  function update(st: State) {
    assign(st)
    skew(st.now - Date.now())
    clock(Date.now())
  }
  async function send(packet: Packet) {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    try {
      await put(packetKey(packet.id), packet)
      const ack = await api('submit', {
        ...packet,
        summary: { ...packet.summary, locks: undefined, board: undefined },
      })
      if (!ack.saved || ack.id !== packet.id)
        throw Error('Belum ada konfirmasi server.')
      await put('ack:' + packet.id, {
        ...packet,
        confirmedAt: new Date().toISOString(),
      })
      await remove(packetKey(packet.id))
      confirmed(true)
      const fresh = await api<State>('state')
      update(fresh)
      setPending(undefined)
      say('')
    } catch (e) {
      say(error(e))
    } finally {
      setBusy(false)
      inFlight.current = false
    }
  }
  useEffect(() => {
    const t = setInterval(() => clock(Date.now()), 500)
    api('who')
      .then(async (r) => {
        setLocal(r.local)
        if (!r.participant) return
        const st = await api<State>('state')
        update(st)
        if (st.active) {
          const saved = await get<Packet>(packetKey(st.active.id))
          if (saved) setPending(saved)
        }
      })
      .catch((e) => say(error(e)))
    return () => clearInterval(t)
  }, [])
  useEffect(() => {
    if (!pending) return
    const retry = () => void send(pending)
    retry()
    const interval = setInterval(retry, 25000)
    window.addEventListener('online', retry)
    return () => {
      clearInterval(interval)
      window.removeEventListener('online', retry)
    }
  }, [pending])
  const wait = s ? Math.max(0, Math.ceil((s.next - now - offset) / 1000)) : 0
  async function act(op: string) {
    setBusy(true)
    say('')
    confirmed(false)
    try {
      if (op === 'consent' || op === 'start') {
        await put('storage-check', true)
        await remove('storage-check')
      }
      const st = await api<State>(op, {
        ...(op === 'redeem'
          ? { token: token.trim() }
          : op === 'interrupt'
            ? { id: s?.active?.id }
            : op === 'consent'
              ? { info }
              : {}),
      })
      if (op === 'leave') {
        assign(undefined)
        enter('')
        change({
          experience: '',
          frequency: '',
          deviceType: '',
          age18: false,
          keyboard: false,
          consent: false,
        })
        return
      }
      if (op === 'withdraw') {
        assign(undefined)
        enter('')
        say('Partisipasi dihentikan. Hubungi peneliti untuk penarikan data.')
        return
      }
      update(st)
      if (op === 'redeem' && st.active) {
        const saved = await get<Packet>(packetKey(st.active.id))
        if (saved) setPending(saved)
      }
      if (op === 'train' || op === 'start') go(op)
    } catch (e) {
      say(error(e))
    } finally {
      setBusy(false)
    }
  }
  function end(result: Outcome) {
    go('')
    confirmed(false)
    if (playing === 'start') setPending({ ...result, id: s!.active!.id })
    else void act('state')
  }
  const reconnect = async () => {
    if (!pending) return
    const code = prompt(
      'Masukkan kode undangan dari perangkat ini untuk memulihkan sesi.',
    )
    if (!code) return
    try {
      const st = await api<State>('redeem', { token: code.trim() })
      if (st.active?.id !== pending.id && st.participantId !== s?.participantId)
        throw Error('Gunakan kode yang sama.')
      await send(pending)
    } catch (e) {
      say(error(e))
    }
  }
  const stop = () => {
    if (confirm('Hentikan partisipasi? Kode tidak dapat digunakan kembali.')) {
      go('')
      void act('withdraw')
    }
  }
  if (playing && s?.seq)
    return (
      <main className="wrap gamepage">
        <Arena
          c={s.rules}
          seq={s.seq}
          title={
            playing === 'train' ? 'Latihan' : 'Sesi ' + (s.trial + 1) + ' / 5'
          }
          training={playing === 'train' ? s.training - offset : undefined}
          onEnd={end}
          onStop={stop}
        />
      </main>
    )
  return (
    <>
      <Header />
      <main className="wrap narrow">
        <div className="eyebrow">
          Partisipasi{' '}
          {local
            ? ' · Uji lokal, tanpa Google Sheets'
            : s?.phase === 'pilot'
              ? ' · Uji pendahuluan'
              : ''}
        </div>
        <h2>
          {!s
            ? 'Ikuti pengujian'
            : s.state === 'done'
              ? 'Pengujian selesai'
              : s.state === 'invited'
                ? 'Informasi dan persetujuan'
                : 'Peserta ' + s.participantId}
        </h2>
        <div className="card stack">
          {msg && (
            <p role="alert" className="warning">
              {msg}
            </p>
          )}
          {phone ? (
            <>
              <h3>Gunakan laptop atau komputer</h3>
              <p>
                Pengujian peserta memerlukan keyboard fisik. Anda masih dapat
                mencoba kontrol sentuh di Playground.
              </p>
              <Link className="primary" to="/play">
                Bermain bebas
              </Link>
            </>
          ) : pending ? (
            <>
              <h3>{busy ? 'Menyimpan sesi…' : 'Menunggu konfirmasi server'}</h3>
              <p>
                Biarkan halaman ini terbuka. Permintaan akan dicoba kembali saat
                koneksi tersedia.
              </p>
              <button
                className="subtle"
                disabled={busy}
                onClick={() => void send(pending)}
              >
                <RefreshCw />
                Kirim ulang
              </button>
              <button
                className="ghost"
                disabled={busy}
                onClick={() => void reconnect()}
              >
                Pulihkan akses dengan kode undangan
              </button>
            </>
          ) : !s ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault()
                void act('redeem')
              }}
            >
              <h3>{study.title}</h3>
              <p>
                {study.researcher} · {study.university}
              </p>
              <p>
                Siapkan waktu sekitar 35–40 menit dan keyboard fisik. Peserta
                berusia minimal 18 tahun. Jika pernah masuk, gunakan kode yang
                sama untuk melanjutkan.
              </p>
              <label>
                Kode undangan
                <input
                  value={token}
                  required
                  autoComplete="off"
                  placeholder="Tempel kode dari peneliti"
                  onChange={(e) => enter(e.target.value)}
                />
              </label>
              <button className="primary" disabled={busy}>
                Periksa undangan <ArrowRight />
              </button>
            </form>
          ) : s.state === 'invited' ? (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault()
                void act('consent')
              }}
            >
              <strong>{study.title}</strong>
              <p>{study.text}</p>
              <small>
                Peserta {s.participantId} · {study.researcher} ·{' '}
                {study.contact || 'Kontak simulasi lokal'} · Retensi{' '}
                {study.retention || 'sesuai penghapusan data lokal'} ·
                Persetujuan {study.consentVersion}
              </small>
              <div className="two">
                <label>
                  Perangkat
                  <select
                    required
                    value={info.deviceType}
                    onChange={(e) =>
                      change({ ...info, deviceType: e.target.value })
                    }
                  >
                    <option value="">Pilih perangkat</option>
                    <option value="laptop">Laptop</option>
                    <option value="desktop">Komputer meja</option>
                  </select>
                </label>
                <label>
                  Pengalaman Tetris
                  <select
                    required
                    value={info.experience}
                    onChange={(e) =>
                      change({
                        ...info,
                        experience: e.target.value,
                        frequency: e.target.value === 'never' ? '0' : '',
                      })
                    }
                  >
                    <option value="">Pilih pengalaman</option>
                    <option value="never">Belum pernah</option>
                    <option value="played">Pernah bermain</option>
                  </select>
                </label>
              </div>
              <label>
                Hari bermain dalam 30 hari terakhir
                <select
                  disabled={info.experience === 'never'}
                  required
                  value={info.frequency}
                  onChange={(e) =>
                    change({ ...info, frequency: e.target.value })
                  }
                >
                  <option value="">Pilih frekuensi</option>
                  <option value="0">0 hari</option>
                  <option value="1-3">1–3 hari</option>
                  <option value="4+">4 hari atau lebih</option>
                </select>
              </label>
              {(
                [
                  ['age18', 'Saya berusia minimal 18 tahun.'],
                  [
                    'keyboard',
                    'Saya menggunakan keyboard fisik dan memahami petunjuk.',
                  ],
                  [
                    'consent',
                    'Saya bersedia mengikuti penelitian dan menyetujui pengolahan data di atas.',
                  ],
                ] as const
              ).map(([k, t]) => (
                <label key={k} className="check">
                  <input
                    type="checkbox"
                    required
                    checked={info[k]}
                    onChange={(e) => change({ ...info, [k]: e.target.checked })}
                  />
                  {t}
                </label>
              ))}
              <button disabled={busy} className="primary">
                Setuju dan lanjut
              </button>
            </form>
          ) : s.state === 'done' ? (
            <>
              <CheckCircle2 size={40} color="#1b8971" />
              <h3>
                Lima sesi telah dikonfirmasi{' '}
                {local ? 'penyimpanan uji lokal' : 'server'}.
              </h3>
              <p>
                Terima kasih atas partisipasi Anda. Simpan kode peserta{' '}
                {s.participantId} untuk komunikasi dengan peneliti.
              </p>
              <Link to="/" className="subtle">
                Kembali
              </Link>
            </>
          ) : s.state === 'incomplete' ? (
            <p>
              Batas pengulangan teknis telah tercapai. Hubungi peneliti sebelum
              melanjutkan.
            </p>
          ) : (
            <>
              <div className="row">
                <Keyboard />
                <strong>{s.trial} dari 5 sesi dikonfirmasi</strong>
              </div>
              <progress value={s.trial} max={5} />
              {ack && (
                <p className="notice">Hasil sesi terakhir sudah tersimpan.</p>
              )}
              <p>
                Lengkapi baris untuk mencetak poin. Gunakan ← → untuk bergeser,
                ↑ untuk memutar, ↓ untuk turun, dan spasi untuk menjatuhkan.
                Tekan satu kali per tindakan. Tetap di tab ini saat bermain.
              </p>
              <p>
                Setiap sesi berakhir saat papan penuh, {s.rules.limit} keping
                terkunci, atau setelah {s.rules.seconds} detik. Istirahat satu
                menit antarsesi.
              </p>
              {s.active ? (
                <>
                  <p className="warning">
                    Sesi terputus. Periksa perangkat asal dan kirim hasil yang
                    tertunda sebelum mengulang. Pengulangan teknis hanya satu
                    kali dan akan dicatat.
                  </p>
                  <button
                    className="subtle"
                    disabled={busy}
                    onClick={() => void act('interrupt')}
                  >
                    Catat gangguan dan akhiri upaya
                  </button>
                </>
              ) : !s.training ? (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => void act('train')}
                >
                  Mulai latihan dua menit
                </button>
              ) : s.trial === 0 && wait > 0 && s.training === s.next ? (
                <button
                  className="primary"
                  disabled={busy}
                  onClick={() => void act('train')}
                >
                  Lanjutkan latihan · {time(wait)}
                </button>
              ) : (
                <button
                  className="primary"
                  disabled={busy || wait > 0}
                  onClick={() => void act('start')}
                >
                  {wait > 0 ? (
                    <>
                      <Clock />
                      Istirahat · {time(wait)}
                    </>
                  ) : (
                    'Mulai sesi ' + (s.trial + 1)
                  )}
                </button>
              )}
              <button className="ghost" onClick={stop} disabled={busy}>
                Hentikan partisipasi
              </button>
            </>
          )}
          {s && !pending && (
            <button
              className="ghost"
              disabled={busy}
              onClick={() => void act('leave')}
            >
              Keluar dari perangkat
            </button>
          )}
        </div>
      </main>
    </>
  )
}
