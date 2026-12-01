// 브라우저 → /api/cover?url=<표지 이미지 주소> → 이 함수 → 표지 이미지
// 표지 서버들이 CORS 헤더를 안 줘서 브라우저 canvas로 색을 못 뽑음 → 우리 주소로 대신 받아 CORS 허용해서 넘김
// 아무 주소나 대신 받는 통로가 되지 않게
//   - 표지 서버 주소만 (아래 목록과 그 하위 주소), 다른 주소로 넘기는 응답(리다이렉트)은 안 따라감
//   - 이미지 응답만, 2MB 이하만, 캐시에 없을 때 IP마다 1분에 120번
// 목록에 없는 서버의 표지는 색 뽑기만 안 되고 (기본 색으로 대체) 표지는 그대로 보임
import { ipKey, json, rateLimit, tooMany } from '../_shared.js'

const MAX_BYTES = 2 * 1024 * 1024
const TTL = 30 * 24 * 60 * 60 // 표지는 잘 안 바뀌니 30일
const PER_MIN = 120
const HOSTS = ['aladin.co.kr', 'kyobobook.co.kr', 'yes24.com', 'pstatic.net', 'daumcdn.net', 'nl.go.kr', 'data4library.kr', 'interpark.com']
const allowedHost = (host) => HOSTS.some((h) => host === h || host.endsWith(`.${h}`))

export async function onRequestGet(ctx) {
  const { request, env } = ctx
  const target = new URL(request.url).searchParams.get('url') || ''
  let url
  try {
    url = new URL(target)
  } catch {
    return json({ error: 'url 형식 오류' }, 400)
  }
  if (!/^https?:$/.test(url.protocol)) return json({ error: 'http(s)만 가능' }, 400)
  if (!allowedHost(url.hostname)) return json({ error: '표지 서버가 아님' }, 400)

  const cache = caches.default
  const key = new Request(new URL(request.url).toString(), { method: 'GET' })
  const hit = await cache.match(key)
  if (hit) return hit

  const limit = await rateLimit(env.DB, `cover:${await ipKey(request, env)}`, PER_MIN, 60_000)
  if (!limit.ok) return tooMany(limit.retryAfter)

  const upstream = await fetch(url.toString(), { headers: { accept: 'image/*' }, redirect: 'manual' })
  const type = upstream.headers.get('content-type') || ''
  if (!upstream.ok || !type.startsWith('image/')) return json({ error: '이미지가 아님' }, 502)
  // 크기를 알려 주면 받기 전에 거르고, 모르면 받으면서 2MB 넘으면 끊음
  if (Number(upstream.headers.get('content-length')) > MAX_BYTES) return json({ error: '이미지가 너무 큼' }, 413)
  const body = await readLimited(upstream.body, MAX_BYTES)
  if (!body) return json({ error: '이미지가 너무 큼' }, 413)

  const response = new Response(body, {
    headers: {
      'content-type': type,
      'access-control-allow-origin': '*',
      'cache-control': `public, max-age=${TTL}, s-maxage=${TTL}`,
      'x-content-type-options': 'nosniff',
    },
  })
  ctx.waitUntil(cache.put(key, response.clone()))
  return response
}

// max바이트까지만 읽음. 넘으면 null
async function readLimited(stream, max) {
  const reader = stream.getReader()
  const chunks = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const out = new Uint8Array(size)
  let at = 0
  for (const c of chunks) (out.set(c, at), (at += c.byteLength))
  return out
}
