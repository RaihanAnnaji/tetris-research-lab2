import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { existsSync, writeFileSync, readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { service } from './server/service'
import { emulator } from './server/local'
import { adapter } from './server/http'
function local(): Plugin {
  function install({ middlewares }: any) {
    const file = '.trl-secret'
    if (!existsSync(file))
      writeFileSync(file, randomBytes(32).toString('hex'), { mode: 0o600 })
    const handler = adapter(
      service(emulator('.trl-local.json'), {
        local: true,
        password: '',
        secret: readFileSync(file, 'utf8'),
      }),
    )
    middlewares.use('/api/lab', (req: any, res: any) => {
      if (
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(
          req.socket.remoteAddress,
        ) ||
        !/^localhost(:\d+)?$|^127\.0\.0\.1(:\d+)?$/.test(req.headers.host)
      ) {
        res.statusCode = 403
        res.end()
        return
      }
      return handler(req, res)
    })
  }
  return {
    name: 'local-only',
    configureServer: install,
    configurePreviewServer: install,
  }
}
export default defineConfig({
  plugins: [react(), tailwindcss(), local()],
  server: {
    fs: {
      deny: [
        '.env',
        '.env.*',
        '*.{crt,pem}',
        '**/.git/**',
        '**/.trl-*',
        '**/server/**',
        '**/api/**',
        '**/apps-script/**',
      ],
    },
  },
})
