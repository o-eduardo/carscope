import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const cookie = (env.WEBMOTORS_COOKIE || '').trim()
  const proxyHeaders = { Referer: 'https://www.webmotors.com.br/' }
  if (cookie) {
    proxyHeaders.Cookie = cookie
  }

  return {
    plugins: [react(), tailwindcss()],
    server: {
      watch: {
        // Report/sync do Car Hunter não pode disparar HMR (remonta o app e mata o modal).
        ignored: [
          '**/results/**',
          '**/scripts/**',
          '**/docs/**',
          '**/.venv/**',
          '**/node_modules/**',
        ],
      },
      proxy: {
        // Flagged: conflicts with "the app never calls Webmotors". Retire when Gold exists.
        '/api/webmotors': {
          target: 'https://www.webmotors.com.br',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/webmotors\//, '/api/detail/car/'),
          headers: proxyHeaders,
        },
        '/api/car-hunter': {
          target: 'http://127.0.0.1:8765',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/api\/car-hunter/, '/api'),
          // SSE de progresso: sem timeout/buffering do proxy.
          timeout: 0,
          proxyTimeout: 0,
          configure: (proxy) => {
            proxy.on('proxyRes', (proxyRes, req) => {
              const url = req.url || ''
              if (url.includes('/events')) {
                proxyRes.headers['cache-control'] = 'no-cache, no-transform'
                proxyRes.headers['x-accel-buffering'] = 'no'
                proxyRes.headers['connection'] = 'keep-alive'
              }
            })
          },
        },
      },
    },
  }
})
