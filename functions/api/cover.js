// 브라우저 → /api/cover?url=<표지 이미지 주소> → 이 함수 → 표지 이미지
// 표지 서버들이 CORS 헤더를 안 줘서 브라우저 canvas로 색을 못 뽑음 → 우리 주소로 대신 받아 CORS 허용해서 넘김
// 아무 주소나 대신 받는 통로가 되지 않게: http(s)만, 이미지 응답만, 2MB 이하만
import { json } from '../_shared.js'

const MAX_BYTES = 2 * 1024 * 1024
const TTL = 30 * 24 * 60 * 60 // 표지는 잘 안 바뀌니 30일

export async function onRequestGet(ctx) {
  const { request } = ctx
  const target = new URL(request.url).searchParams.get('url') || ''
  let url
  try {
    url = new URL(target)
  } catch {
    return json({ error: 'url 형식 오류' }, 400)
  }
  if (!/^https?:$/.test(url.protocol)) return json({ error: 'http(s)만 가능' }, 400)

  const cache = caches.default
  const key = new Request(new URL(request.url).toString(), { method: 'GET' })
  const hit = await cache.match(key)
  if (hit) return hit

  const upstream = await fetch(url.toString(), { headers: { accept: 'image/*' } })
  const type = upstream.headers.get('content-type') || ''
  if (!upstream.ok || !type.startsWith('image/')) return json({ error: '이미지가 아님' }, 502)
  const body = await upstream.arrayBuffer()
  if (body.byteLength > MAX_BYTES) return json({ error: '이미지가 너무 큼' }, 413)

  const response = new Response(body, {
    headers: {
      'content-type': type,
      'access-control-allow-origin': '*',
      'cache-control': `public, max-age=${TTL}, s-maxage=${TTL}`,
    },
  })
  ctx.waitUntil(cache.put(key, response.clone()))
  return response
}
