import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  Download,
  Gamepad2,
  KeyRound,
  Monitor,
  Play,
  Timer,
  Check,
  Keyboard,
  ShieldCheck,
} from 'lucide-react'
import { study } from '../study'
import { download } from '../data/store'
export function Logo() {
  return (
    <Link className="logo" to="/">
      <svg viewBox="0 0 38 38" width="36">
        <rect x="1" y="1" rx="4" width="16" height="16" fill="#6954e9" />
        <rect x="1" y="21" rx="4" width="16" height="16" fill="#34278b" />
        <rect x="21" y="21" rx="4" width="16" height="16" fill="#9584ff" />
        <rect x="24" y="3" rx="3" width="10" height="10" fill="#ef8267" />
      </svg>
      Tetris Research Lab
    </Link>
  )
}
export function Header() {
  return (
    <header>
      <div className="wrap flex items-center justify-between">
        <Logo />
        <nav className="flex gap-5 items-center">
          <Link className="desktop" to="/play">
            Playground
          </Link>
          <Link className="subtle" to="/lab">
            <KeyRound size={15} /> Peneliti
          </Link>
        </nav>
      </div>
    </header>
  )
}
export function Exports({ data, name }: { data: any[]; name: string }) {
  return (
    <div className="row">
      <button
        className="subtle"
        disabled={!data.length}
        onClick={() => download(name + '.csv', data)}
      >
        <Download /> CSV
      </button>
      <button
        className="subtle"
        disabled={!data.length}
        onClick={() => download(name + '.json', data)}
      >
        <Download /> JSON
      </button>
    </div>
  )
}
export function Empty({ text = 'Belum ada data untuk tahap ini.' }) {
  return <div className="empty">{text}</div>
}
export function time(seconds: number) {
  return [Math.floor(seconds / 60), Math.floor(seconds % 60)]
    .map((x) => String(x).padStart(2, '0'))
    .join(':')
}
export const fmt = (n?: number | null) =>
  n == null ? '—' : n.toLocaleString('id-ID', { maximumFractionDigits: 3 })
function Sculpture() {
  const palette = [
    ['#9988ff', '#7161e9', '#5041bb'],
    ['#85ddcb', '#4cc7aa', '#28967f'],
    ['#ffb080', '#ff8857', '#d46139'],
    ['#e2e1ff', '#c7c2fb', '#a3a1dd'],
  ]
  const blocks = [
    [0, 0, 0, 3],
    [1, 0, 0, 3],
    [2, 0, 0, 1],
    [3, 0, 0, 1],
    [0, 1, 0, 0],
    [1, 1, 0, 0],
    [2, 1, 0, 1],
    [3, 1, 0, 1],
    [0, 2, 0, 0],
    [1, 2, 0, 2],
    [2, 2, 0, 2],
    [3, 2, 0, 2],
    [0, 3, 0, 0],
    [1, 3, 0, 3],
    [2, 3, 0, 2],
    [0, 0, 1, 3],
    [1, 0, 1, 3],
    [2, 0, 1, 1],
    [0, 1, 1, 0],
    [2, 1, 1, 1],
    [0, 2, 1, 0],
    [1, 2, 1, 0],
    [0, 0, 2, 3],
    [1, 0, 2, 3],
    [0, 1, 2, 0],
    [2, 0, 3.8, 2],
    [2, 1, 3.8, 2],
    [3, 1, 3.8, 2],
    [2, 1, 4.8, 2],
  ]
  return (
    <svg
      viewBox="0 -26 500 486"
      className="sculpt"
      aria-label="Ilustrasi susunan modul penelitian"
    >
      <defs>
        <pattern id="grid" width="92" height="50" patternUnits="userSpaceOnUse">
          <path
            d="M0 0L92 50M0 50L92 0"
            fill="none"
            stroke="#b4b2d3"
            strokeOpacity=".46"
          />
        </pattern>
        <radialGradient id="fade">
          <stop offset="0.1" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id="m">
          <ellipse cx="250" cy="310" rx="310" ry="165" fill="url(#fade)" />
        </mask>
      </defs>
      <rect width="500" height="460" fill="url(#grid)" mask="url(#m)" />
      <path d="M65 313L250 212L436 313L250 414Z" fill="#c7c3fc" opacity=".32" />
      <path
        d="M84 231L14 193M371 99L455 54M338 356L453 418"
        stroke="#9694b2"
        strokeDasharray="4 5"
        strokeWidth="1.5"
      />
      {blocks
        .sort((a, b) => a[0] + a[1] + a[2] - (b[0] + b[1] + b[2]))
        .map(([x, y, z, k], i) => {
          const c = palette[k]
          return (
            <g
              key={i}
              transform={
                'translate(' +
                (250 + 46 * (x - y)) +
                ',' +
                (176 + 25 * (x + y) - 50 * z) +
                ')'
              }
              strokeLinejoin="round"
              strokeWidth="1.3"
              stroke="#ffffff88"
            >
              <path fill={c[1]} d="M-45 0L0 24L0 73L-45 49Z" />
              <path fill={c[2]} d="M45 0L0 24L0 73L45 49Z" />
              <path fill={c[0]} d="M0 -24L45 0L0 24L-45 0Z" />
            </g>
          )
        })}
      {[
        [40, 161],
        [451, 110],
        [103, 382],
        [417, 317],
        [159, 71],
      ].map(([x, y], i) => (
        <path
          key={i}
          d={'M' + x + ' ' + y + 'h12m-6 -6v12'}
          stroke="#766cb5"
          strokeWidth="2"
        />
      ))}
    </svg>
  )
}
export function Home() {
  return (
    <>
      <Header />
      <main className="wrap pb-12">
        <section className="hero">
          <div className="copy">
            <div className="eyebrow">
              <span className="dot" /> Studi komparatif · Informatika
            </div>
            <h1>
              Manusia dan bot.
              <br />
              <em>Satu tantangan.</em>
            </h1>
            <p>
              Bagaimana skor pemain manusia dibandingkan dengan skor dua bot
              heuristik? Ikuti lima sesi permainan untuk membantu penelitian
              ini.
            </p>
            <div className="row gap-3">
              <Link className="primary" to="/join">
                Ikuti pengujian <ArrowUpRight />
              </Link>
              <Link className="subtle" to="/play">
                <Gamepad2 /> Bermain bebas
              </Link>
            </div>
            <div className="row hints">
              <span>
                <Timer /> 35–40 menit
              </span>
              <span>
                <Keyboard /> Komputer & keyboard
              </span>
            </div>
          </div>
          <div className="art">
            <Sculpture />
          </div>
        </section>
        <section className="steps">
          <div className="eyebrow">Panduan peserta</div>
          <h2>Tiga langkah untuk berpartisipasi</h2>
          <div className="three">
            {[
              [
                KeyRound,
                'Gunakan undangan',
                'Masukkan kode dari peneliti, baca persetujuan, lalu isi profil singkat.',
              ],
              [
                Monitor,
                'Latihan dua menit',
                'Kenali kontrol permainan. Skor latihan tidak masuk ke data pengujian.',
              ],
              [
                Play,
                'Mainkan lima sesi',
                'Istirahat satu menit antarsesi. Tunggu konfirmasi penyimpanan setiap hasil.',
              ],
            ].map(([Icon, t, d]: any, i) => (
              <article className="card" key={i}>
                <div className="flex justify-between items-center">
                  <i>
                    <Icon />
                  </i>
                  <b className="num">0{i + 1}</b>
                </div>
                <h3>{t}</h3>
                <p>{d}</p>
              </article>
            ))}
          </div>
        </section>
        <section className="about">
          <ShieldCheck />
          <div>
            <h3>{study.title}</h3>
            <p>
              {study.researcher} · {study.university}{' '}
              {study.contact && ' · ' + study.contact}
            </p>
          </div>
        </section>
      </main>
    </>
  )
}
