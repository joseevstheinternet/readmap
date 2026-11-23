import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    base: './',
    plugins: [react()],
    server: {
      // dev: /api/library/<endpoint> → 정보나루 프록시 (authKey 붙임)
      proxy: {
        '/api/library': {
          target: 'http://data4library.kr',
          changeOrigin: true,
          rewrite: (path) => {
            const [pathname, query = ''] = path.split('?')
            const endpoint = pathname.replace('/api/library/', '')
            const params = new URLSearchParams(query)
            params.set('authKey', env.LIBRARY_AUTH_KEY || '')
            params.set('format', 'json')
            return `/api/${endpoint}?${params}`
          },
        },
      },
    },
  }
})
