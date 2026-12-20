const DB = 'trl-v1'
let db: Promise<IDBDatabase> | undefined
function open() {
  if (!db)
    db = new Promise((ok, no) => {
      const req = indexedDB.open(DB, 1)
      req.onupgradeneeded = () => req.result.createObjectStore('storage')
      req.onsuccess = () => ok(req.result)
      req.onerror = () => no(req.error)
    })
  return db
}
async function txn<T>(write: boolean, fn: (os: IDBObjectStore) => IDBRequest) {
  const connection = await open()
  return new Promise<T>((ok, no) => {
    const t = connection.transaction(
      'storage',
      write ? 'readwrite' : 'readonly',
    )
    const request = fn(t.objectStore('storage'))
    t.oncomplete = () => ok(request.result)
    t.onabort = () => no(t.error || Error('IndexedDB tidak tersedia'))
    t.onerror = () => no(t.error)
  })
}
export const get = <T>(key: string) =>
  txn<T | undefined>(false, (s) => s.get(key))
export const put = (key: string, value: unknown) =>
  txn(true, (s) => s.put(value, key))
export const remove = (key: string) => txn(true, (s) => s.delete(key))
export const scan = <T>(prefix: string) =>
  txn<T[]>(false, (s) => s.getAll(IDBKeyRange.bound(prefix, prefix + '\uffff')))
export function csv(rows: Record<string, any>[]) {
  const columns = Array.from(new Set(rows.flatMap((row) => Object.keys(row))))
  const cell = (a: any) => {
    let v =
      typeof a === 'object' && a !== null ? JSON.stringify(a) : String(a ?? '')
    if (typeof a !== 'number' && /^[\s\x00-\x1f]*[+\-=@]/.test(v)) v = "'" + v
    return '"' + v.replaceAll('"', '""') + '"'
  }
  return (
    '\ufeff' +
    [
      columns.map(cell).join(','),
      ...rows.map((row) => columns.map((k) => cell(row[k])).join(',')),
    ].join('\r\n')
  )
}
export function download(name: string, data: any) {
  const ext = name.endsWith('.csv'),
    nd = name.endsWith('.ndjson')
  const content = ext
    ? csv(data)
    : nd
      ? data.map((entry: unknown) => JSON.stringify(entry)).join('\n') + '\n'
      : JSON.stringify(data, null, 2)
  const url = URL.createObjectURL(
    new Blob([content], {
      type: ext
        ? 'text/csv;charset=utf-8'
        : nd
          ? 'application/x-ndjson'
          : 'application/json',
    }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}
export async function api<T = any>(
  op: string,
  body: Record<string, unknown> = {},
): Promise<T> {
  const res = await fetch('/api/lab', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-TRL': '1' },
    credentials: 'same-origin',
    body: JSON.stringify({ ...body, op }),
    signal: AbortSignal.timeout(50000),
  })
  if (!res.headers.get('content-type')?.includes('application/json'))
    throw Error('API tidak dapat dihubungi.')
  const j = await res.json()
  if (!res.ok || j.error) throw Error(j.error || 'Pengiriman gagal')
  return j.data
}
export const error = (e: unknown) =>
  e instanceof Error ? e.message : String(e)
