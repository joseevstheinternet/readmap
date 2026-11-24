// Cloudflare Pages Functions 공용: 응답을 Cloudflare 캐시에 저장해서 같은 요청은 외부 API까지 안 감
// 캐시 키는 우리 주소(인증키 없음) 기준. CACHE_VERSION을 올리면 예전 캐시는 안 씀
const CACHE_VERSION = '2'
export async function cached(request, ctx, ttlSeconds, fetchUpstream) {
  const cache = caches.default
  const url = new URL(request.url)
  url.searchParams.set('_cv', CACHE_VERSION)
  const key = new Request(url.toString(), { method: 'GET' })
  if (ttlSeconds > 0) {
    const hit = await cache.match(key)
    if (hit) return hit
  }

  const upstream = await fetchUpstream()
  const body = await upstream.text()
  // 빈 응답이나 JSON이 아닌 응답은 오류로 돌려주고 캐시하지 않음
  let valid = upstream.ok && body.trim().length > 0
  if (valid) {
    try {
      JSON.parse(body)
    } catch {
      valid = false
    }
  }
  if (!valid) return json({ error: 'upstream', status: upstream.status }, 502)

  const response = new Response(body, {
    status: upstream.status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
  if (ttlSeconds > 0) {
    response.headers.set('cache-control', `public, s-maxage=${ttlSeconds}`)
    ctx.waitUntil(cache.put(key, response.clone()))
  }
  return response
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
