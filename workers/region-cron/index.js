// 지역별 강세 장르 미리 계산 (Cloudflare Worker, 예약 실행)
// 매일 새벽 4~6시(한국)에 5분마다 돌면서, 오늘 아직 안 받은 지역 하나씩 정보나루에서 받아 D1(region_genres)에 저장
// 한 번에 17개를 다 하면 무료 요금제 CPU 시간(10ms)을 넘을 수 있어서 한 번에 한 지역
// 앱은 /api/region-genres로 저장된 결과를 바로 읽음 → 누가 어디서 열든 바로 보이고 정보나루 호출도 하루 17번
import { REGION_CODES, REGION_DAYS, summarizeRegion } from '../../functions/_regionGenres.js'

const TABLE = `CREATE TABLE IF NOT EXISTS region_genres (
  code TEXT PRIMARY KEY,
  data TEXT,
  status TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
)`

// 한국 날짜 기준 어제까지 days일
function range(days) {
  const kst = Date.now() + 9 * 3600 * 1000
  const ymd = (t) => new Date(t).toISOString().slice(0, 10)
  const day = 86400 * 1000
  return { startDt: ymd(kst - days * day), endDt: ymd(kst - day) }
}

async function refreshOne(env) {
  const db = env.DB
  await db.prepare(TABLE).run()
  // 20시간 안에 받은 지역은 건너뜀 → 오늘 안 받은 것 중 하나
  const since = new Date(Date.now() - 20 * 3600 * 1000).toISOString()
  const done = new Set((await db.prepare('SELECT code FROM region_genres WHERE updated_at > ?').bind(since).all()).results.map((r) => r.code))
  const code = REGION_CODES.find((c) => !done.has(c))
  if (!code) return null

  const now = new Date().toISOString()
  try {
    const q = new URLSearchParams({ authKey: env.LIBRARY_AUTH_KEY, format: 'json', region: code, pageSize: '100', ...range(REGION_DAYS) })
    const res = await fetch(`https://data4library.kr/api/loanItemSrch?${q}`)
    const body = await res.json()
    if (body.response?.error) throw new Error(body.response.error)
    const docs = (body.response?.docs || []).map((d) => d.doc)
    // 0권이면 예전 결과를 지우지 않고 상태만 남김 (가끔 정보나루가 빈 응답을 줌)
    if (docs.length === 0) {
      await db
        .prepare(`INSERT INTO region_genres (code, status, count, updated_at) VALUES (?1, 'empty', 0, ?2)
          ON CONFLICT(code) DO UPDATE SET status = 'empty', count = 0, updated_at = ?2`)
        .bind(code, now)
        .run()
      return `${code}: empty`
    }
    await db
      .prepare(`INSERT INTO region_genres (code, data, status, count, updated_at) VALUES (?1, ?2, 'ok', ?3, ?4)
        ON CONFLICT(code) DO UPDATE SET data = ?2, status = 'ok', count = ?3, updated_at = ?4`)
      .bind(code, JSON.stringify(summarizeRegion(docs)), docs.length, now)
      .run()
    return `${code}: ${docs.length}`
  } catch (e) {
    // 실패도 기록 (D1 콘솔에서 status로 원인 확인). 예전 결과(data)는 그대로 두고 내일 다시 시도
    // (안 그러면 실패한 지역만 계속 붙잡고 뒤 지역을 못 받음)
    await db
      .prepare(`INSERT INTO region_genres (code, status, count, updated_at) VALUES (?1, ?2, 0, ?3)
        ON CONFLICT(code) DO UPDATE SET status = ?2, count = 0, updated_at = ?3`)
      .bind(code, `error: ${String(e.message || e).slice(0, 200)}`, now)
      .run()
    return `${code}: error`
  }
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(refreshOne(env).then((r) => console.log('region-cron', r)))
  },
}
