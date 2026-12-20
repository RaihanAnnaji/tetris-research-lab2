import { useEffect, useRef, useState } from 'react'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ChevronsDown,
  RotateCw,
  Play,
  Pause,
} from 'lucide-react'
import {
  game,
  result,
  shapes,
  tick,
  type Action,
  type Game,
  type Input,
} from '../core/engine'
import { choose, type Plan } from '../core/bot'
import { controls, Human, type Focus } from '../core/human'
import {
  baseline,
  features,
  settings,
  type Rules,
  type Weights,
} from '../core/config'
import { bag } from '../core/random'
import { Header, time } from './Common'
export const status = {
  game_over: 'Papan penuh',
  tetromino_limit: 'Batas keping',
  time_limit: 'Batas waktu',
}
export function paint(canvas: HTMLCanvasElement, g: Game) {
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#191932'
  ctx.fillRect(0, 0, 400, 800)
  function cell(x: number, y: number, fill: string, solid = false) {
    ctx.beginPath()
    ctx.roundRect(x * 40 + 2, y * 40 + 2, 36, 36, solid ? 7 : 5)
    ctx.fillStyle = fill
    ctx.fill()
    if (solid) {
      ctx.strokeStyle = '#ffffff45'
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.fillStyle = '#ffffff99'
      ctx.fillRect(x * 40 + 15, y * 40 + 19, 10, 2)
    }
  }
  for (let y = 0; y < 20; y++)
    for (let x = 0; x < 10; x++)
      cell(
        x,
        y,
        g.board[y] & (1 << x) ? '#8271f6' : '#262640',
        !!(g.board[y] & (1 << x)),
      )
  if (!g.end) {
    const { x, y, r } = g.pose,
      s = shapes[g.seq[g.count]][r]
    s.rows.forEach((row, i) => {
      for (let j = 0; j < s.w; j++)
        if (row & (1 << j)) cell(x + j, y + i, '#49d9b8', true)
    })
  }
}
export type Outcome = {
  summary: ReturnType<typeof result>
  actions: Input[]
  focus: Focus[]
}
type Props = {
  seq: string
  c: Rules
  weights?: Weights
  touch?: boolean
  inspect?: boolean
  training?: number
  title: string
  onEnd: (r: Outcome) => void
  onStop?: () => void
}
export function Arena({
  seq,
  c,
  weights,
  touch,
  inspect,
  training,
  title,
  onEnd,
  onStop,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    controller = useRef<Human | null>(null)
  const [snap, setSnap] = useState({
    score: 0,
    count: 0,
    lines: 0,
    ms: 0,
    plan: null as Plan | null,
  })
  const [paused, setPaused] = useState(false)
  const stopped = useRef(false),
    onFinish = useRef(onEnd)
  onFinish.current = onEnd
  useEffect(() => {
    let g = game(seq, c),
      human = new Human(g)
    controller.current = human
    let plan: Plan | null = null,
      step = 0
    let start = performance.now(),
      prev = start,
      elapsed = 0,
      raf = 0,
      active = true
    const advance = (now: number) => {
      if (!active) return
      if (stopped.current) {
        prev = now
        return
      }
      if (now - prev > 400) human.flag('lag')
      elapsed += Math.max(0, now - prev)
      prev = now
      if (weights) {
        while (!g.end && g.time + c.tick <= elapsed) {
          if (!plan || step === plan.commands.length) {
            plan = choose(g, weights)
            step = 0
          }
          const move = plan?.commands[step++]
          if (move) human.log.push([g.time + c.tick, move])
          tick(g, move)
        }
      } else human.advance(elapsed)
      if (g.end && training && Date.now() < training) {
        g = game(seq, c)
        human = new Human(g)
        controller.current = human
        elapsed = 0
      }
      if (g.end || (training && Date.now() >= training)) {
        active = false
        if (!g.end) g.end = 'time_limit'
        onFinish.current({
          summary: result(g),
          actions: human.log,
          focus: human.focus,
        })
      }
    }
    let last = -1
    function loop() {
      if (!active || !canvas.current) return
      advance(performance.now())
      if (canvas.current && last !== g.time) {
        last = g.time
        paint(canvas.current, g)
        setSnap({
          score: g.score,
          count: g.count,
          lines: g.lines,
          ms: g.time,
          plan,
        })
      }
      if (active) raf = requestAnimationFrame(loop)
    }
    const key = (e: KeyboardEvent) => {
      if (
        weights ||
        !controls[e.code] ||
        !e.isTrusted ||
        e.altKey ||
        e.metaKey ||
        e.ctrlKey
      )
        return
      e.preventDefault()
      if (!e.repeat && !stopped.current && active) {
        advance(performance.now())
        human.press(controls[e.code])
      }
    }
    const blur = () => human.flag('blur'),
      focus = () => human.flag('focus'),
      visibility = () => human.flag(document.hidden ? 'hidden' : 'visible')
    const warn = (e: BeforeUnloadEvent) => {
      if (active && !touch) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener('beforeunload', warn)
    window.addEventListener('keydown', key)
    window.addEventListener('blur', blur)
    window.addEventListener('focus', focus)
    document.addEventListener('visibilitychange', visibility)
    loop()
    return () => {
      active = false
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', key)
      window.removeEventListener('blur', blur)
      window.removeEventListener('focus', focus)
      window.removeEventListener('beforeunload', warn)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [])
  const touchKeys: [Action, typeof ArrowLeft][] = [
    ['left', ArrowLeft],
    ['rotate', RotateCw],
    ['right', ArrowRight],
    ['down', ArrowDown],
    ['drop', ChevronsDown],
  ]
  return (
    <div className="arena">
      <div className="board">
        <canvas
          ref={canvas}
          width={400}
          height={800}
          aria-label="Papan eksperimen 10 kali 20"
        />
        {paused && <b>Jeda</b>}
      </div>
      <div className="hud">
        <div className="eyebrow">{title}</div>
        <h3>Skor</h3>
        <strong>{snap.score.toLocaleString('id-ID')}</strong>
        <dl>
          {[
            ['Baris', snap.lines],
            ['Keping', snap.count + ' / ' + c.limit],
            [
              training ? 'Sisa latihan' : 'Sisa waktu',
              time(
                training
                  ? Math.max(0, Math.ceil((training - Date.now()) / 1000))
                  : Math.ceil(c.seconds - snap.ms / 1000),
              ),
            ],
          ].map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        {!weights && (
          <div className="keyHelp">
            <p>← → &nbsp; Geser</p>
            <p>↑ / X &nbsp; Putar</p>
            <p>↓ &nbsp; Turun</p>
            <p>Spasi &nbsp; Jatuhkan</p>
          </div>
        )}
        {inspect && snap.plan && (
          <>
            <h3>Target · kolom {snap.plan.x + 1}</h3>
            <small>{snap.plan.commands.join(' · ')}</small>
            <dl>
              {features.map((f, i) => (
                <div key={f}>
                  <dt>{f}</dt>
                  <dd>{snap.plan!.features[i]}</dd>
                </div>
              ))}
              <div>
                <dt>Evaluasi</dt>
                <dd>{snap.plan.value.toFixed(4)}</dd>
              </div>
            </dl>
          </>
        )}
        {touch && (
          <button
            className="subtle"
            onClick={() => {
              stopped.current = !stopped.current
              setPaused(stopped.current)
            }}
          >
            {paused ? <Play /> : <Pause />}
            {paused ? 'Lanjut' : 'Jeda'}
          </button>
        )}
        {onStop && (
          <button className="ghost" onClick={onStop}>
            Hentikan
          </button>
        )}
      </div>
      {touch && !weights && (
        <div className="touch">
          {touchKeys.map(([a, I]) => (
            <button
              className="subtle"
              key={a}
              aria-label={a}
              onPointerDown={(e) => {
                e.preventDefault()
                if (!stopped.current) controller.current?.press(a)
              }}
            >
              <I />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
export default function Playground() {
  const [c, set] = useState(settings),
    [bot, mode] = useState(false),
    [run, setRun] = useState(''),
    [out, finish] = useState<Outcome>()
  const [seed, setSeed] = useState(42)
  return (
    <>
      <Header />
      <main className="wrap narrow">
        <div className="eyebrow">Playground · Di luar dataset</div>
        <h2>Bermain bebas</h2>
        {run ? (
          <Arena
            seq={run}
            c={c}
            weights={bot ? baseline : undefined}
            title={bot ? 'Bot acuan' : 'Pemain'}
            touch
            inspect={bot}
            onStop={() => setRun('')}
            onEnd={(v) => {
              setRun('')
              finish(v)
            }}
          />
        ) : (
          <div className="card stack">
            <div className="row">
              {['Main sendiri', 'Amati bot'].map((t, i) => (
                <button
                  className={bot === !!i ? 'primary' : 'subtle'}
                  key={i}
                  onClick={() => mode(!!i)}
                >
                  {t}
                </button>
              ))}
            </div>
            {out && (
              <p className="notice">
                {status[out.summary.endStatus]} · {out.summary.score} poin ·{' '}
                {out.summary.lineClear} baris · {out.summary.tetrominoCount}{' '}
                keping
              </p>
            )}
            <div className="two">
              <label>
                Seed bebas
                <input
                  type="number"
                  min={0}
                  value={seed}
                  onChange={(e) => setSeed(+e.target.value >>> 0)}
                />
              </label>
              {(
                [
                  ['limit', 'Batas keping', [50, 100, 150, 200]],
                  ['seconds', 'Durasi (detik)', [60, 120, 300, 600]],
                  ['gravity', 'Gravitasi (ms)', [500, 750, 1000, 1500]],
                ] as const
              ).map(([k, t, a]) => (
                <label key={k}>
                  {t}
                  <select
                    value={c[k]}
                    onChange={(e) => set({ ...c, [k]: +e.target.value })}
                  >
                    {a.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <p>
              Susun keping untuk memenuhi baris. Gunakan panah kiri dan kanan
              untuk bergeser, ↑ untuk memutar, ↓ untuk turun, dan spasi untuk
              menjatuhkan keping. Kontrol sentuh tersedia di sini.
            </p>
            <button
              className="primary"
              onClick={() => setRun(bag(seed, c.limit))}
            >
              <Play /> Mulai {bot ? 'simulasi' : 'bermain'}
            </button>
          </div>
        )}
      </main>
    </>
  )
}
