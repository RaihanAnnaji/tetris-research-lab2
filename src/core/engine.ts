import type { Rules } from './config.js'
import { settings } from './config.js'
export type Action = 'left' | 'right' | 'rotate' | 'down' | 'drop'
export const actions: Action[] = ['left', 'right', 'rotate', 'down', 'drop']
export type Input = [number, Action]
export type End = 'game_over' | 'tetromino_limit' | 'time_limit'
export const scores = [0, 100, 300, 500, 800]
export type Board = number[] // indeks 0 paling atas. Bit 0 kolom paling kiri.
export const empty = () => Array<number>(20).fill(0)
export type Shape = { w: number; h: number; rows: number[] }
function rotate(s: Shape): Shape {
  const rows = Array<number>(s.w).fill(0)
  for (let y = 0; y < s.h; y++)
    for (let x = 0; x < s.w; x++)
      if (s.rows[y] & (1 << x)) rows[x] |= 1 << (s.h - 1 - y)
  return { w: s.h, h: s.w, rows }
}
function rotations(rows: number[]) {
  const a = [{ rows, w: Math.max(...rows).toString(2).length, h: rows.length }]
  for (let i = 1; i < 4; i++) {
    const next = rotate(a[i - 1])
    if (next.rows.toString() === a[0].rows.toString()) break
    a.push(next)
  }
  return a
}
export const shapes: Record<string, Shape[]> = {
  I: rotations([15]),
  J: rotations([1, 7]),
  L: rotations([4, 7]),
  O: rotations([3, 3]),
  S: rotations([6, 3]),
  T: rotations([2, 7]),
  Z: rotations([3, 6]),
}
export type Pose = { x: number; y: number; r: number }
export function fits(board: Board, s: Shape, x: number, y: number) {
  if (x < 0 || x + s.w > 10 || y < 0 || y + s.h > 20) return false
  for (let j = 0; j < s.h; j++)
    if (board[y + j] & (s.rows[j] << x)) return false
  return true
}
export function fall(board: Board, s: Shape, x: number, y: number) {
  while (fits(board, s, x, y + 1)) y++
  return y
}
export function merge(board: Board, s: Shape, x: number, y: number) {
  for (let j = 0; j < s.h; j++) board[y + j] |= s.rows[j] << x
  // Sejajarkan ke dasar setelah menghitung baris penuh.
  let dst = 19
  for (let src = 19; src >= 0; src--)
    if (board[src] !== 1023) board[dst--] = board[src]
  const lines = dst + 1
  while (dst >= 0) board[dst--] = 0
  return lines
}
export function measure(b: Board, lines: number) {
  let A = 0,
    H = 0,
    B = 0,
    prev = 0
  for (let col = 0; col < 10; col++) {
    const bit = 1 << col
    let y = 0
    while (y < 20 && !(b[y] & bit)) y++
    const h = 20 - y
    A += h
    if (col) B += Math.abs(prev - h)
    prev = h
    for (; y < 20; y++) if (!(b[y] & bit)) H++
  }
  return [A, lines, H, B]
}
export type Lock = {
  t: number
  piece: string
  x: number
  y: number
  r: number
  lines: number
  score: number
  features: number[]
  board: string
}
export type Game = {
  board: Board
  seq: string
  c: Rules
  pose: Pose
  age: number
  time: number
  score: number
  lines: number
  lastClear: number
  count: number
  end: End | null
  history: Lock[] | null
}
function spawn(name: string) {
  return { x: Math.floor((10 - shapes[name][0].w) / 2), y: 0, r: 0 }
}
export function game(seq: string, c: Rules = settings, audit = true): Game {
  if (seq.length < c.limit || /[^IJLOSTZ]/.test(seq))
    throw Error('Urutan keping tidak valid.')
  return {
    seq,
    c,
    board: empty(),
    pose: spawn(seq[0]),
    age: 0,
    time: 0,
    score: 0,
    lines: 0,
    lastClear: 0,
    count: 0,
    end: null,
    history: audit ? [] : null,
  }
}
// Gerak legal dipakai bersama oleh pencarian bot dan eksekusi aktual.
export function shift(b: Board, arr: Shape[], p: Pose, a: Action) {
  const r = a === 'rotate' ? (p.r + 1) % arr.length : p.r
  const x = p.x + (a === 'left' ? -1 : a === 'right' ? 1 : 0),
    y = p.y + (a === 'down' ? 1 : 0)
  if (!fits(b, arr[r], x, y)) return false
  p.x = x
  p.y = y
  p.r = r
  return true
}
export function tick(g: Game, a?: Action) {
  if (g.end) return
  const { board: b, c, pose: p } = g
  g.time += c.tick
  g.age += c.tick
  if (g.time >= c.seconds * 1000) {
    g.end = 'time_limit'
    return
  }
  const piece = g.seq[g.count],
    arr = shapes[piece]
  let lock = false
  if (a === 'drop') {
    p.y = fall(b, arr[p.r], p.x, p.y)
    lock = true
  } else if (a) lock = !shift(b, arr, p, a) && a === 'down'
  if (!lock && g.age % c.gravity === 0) lock = !shift(b, arr, p, 'down')
  if (!lock) return
  const lines = merge(b, arr[p.r], p.x, p.y)
  g.count++
  g.lastClear = lines
  g.lines += lines
  g.score += scores[lines]
  if (g.history)
    g.history.push({
      t: g.time,
      piece,
      ...p,
      lines,
      score: g.score,
      features: measure(b, lines),
      board: b.map((n) => n.toString(36)).join('.'),
    })
  if (g.count === c.limit) {
    g.end = 'tetromino_limit'
    return
  }
  g.age = 0
  const next = g.seq[g.count]
  g.pose = spawn(next)
  if (!fits(b, shapes[next][0], g.pose.x, 0)) g.end = 'game_over'
}
export function result(g: Game) {
  if (!g.end) throw Error('Sesi belum selesai.')
  return {
    score: g.score,
    lineClear: g.lines,
    tetrominoCount: g.count,
    survivalTime: g.time / 1000,
    endStatus: g.end,
    board: g.board,
    features: measure(g.board, g.lastClear),
    locks: g.history ?? [],
  }
}
export function replay(seq: string, c: Rules, inputs: Input[]) {
  const g = game(seq, c)
  if (!Array.isArray(inputs) || inputs.length > (c.seconds * 1000) / c.tick)
    throw Error('Log tindakan tidak valid.')
  let i = 0
  while (!g.end) {
    const item = inputs[i]
    let a: Action | undefined
    if (item !== undefined) {
      if (
        !Array.isArray(item) ||
        item.length !== 2 ||
        !Number.isInteger(item[0]) ||
        item[0] <= g.time ||
        item[0] % c.tick ||
        item[0] >= c.seconds * 1000 ||
        !actions.includes(item[1])
      )
        throw Error('Waktu atau tindakan tidak valid.')
      if (item[0] === g.time + c.tick) {
        a = item[1]
        i++
      }
    }
    tick(g, a)
  }
  if (i !== inputs.length) throw Error('Tindakan melewati akhir sesi.')
  return result(g)
}
