import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    base: '/', // 하위 주소(/book/...)에서도 파일 경로가 맞게 절대 경로
    plugins: [react()],
    server: {
      // dev: /api/library/<endpoint> → 정보나루 프록시 (authKey 붙임)
      proxy: {
        // dev: /api/seoji?isbn= → 국립중앙도서관 ISBN 서지정보 (인증키 붙임). 배포에선 netlify/functions/seoji.mjs
        '/api/seoji': {
          target: 'https://www.nl.go.kr',
          changeOrigin: true,
          rewrite: (path) => {
            const isbn = new URLSearchParams(path.split('?')[1] || '').get('isbn') || ''
            const params = new URLSearchParams({
              cert_key: env.NL_CERT_KEY || '',
              result_style: 'json',
              page_no: '1',
              page_size: '1',
              isbn,
            })
            return `/seoji/SearchApi.do?${params}`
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
