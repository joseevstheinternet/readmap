import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// dev·preview: /api/cover?url= 를 Node에서 대신 받아 CORS 허용해서 넘김 (배포에선 functions/api/cover.js)
function coverProxy() {
  const handler = async (req, res) => {
    try {
      const target = new URL(req.url, 'http://x').searchParams.get('url') || ''
      const upstream = await fetch(target)
      const type = upstream.headers.get('content-type') || ''
      if (!upstream.ok || !type.startsWith('image/')) {
        res.statusCode = 502
        return res.end()
      }
      res.setHeader('content-type', type)
      res.setHeader('access-control-allow-origin', '*')
      res.end(Buffer.from(await upstream.arrayBuffer()))
    } catch {
      res.statusCode = 502
      res.end()
    }
  }
  return {
    name: 'cover-proxy',
    configureServer(server) {
      server.middlewares.use('/api/cover', handler)
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/cover', handler)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    base: '/', // 하위 주소(/book/...)에서도 파일 경로가 맞게 절대 경로
    plugins: [react(), coverProxy()],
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
