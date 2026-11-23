// prod: 브라우저 → /api/library/<endpoint> → 이 함수 → 정보나루
// 인증키는 Netlify 환경변수(LIBRARY_AUTH_KEY)에만 둠
const ALLOWED = ['loanItemSrch', 'srchBooks', 'srchDtlList', 'libSrchByBook', 'bookExist', 'recommandList']

export default async (req, context) => {
  const { endpoint } = context.params
  if (!ALLOWED.includes(endpoint)) {
    return new Response(JSON.stringify({ error: 'not allowed' }), { status: 400 })
  }

  const params = new URL(req.url).searchParams
  params.set('authKey', process.env.LIBRARY_AUTH_KEY || '')
  params.set('format', 'json')

  const res = await fetch(`http://data4library.kr/api/${endpoint}?${params}`)
  return new Response(await res.text(), {
    status: res.status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
}

export const config = { path: '/api/library/:endpoint' }
