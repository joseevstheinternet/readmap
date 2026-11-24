// 브라우저 → /api/library/<endpoint> → 이 함수 → 정보나루
// 인증키는 Cloudflare 환경변수(LIBRARY_AUTH_KEY)에만 둠
import { cached, json } from '../../_shared.js'

const ALLOWED = ['loanItemSrch', 'srchBooks', 'srchDtlList', 'libSrchByBook', 'bookExist', 'recommandList', 'libSrch', 'usageAnalysisList']

export async function onRequestGet(ctx) {
  const { request, params, env } = ctx
  const endpoint = params.endpoint
  if (!ALLOWED.includes(endpoint)) return json({ error: 'not allowed' }, 400)

  const query = new URL(request.url).searchParams
  query.set('authKey', env.LIBRARY_AUTH_KEY || '')
  query.set('format', 'json')

  // 대출 가능 여부는 실시간이라 캐시 안 함, 나머지는 6시간
  const ttl = endpoint === 'bookExist' ? 0 : 6 * 60 * 60
  return cached(request, ctx, ttl, () => fetch(`https://data4library.kr/api/${endpoint}?${query}`))
}
