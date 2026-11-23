// prod: 브라우저 → /api/library/<endpoint> → 이 함수 → 정보나루
// 인증키는 Netlify 환경변수(LIBRARY_AUTH_KEY)에만 둠
const ALLOWED = ['loanItemSrch', 'srchBooks', 'srchDtlList', 'libSrchByBook', 'bookExist', 'recommandList', 'libSrch', 'usageAnalysisList']

export default async (req, context) => {
  const { endpoint } = context.params
  if (!ALLOWED.includes(endpoint)) {
    return new Response(JSON.stringify({ error: 'not allowed' }), { status: 400 })
  }

  const params = new URL(req.url).searchParams
  params.set('authKey', process.env.LIBRARY_AUTH_KEY || '')
  params.set('format', 'json')

  const res = await fetch(`http://data4library.kr/api/${endpoint}?${params}`)
  const headers = { 'content-type': 'application/json; charset=utf-8' }
  // 대출 가능 여부 말고는 Netlify CDN에 6시간 캐시 → 다른 사용자도 빠르게 받음
  if (res.ok && endpoint !== 'bookExist') {
    headers['netlify-cdn-cache-control'] = 'public, durable, s-maxage=21600'
  }
  return new Response(await res.text(), { status: res.status, headers })
}

export const config = { path: '/api/library/:endpoint' }
