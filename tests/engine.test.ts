import { it, expect, describe } from 'vitest'
import {
  type Action,
  empty,
  game,
  merge,
  shapes,
  tick,
  replay,
  result,
} from '../src/core/engine'
import { Human } from '../src/core/human'
import { choose, play, better } from '../src/core/bot'
import { baseline, defaults } from '../src/core/config'
import { fixtures, checks } from '../src/core/validation'
import {
  bag,
  MT,
  assignments,
  generate,
  verifySeeds,
  sizes,
} from '../src/core/random'
const seq = 'I'.repeat(150)
describe('Mekanika Bab III', () => {
  it('7 bentuk terdiri atas empat sel dan orientasi unik', () => {
    expect(Object.keys(shapes).sort().join('')).toBe('IJLOSTZ')
    expect(Object.values(shapes).map((arr) => arr.length)).toEqual([
      2, 4, 4, 1, 2, 4, 2,
    ])
    for (const arr of Object.values(shapes))
      for (const s of arr)
        expect(
          s.rows
            .map((x) => x.toString(2))
            .join('')
            .replaceAll('0', ''),
        ).toHaveLength(4)
  })
  it('tidak memakai wall kick atau menabrak tumpukan', () => {
    const g = game(seq)
    tick(g, 'rotate')
    for (let i = 0; i < 8; i++) tick(g, 'right')
    expect(g.pose.x).toBe(9)
    tick(g, 'rotate')
    expect(g.pose.r).toBe(1)
    g.board[2] = 256
    tick(g, 'left')
    expect(g.pose.x).toBe(9)
  })
  it('satu masukan per interval dan gravitasi setelah masukan', () => {
    const human = new Human(game(seq))
    human.press('left')
    human.press('right')
    human.advance(49)
    expect(human.log).toEqual([])
    human.advance(50)
    expect(human.log).toEqual([[50, 'left']])
    human.advance(950)
    expect(human.g.pose.y).toBe(0)
    human.press('down')
    human.advance(1000)
    expect(human.g.pose.y).toBe(2)
  })
  it('keping aktif belum dihitung, turun tertahan mengunci tanpa bonus', () => {
    const g = game(seq)
    g.pose.y = 19
    expect(g.count).toBe(0)
    tick(g, 'down')
    expect([g.count, g.score]).toEqual([1, 0])
  })
  it.each([0, 1, 2, 3, 4])('hapus %i baris sekaligus', (n) => {
    const g = game(seq)
    g.board.fill(1022, 20 - n)
    g.pose = { x: 0, y: 0, r: 1 }
    tick(g, 'drop')
    expect([g.score, g.lines]).toEqual([[0, 100, 300, 500, 800][n], n])
  })
  it('game_over saat spawn terhalang', () => {
    const g = game('O'.repeat(150))
    for (let i = 0; i < 10; i++) tick(g, 'drop')
    expect([g.end, g.count]).toEqual(['game_over', 10])
  })
  it('keping ke-150 dihitung dengan poin, sebelum spawn berikutnya', () => {
    const g = game(seq)
    g.count = 149
    g.board[19] = 1022
    g.pose = { x: 0, y: 0, r: 1 }
    g.time = 299900
    tick(g, 'drop')
    expect([g.count, g.score, g.time, g.end]).toEqual([
      150,
      100,
      299950,
      'tetromino_limit',
    ])
  })
  it('batas waktu diprioritaskan', () => {
    const g = game(seq)
    g.count = 149
    g.time = 299950
    tick(g, 'drop')
    expect([g.count, g.end]).toEqual([149, 'time_limit'])
  })
})
describe('Fitur dan keputusan', () => {
  it('P Q R, papan dibentuk dengan 12 sel, bukan data hasil', () => {
    const values = fixtures()
    expect(values.map((a) => a.f)).toEqual([
      [6, 1, 0, 4],
      [16, 0, 0, 2],
      [17, 0, 1, 2],
    ])
    for (const [i, p] of values.entries()) {
      const [A, L, H] = p.f
      expect(A - H).toBe(12 + 4 - 10 * L)
      expect(p.value).toBeCloseTo([-2.8, -3, -3.6][i])
    }
  })
  it('prioritas seri: panjang, rotasi, kolom', () => {
    const p = choose(game(seq), [0, 0, 0, 0])!
    expect(p.commands).toEqual(['drop'])
    expect(better({ ...p, x: 1 }, p)).toBe(true)
    expect(better({ ...p, rotations: 1, x: 1 }, p)).toBe(false)
  })
  it('semua kandidat terpilih direalisasikan oleh mesin', () => {
    const g = game(bag(99))
    while (!g.end) {
      const p = choose(g, baseline)!
      for (const a of p.commands) tick(g, a)
      expect(g.history!.at(-1)).toMatchObject({
        x: p.x,
        y: p.y,
        r: p.r,
        features: p.features,
      })
    }
  })
  it('mode visual melalui antrean dan headless identik', () => {
    const s = bag(793),
      a = play(s, defaults, baseline),
      h = new Human(game(s))
    for (const [t, m] of a.actions) {
      h.advance(t - 50)
      h.press(m)
      h.advance(t)
    }
    h.advance(300000)
    expect(result(h.g)).toEqual(replay(s, defaults, a.actions))
    expect(h.g.history).toEqual(a.locks)
  })
  it('menolak jejak dengan interval atau perintah ganda', () => {
    expect(() => replay(seq, defaults, [[10, 'left']])).toThrow()
    expect(() =>
      replay(seq, defaults, [
        [50, 'drop'],
        [50, 'right'],
      ]),
    ).toThrow()
    expect(() => replay(seq, defaults, [[50, 'jump' as Action]])).toThrow()
  })
})
describe('Identitas urutan', () => {
  it('vektor pembanding MT19937', () => {
    const mt = new MT(5489)
    expect(Array.from({ length: 4 }, () => mt.next())).toEqual([
      3499211612, 581869302, 3890346734, 3586334585,
    ])
  })
  it('22 kantong deterministik', () => {
    const s = bag(98765)
    expect(s).toHaveLength(154)
    expect(s).toBe(bag(98765))
    expect(s).not.toBe(bag(98766))
    for (let i = 0; i < 154; i += 7)
      expect(new Set(s.slice(i, i + 7)).size).toBe(7)
  })
  it('163 seed sesuai fase dan semua pemeriksaan UI', () => {
    const s = generate()
    verifySeeds(s)
    expect(checks(s).every((k) => k.pass)).toBe(true)
    for (const [k, v] of Object.entries(sizes))
      expect(s.filter((a) => a.pool === k)).toHaveLength(v)
    s[0].seed = s[1].seed
    expect(() => verifySeeds(s)).toThrow()
  })
  it('Williams seimbang posisi dan pasangan', () => {
    const a = assignments(41)
    expect(a).toEqual(assignments(41))
    for (const x of 'ABCDE') {
      for (let i = 0; i < 5; i++)
        expect(a.filter((p) => p[i] === x)).toHaveLength(4)
      for (const y of 'ABCDE')
        if (y !== x) expect(a.filter((p) => p.includes(x + y))).toHaveLength(4)
    }
  })
})
