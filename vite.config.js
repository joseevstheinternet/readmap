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
        // dev: /api/aladin?isbn= → 알라딘 ItemLookUp (TTB 키 붙임). 배포에선 netlify/functions/aladin.mjs
        '/api/aladin': {
          target: 'http://www.aladin.co.kr',
          changeOrigin: true,
          rewrite: (path) => {
            const isbn = new URLSearchParams(path.split('?')[1] || '').get('isbn') || ''
            const params = new URLSearchParams({
              ttbkey: env.ALADIN_TTB_KEY || '',
              itemIdType: isbn.length === 13 ? 'ISBN13' : 'ISBN',
              ItemId: isbn,
              output: 'js',
              Version: '20131101',
            })
            return `/ttb/api/ItemLookUp.aspx?${params}`
          },
        },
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
