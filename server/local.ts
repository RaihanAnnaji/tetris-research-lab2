// Emulator lokal bagi Code.gs. Modul ini tidak dimuat di Vercel.
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
type Cell = string | number
export function emulator(file?: string, clock = () => Date.now()) {
  const rows: Record<string, Cell[][]> =
    file && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}
  function sheet(name: string) {
    const data = rows[name]
    return {
      getLastRow: () => data.length,
      appendRow: (a: Cell[]) => data.push(a),
      setFrozenRows: () => {},
      getRange: (r: number, c: number, h: number, w: number) => ({
        getValues: () =>
          data.slice(r - 1, r - 1 + h).map((a) => a.slice(c - 1, c - 1 + w)),
        setValues: (matrix: Cell[][]) =>
          matrix.forEach((a, i) => {
            data[r - 1 + i] = a
          }),
      }),
    }
  }
  const book = {
    getSheetByName: (n: string) => (rows[n] ? sheet(n) : null),
    insertSheet: (n: string) => {
      rows[n] = []
      return sheet(n)
    },
  }
  const ctx = {
    PropertiesService: {
      getScriptProperties: () => ({ getProperty: () => '' }),
    },
    SpreadsheetApp: { openById: () => book },
    Date: class extends Date {
      static now() {
        return clock()
      }
    },
  }
  const dispatch = runInNewContext(
    readFileSync('apps-script/Code.gs', 'utf8') + '\nsetup(); handle_',
    ctx,
  )
  return async (payload: any) => {
    const value = dispatch(structuredClone(payload))
    if (file) {
      writeFileSync(file + '.tmp', JSON.stringify(rows), { mode: 0o600 })
      renameSync(file + '.tmp', file)
    }
    return structuredClone(value)
  }
}
