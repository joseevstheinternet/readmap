// 브라우저 → /api/snapshot?key=popular → 예약 작업이 매일 새벽 저장해 둔 목록 (D1 snapshots)
// 아직 없거나 이틀 넘게 묵었으면 404 → 앱이 정보나루에서 직접
import { json } from '../_shared.js'

const KEYS = ['popular']
const MAX_AGE = 48 * 3600 * 1000

export async function onRequestGet({ request, env }) {
  const key = new URL(request.url).searchParams.get('key') || ''
  if (!KEYS.includes(key)) return json({ error: 'key 오류' }, 400)
  if (!env.DB) return json({ error: 'no_database' }, 404)
  const row = await env.DB.prepare('SELECT data, updated_at FROM snapshots WHERE key = ?')
    .bind(key)
    .first()
    .catch(() => null) // 표가 아직 없을 때
  if (!row || Date.now() - Date.parse(row.updated_at) > MAX_AGE) return json({ error: 'not_ready' }, 404)
  return new Response(JSON.stringify({ docs: JSON.parse(row.data), updatedAt: row.updated_at }), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=600, s-maxage=600' },
  })
}
