import type { IncomingMessage, ServerResponse } from 'node:http'
import { messages, type service } from './service.js'
export function adapter(call: ReturnType<typeof service>) {
  return async (
    req: IncomingMessage & { body?: unknown },
    res: ServerResponse,
  ) => {
    res.setHeader('Content-Type', 'application/json')
    res.setHeader('Cache-Control', 'private, no-store')
    try {
      const origin = req.headers.origin
      if (
        req.method !== 'POST' ||
        req.headers['x-trl'] !== '1' ||
        !req.headers['content-type']?.startsWith('application/json') ||
        (origin && new URL(origin).host !== req.headers.host)
      )
        throw Error('DENIED')
      let b = req.body
      if (b === undefined) {
        const chunks = []
        let n = 0
        for await (const k of req) {
          n += k.length
          if (n > 3000000) throw Error('INVALID')
          chunks.push(k)
        }
        b = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      }
      if (typeof b === 'string') b = JSON.parse(b)
      if (JSON.stringify(b).length > 3000000) throw Error('INVALID')
      const { data, setCookie } = await call(
        b,
        req.headers.cookie,
        String(
          req.headers['x-vercel-forwarded-for'] || req.socket.remoteAddress,
        ),
      )
      if (setCookie) res.setHeader('Set-Cookie', setCookie)
      res.end(JSON.stringify({ data }))
    } catch (e) {
      const k = (e as Error).message
      res.statusCode = ['TOKEN', 'ADMIN', 'DENIED'].includes(k)
        ? 403
        : k === 'RATE'
          ? 429
          : k in messages
            ? 400
            : 503
      res.end(
        JSON.stringify({
          error: Object.hasOwn(messages, k)
            ? messages[k]
            : 'Permintaan belum diproses. Periksa koneksi, log tindakan, dan penyimpanan.',
        }),
      )
    }
  }
}
