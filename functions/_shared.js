// Cloudflare Pages Functions 공용: 응답을 Cloudflare 캐시에 저장해서 같은 요청은 외부 API까지 안 감
// 캐시 키는 우리 주소(인증키 없음) 기준
export async function cached(request, ctx, ttlSeconds, fetchUpstream) {
  const cache = caches.default
  const key = new Request(new URL(request.url).toString(), { method: 'GET' })
  if (ttlSeconds > 0) {
    const hit = await cache.match(key)
    if (hit) return hit
  }

  const upstream = await fetchUpstream()
  const response = new Response(await upstream.text(), {
    status: upstream.status,
    headers: { 'content-type': 'application/json; charset=utf-8' },
  })
  if (upstream.ok && ttlSeconds > 0) {
    response.headers.set('cache-control', `public, s-maxage=${ttlSeconds}`)
    ctx.waitUntil(cache.put(key, response.clone()))
  }
  return response
}

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
