import {
  type Game,
  type Pose,
  type Action,
  type Input,
  game,
  shift,
  shapes,
  fall,
  merge,
  measure,
  tick,
  result,
} from './engine.js'
import type { Rules, Weights } from './config.js'
export const evaluate = (f: number[], w: Weights) =>
  f[0] * w[0] + f[1] * w[1] + f[2] * w[2] + f[3] * w[3]
export type Plan = Pose & {
  commands: Action[]
  features: number[]
  value: number
  rotations: number
}
export function better(a: Plan, b: Plan) {
  return a.value !== b.value
    ? a.value > b.value
    : a.commands.length !== b.commands.length
      ? a.commands.length < b.commands.length
      : a.rotations !== b.rotations
        ? a.rotations < b.rotations
        : a.x < b.x
}
type Node = Pose & { path: Action[]; rotations: number }
const moves: Action[] = ['rotate', 'left', 'right']
// BFS lintasan perintah aktif. Kunjungan pertama adalah jalur terpendek ke pose itu.
export function choose(g: Game, w: Weights): Plan | null {
  const arr = shapes[g.seq[g.count]]
  const q: Node[] = [{ ...g.pose, path: [], rotations: 0 }]
  const key = (p: Pose) => p.r * 10 + p.x + p.y * 40
  const seen = new Uint8Array(800)
  seen[key(g.pose)] = 1
  let best: Plan | null = null
  for (let i = 0; i < q.length; i++) {
    const p = q[i],
      dt = (p.path.length + 1) * g.c.tick
    if (g.time + dt >= g.c.seconds * 1000) continue
    const s = arr[p.r],
      y = fall(g.board, s, p.x, p.y)
    const board = g.board.slice(),
      l = merge(board, s, p.x, y)
    const f = measure(board, l),
      value = evaluate(f, w)
    if (!best || value >= best.value) {
      const candidate = {
        x: p.x,
        y,
        r: p.r,
        commands: [...p.path, 'drop'] as Action[],
        features: f,
        value,
        rotations: p.rotations,
      }
      if (!best || better(candidate, best)) best = candidate
    }
    for (const a of moves) {
      const n = { x: p.x, y: p.y, r: p.r }
      if (!shift(g.board, arr, n, a)) continue
      if ((g.age + dt) % g.c.gravity === 0 && !shift(g.board, arr, n, 'down'))
        continue
      if (seen[key(n)]) continue
      seen[key(n)] = 1
      q.push({
        ...n,
        path: [...p.path, a],
        rotations: p.rotations + Number(a === 'rotate'),
      })
    }
  }
  return best
}
export function play(seq: string, c: Rules, w: Weights, audit = true) {
  const g = game(seq, c, audit)
  const actions: Input[] = []
  let slowest = 0
  while (!g.end) {
    const start = audit ? performance.now() : 0
    const plan = choose(g, w)
    if (audit) slowest = Math.max(slowest, performance.now() - start)
    if (!plan) {
      tick(g)
      continue
    }
    for (const a of plan.commands) {
      if (audit) actions.push([g.time + c.tick, a])
      tick(g, a)
    }
  }
  return { ...result(g), actions, slowest }
}
