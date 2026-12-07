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

  // 캐시에 없어서 외부 API까지 가는 요청만 셈 (검색어를 바꿔 가며 정보나루 하루 한도를 다 쓰는 것 막기)
  const limit = await rateLimit(ctx.env?.DB, `up:${await ipKey(request, ctx.env)}`, UPSTREAM_PER_MIN, 60_000)
  if (!limit.ok) return tooMany(limit.retryAfter)

  // 빈 응답이나 JSON이 아닌 응답은 오류. 정보나루가 가끔(특히 전국 인기 목록처럼 무거운 요청) 그래서 0.5초 뒤 한 번 더
  let upstream, body, valid
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 500))
    upstream = await fetchUpstream().catch(() => null)
    body = upstream ? await upstream.text().catch(() => '') : ''
    valid = !!upstream?.ok && body.trim().length > 0
    if (valid) {
      try {
        JSON.parse(body)
      } catch {
        valid = false
      }
    }
    if (valid) break
  }
  if (!valid) return json({ error: 'upstream', status: upstream?.status ?? 0 }, 502) // 캐시 안 함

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

const UPSTREAM_PER_MIN = 120 // IP마다 1분에 외부 API 호출 (책 상세 하나에 도서관별 대출 여부까지 20번 안팎)

export async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

// IP는 비밀값(환경변수 IP_SALT)을 섞은 해시로만 다룸. 안 섞으면 IPv4 전체를 대입해서 원래 IP를 찾을 수 있음
export const ipKey = (request, env) => sha256(`${env?.IP_SALT || ''}:${request.headers.get('cf-connecting-ip') || 'unknown'}`)

// 횟수 제한: key마다 windowMs 동안 limit까지 (cost만큼 셈). D1에 기록해서 서버가 여러 대여도 같이 셈
// pages.dev 주소엔 Cloudflare 대시보드 요청 제한 규칙을 못 걸어서 코드에서 함
let limitTableReady = false
export async function rateLimit(db, key, limit, windowMs, cost = 1) {
  if (!db) return { ok: true } // D1 없는 환경 (vite dev)
  if (!limitTableReady) {
    await db.prepare('CREATE TABLE IF NOT EXISTS rate_limits (key TEXT PRIMARY KEY, count INTEGER NOT NULL, window_start TEXT NOT NULL)').run()
    limitTableReady = true
  }
  const t = Date.now()
  const since = new Date(t - windowMs).toISOString()
  // 창 안이면 더하고, 창이 지났으면 새로 시작
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (key, count, window_start) VALUES (?1, ?4, ?2)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN window_start > ?3 THEN count + ?4 ELSE ?4 END,
         window_start = CASE WHEN window_start > ?3 THEN window_start ELSE ?2 END
       RETURNING count, window_start`
    )
    .bind(key, new Date(t).toISOString(), since, cost)
    .first()
  // 가끔 하루 지난 기록 정리
  if (Math.random() < 0.02) await db.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(new Date(t - 86400000).toISOString()).run()
  if (row.count <= limit) return { ok: true }
  return { ok: false, retryAfter: Math.max(1, Math.ceil((Date.parse(row.window_start) + windowMs - t) / 1000)) }
}

export const tooMany = (retryAfter) =>
  new Response(JSON.stringify({ error: 'too_many', retryAfter }), {
    status: 429,
    headers: { 'content-type': 'application/json; charset=utf-8', 'retry-after': String(retryAfter) },
  })

export const json = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8' } })
