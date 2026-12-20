import 'fake-indexeddb/auto'
import { it, expect } from 'vitest'
import { service } from '../server/service'
import { emulator } from '../server/local'
import { fresh } from '../src/core/experiment'
import { csv, get, put, remove, scan } from '../src/data/store'
import { replay } from '../src/core/engine'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
it('IndexedDB bertahan, ubah, hapus, dan ekspor karakter khusus', async () => {
  await put('test:1', { x: 1 })
  await put('test:1', { x: 2 })
  expect(await get('test:1')).toEqual({ x: 2 })
  expect(await scan('test:')).toHaveLength(1)
  await remove('test:1')
  expect(await get('test:1')).toBeUndefined()
  expect(csv([{ a: '  =1+1', b: '"test"', c: -5 }])).toContain(
    `"'  =1+1","""test""","-5"`,
  )
})
it('proteksi formula pada Google Sheets', () => {
  const safe = runInNewContext(
    readFileSync('apps-script/Code.gs', 'utf8') + ';safe_',
  )
  for (const x of ['=SUM(A1)', '+1', '-2', '@abc', '  =1', '\t=123'])
    expect(safe(x)[0]).toBe("'")
  expect(safe(-1)).toBe(-1)
})
it('autentikasi server dan validasi akses', async () => {
  const app = service(emulator(), {
    local: false,
    password: 'p'.repeat(24),
    secret: 's'.repeat(40),
  })
  await expect(app({ op: 'list' })).rejects.toThrow('ADMIN')
  await expect(app({ op: 'login', password: 'wrong' })).rejects.toThrow()
  await expect(app({ op: 'submit' })).rejects.toThrow('TOKEN')
  const r = await app({ op: 'login', password: 'p'.repeat(24) })
  expect(r.setCookie).toContain('HttpOnly')
  expect(r.setCookie).toContain('Secure')
  expect((await app({ op: 'who' }, r.setCookie)).data.admin).toBe(true)
  expect(
    (await app({ op: 'who' }, r.setCookie.replace('.ok.', '.aa.'))).data.admin,
  ).toBe(false)
})
async function setup() {
  let now = Date.now()
  const app = service(
    emulator(undefined, () => now),
    { local: true, password: '', secret: 'local' },
  )
  const admin = (await app({ op: 'login' })).setCookie,
    p = fresh(),
    key = p.configId + ':pilot'
  const call = async (op: string, b: any = {}, cookie = admin) =>
    (await app({ op, ...b }, cookie)).data
  expect((await call('ping')).ok).toBe(true)
  await call('publish', { p, phase: 'pilot', candidates: [] })
  await expect(
    call('publish', {
      p: { ...p, c: { ...p.c, seconds: 90 } },
      phase: 'pilot',
      candidates: [],
    }),
  ).rejects.toThrow('IMMUTABLE')
  const { token } = await call('issue', { key })
  const login = await app({ op: 'redeem', token })
  expect(login.data).not.toHaveProperty('seedId')
  expect(login.data).not.toHaveProperty('order')
  const player = (op: string, b: any = {}) => call(op, b, login.setCookie)
  await expect(player('start')).rejects.toThrow('WAIT')
  const info = {
    age18: true,
    keyboard: true,
    consent: true,
    deviceType: 'laptop',
    experience: 'never',
    frequency: '0',
  }
  await expect(
    player('consent', { info: { ...info, age18: false } }),
  ).rejects.toThrow('INVALID')
  await player('consent', { info })
  await player('train')
  await expect(player('start')).rejects.toThrow('WAIT')
  now += 120000
  return {
    call,
    player,
    key,
    add: (n: number) => {
      now += n
    },
    token,
  }
}
it('integrasi logika Code.gs: latihan, lima sesi, replay, jeda, duplikasi', async () => {
  const { call, player, key, add, token } = await setup()
  for (let i = 1; i <= 5; i++) {
    const { active, seq, rules, trial } = await player('start')
    expect(trial).toBe(i - 1)
    expect((await player('start')).active.id).toBe(active.id)
    const summary = replay(seq, rules, [])
    const payload = { id: active.id, summary, actions: [], focus: [] }
    await expect(
      player('submit', { ...payload, summary: { ...summary, score: 99999 } }),
    ).rejects.toThrow('REPLAY')
    await expect(player('submit', payload)).rejects.toThrow('CLOCK')
    add(300000)
    expect((await player('submit', payload)).saved).toBe(true)
    expect((await player('submit', payload)).duplicate).toBe(true)
    await expect(player('start')).rejects.toThrow('WAIT')
    add(60000)
  }
  expect((await call('redeem', { token })).state).toBe('done')
  const table = await call('list', { key })
  expect(table.rows).toHaveLength(5)
  expect(table.people).toHaveLength(1)
  expect(table.people[0]).not.toHaveProperty('hash')
})
it('gangguan teknis tidak menjadi kekalahan dan dibatasi satu ulangan', async () => {
  const { player, add, call, key } = await setup()
  const first = await player('start')
  await player('interrupt', { id: first.active.id })
  add(60000)
  const retry = await player('start')
  expect(retry.seq).toBe(first.seq)
  expect(retry.active.id).not.toBe(first.active.id)
  expect((await player('interrupt', { id: retry.active.id })).state).toBe(
    'incomplete',
  )
  expect((await call('list', { key })).rows).toHaveLength(0)
})

it('data lokal terpisah, keluar perangkat, dan pencabutan akses', async () => {
  const { player, call, key, token } = await setup()
  const { active } = await player('start')
  expect((await player('who')).participant).toBe(true)
  await player('leave')
  expect((await call('redeem', { token })).active.id).toBe(active.id)
  await player('withdraw')
  await expect(call('redeem', { token })).rejects.toThrow()
  expect((await call('issue', { key })).id).toBe('U02')
  const x = await call('list', { key })
  expect(x.people.map((p: any) => p.slot)).toEqual([0, 0])
  expect(x.people[0].state).toBe('revoked')
})
it('halaman hasil dan potongan teks dalam penyimpanan emulator', async () => {
  const store = emulator(),
    key = 'study:main'
  const long = 'a'.repeat(210000)
  const mock = runInNewContext(
    readFileSync('apps-script/Code.gs', 'utf8') + '; table_',
    {
      SpreadsheetApp: { openById: () => ({ getSheetByName: () => sheet }) },
      PropertiesService: {
        getScriptProperties: () => ({ getProperty: () => '' }),
      },
    },
  )
  const data: any[] = []
  const sheet = {
    getLastRow: () => data.length + 1,
    getRange: (r: number, c: number, n: number) => ({
      setValues: (rows: any[]) => data.push(...rows),
      getValues: () => data.slice(r - 2, r - 2 + n),
    }),
  }
  const table = mock('Human Results')
  for (let i = 0; i < 10; i++) table.put('item' + i, { key, i, long })
  expect(table.page(0, 6).next).toBe(6)
  expect(table.page(6, 6).rows[3].long).toBe(long)
  expect(table.page(6, 6).next).toBe(null)
  expect((await store({ op: 'list', key })).rows).toHaveLength(0)
})
it('server menolak kandidat dengan validasi atau bobot akhir yang tidak sesuai', async () => {
  const { call } = await setup()
  const p = {
    ...fresh(),
    locked: true,
    final: [-0.2, 0.8, -0.6, -0.9],
    weightId: 'test',
  }
  const candidates = [1, 2, 3].map((run) => ({
    run,
    fitness: 100,
    validation: 100,
    scores: Array(20).fill(100),
    weights: p.final,
  }))
  await expect(
    call('publish', {
      phase: 'main',
      p: { ...p, final: [0, 1, 0, 0] },
      candidates,
    }),
  ).rejects.toThrow()
  expect((await call('publish', { phase: 'main', p, candidates })).ok).toBe(
    true,
  )
  const clone = { ...fresh(), locked: true, final: p.final, weightId: 'test' }
  candidates[2].validation = 200
  await expect(
    call('publish', { phase: 'main', p: clone, candidates }),
  ).rejects.toThrow()
})
