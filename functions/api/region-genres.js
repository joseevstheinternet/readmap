// 브라우저 → /api/region-genres?code=32 → 예약 작업이 미리 계산해 둔 지역별 강세 장르 (D1)
// 아직 없으면 404 → 앱이 예전처럼 정보나루에서 직접 계산
import { json } from '../_shared.js'

export async function onRequestGet({ request, env }) {
  const code = new URL(request.url).searchParams.get('code') || ''
  if (!/^\d{2}$/.test(code)) return json({ error: 'code 형식 오류' }, 400)
  if (!env.DB) return json({ error: 'no_database' }, 404)
  const row = await env.DB.prepare('SELECT data, updated_at FROM region_genres WHERE code = ? AND data IS NOT NULL')
    .bind(code)
    .first()
    .catch(() => null) // 표가 아직 없을 때
  if (!row) return json({ error: 'not_ready' }, 404)
  return new Response(JSON.stringify({ ...JSON.parse(row.data), updatedAt: row.updated_at }), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=600, s-maxage=600' },
  })
}
