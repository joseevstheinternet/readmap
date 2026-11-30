// 모든 /api 요청에 CORS 헤더 붙임
// 앱(Capacitor) 화면은 https://localhost(Android), capacitor://localhost(iOS)에서 열려서 서버와 도메인이 다름
// 허용 목록에 있는 출처만 통과, 웹(같은 도메인)은 그대로
const ALLOWED = new Set(['https://localhost', 'capacitor://localhost', 'http://localhost'])

const corsHeaders = (origin) => ({
  'Access-Control-Allow-Origin': origin,
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Max-Age': '86400',
  Vary: 'Origin',
})

export async function onRequest(ctx) {
  const origin = ctx.request.headers.get('Origin')
  const allowed = origin && ALLOWED.has(origin)

  // 사전 요청(preflight)은 여기서 바로 응답
  if (ctx.request.method === 'OPTIONS') {
    return new Response(null, { status: allowed ? 204 : 403, headers: allowed ? corsHeaders(origin) : {} })
  }

  const res = await ctx.next()
  if (!allowed) return res
  // 캐시에서 꺼낸 응답은 헤더가 잠겨 있어서 새 응답으로 복사
  const out = new Response(res.body, res)
  for (const [k, v] of Object.entries(corsHeaders(origin))) out.headers.set(k, v)
  return out
}
