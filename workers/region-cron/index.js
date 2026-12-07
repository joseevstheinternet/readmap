// 지역별 강세 장르 미리 계산 (Cloudflare Worker, 예약 실행)
// 매일 새벽 3~8시(한국)에 5분마다 돌면서, 오늘 아직 안 한 일을 하나씩 처리해 D1에 저장
//   1) 시도 하나 받기 → region_genres
//   2) 시도로는 0권인 지역(SPLIT_REGIONS, 강원·전북)은 시군 하나씩 받아 region_parts에 모아 두고
//   3) 시군이 다 모이면 합쳐서 region_genres
//   0) 그 전에 맨 먼저 홈 '요즈음 많이 빌린 책'(전국 최근 7일) → snapshots (정보나루가 가끔 실패해서 홈이 비지 않게)
// 한 번에 다 하면 무료 요금제 CPU 시간(10ms)을 넘을 수 있어서 한 번에 하나
// 앱은 /api/region-genres로 저장된 결과를 바로 읽음 → 누가 어디서 열든 바로 보이고 정보나루 호출도 하루 30여 번
import { REGION_CODES, REGION_DAYS, SPLIT_PAGE_SIZE, SPLIT_REGIONS, mergeDocs, slimDoc, summarizeRegion } from '../../functions/_regionGenres.js'
import { DTL } from '../../src/data/regions.js'

const TABLES = [
  `CREATE TABLE IF NOT EXISTS region_genres (
    code TEXT PRIMARY KEY,
    data TEXT,
    status TEXT NOT NULL,
    count INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  )`,
  // 홈 인기 목록 같은 통째 저장 (key: 'popular')
  `CREATE TABLE IF NOT EXISTS snapshots (
    key TEXT PRIMARY KEY,
    data TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  // 시군별로 받아 둔 목록 (합치기 전)
  `CREATE TABLE IF NOT EXISTS region_parts (
    dtl TEXT PRIMARY KEY,
    region TEXT NOT NULL,
    docs TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
]

// 한국 날짜 기준 어제까지 days일
const POPULAR_DAYS = 7
function range(days) {
  const kst = Date.now() + 9 * 3600 * 1000
  const ymd = (t) => new Date(t).toISOString().slice(0, 10)
  const day = 86400 * 1000
  return { startDt: ymd(kst - days * day), endDt: ymd(kst - day) }
}

async function fetchDocs(env, params, days = REGION_DAYS) {
  const q = new URLSearchParams({ authKey: env.LIBRARY_AUTH_KEY, format: 'json', ...params, ...range(days) })
  const res = await fetch(`https://data4library.kr/api/loanItemSrch?${q}`)
  const body = await res.json()
  if (body.response?.error) throw new Error(body.response.error)
  return (body.response?.docs || []).map((d) => d.doc)
}

async function save(db, code, docs, now) {
  if (docs.length === 0) {
    // 0권이면 예전 결과(data)는 그대로 두고 상태만 남김 (가끔 정보나루가 빈 응답을 줌)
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
}

// 실패도 기록 (D1 콘솔에서 status로 원인 확인). 예전 결과는 그대로 두고 내일 다시
// updated_at을 바꾸는 건, 실패한 것만 계속 붙잡고 뒤 지역을 못 받는 일 막으려고
async function fail(db, code, e, now) {
  await db
    .prepare(`INSERT INTO region_genres (code, status, count, updated_at) VALUES (?1, ?2, 0, ?3)
      ON CONFLICT(code) DO UPDATE SET status = ?2, count = 0, updated_at = ?3`)
    .bind(code, `error: ${String(e?.message || e).slice(0, 200)}`, now)
    .run()
  return `${code}: error`
}

async function refreshOne(env) {
  const db = env.DB
  await db.batch(TABLES.map((sql) => db.prepare(sql)))
  const now = new Date().toISOString()
  const since = new Date(Date.now() - 20 * 3600 * 1000).toISOString() // 20시간 안에 한 건 오늘 한 것
  // 0) 홈 인기 목록
  const pop = await db.prepare('SELECT updated_at FROM snapshots WHERE key = ?').bind('popular').first()
  if (!pop || pop.updated_at <= since) {
    try {
      const docs = (await fetchDocs(env, { pageSize: '30' }, POPULAR_DAYS)).map(slimDoc)
      if (docs.length) {
        await db
          .prepare(`INSERT INTO snapshots (key, data, updated_at) VALUES ('popular', ?1, ?2)
            ON CONFLICT(key) DO UPDATE SET data = ?1, updated_at = ?2`)
          .bind(JSON.stringify(docs), now)
          .run()
        return `popular: ${docs.length}`
      }
    } catch (e) {
      console.log('region-cron popular', String(e?.message || e)) // 실패하면 시도는 다음 회차에 다시, 지역 일은 계속
    }
  }

  const doneRegions = new Set((await db.prepare('SELECT code FROM region_genres WHERE updated_at > ?').bind(since).all()).results.map((r) => r.code))

  // 1) 시도 단위
  const code = REGION_CODES.find((c) => !SPLIT_REGIONS.includes(c) && !doneRegions.has(c))
  if (code) {
    try {
      return await save(db, code, await fetchDocs(env, { region: code, pageSize: '100' }), now)
    } catch (e) {
      return fail(db, code, e, now)
    }
  }

  // 2) 3) 시군 단위로 모으는 지역
  for (const region of SPLIT_REGIONS) {
    if (doneRegions.has(region)) continue
    const dtls = (DTL[region] || []).map(([c]) => c)
    const parts = (await db.prepare('SELECT dtl, docs FROM region_parts WHERE region = ? AND updated_at > ?').bind(region, since).all()).results
    const have = new Set(parts.map((p) => p.dtl))
    const next = dtls.find((d) => !have.has(d))
    if (next) {
      try {
        const docs = (await fetchDocs(env, { dtl_region: next, pageSize: String(SPLIT_PAGE_SIZE) })).map(slimDoc)
        await db
          .prepare(`INSERT INTO region_parts (dtl, region, docs, updated_at) VALUES (?1, ?2, ?3, ?4)
            ON CONFLICT(dtl) DO UPDATE SET docs = ?3, updated_at = ?4`)
          .bind(next, region, JSON.stringify(docs), now)
          .run()
        return `${region}/${next}: ${docs.length}`
      } catch (e) {
        // 시군 하나가 실패해도 빈 목록으로 두고 넘어감 (나머지로 합침)
        await db
          .prepare(`INSERT INTO region_parts (dtl, region, docs, updated_at) VALUES (?1, ?2, '[]', ?3)
            ON CONFLICT(dtl) DO UPDATE SET docs = '[]', updated_at = ?3`)
          .bind(next, region, now)
          .run()
        return `${region}/${next}: error ${String(e?.message || e).slice(0, 80)}`
      }
    }
    try {
      return await save(db, region, mergeDocs(parts.map((p) => JSON.parse(p.docs))), now)
    } catch (e) {
      return fail(db, region, e, now)
    }
  }
  return null // 오늘 할 일 끝
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(refreshOne(env).then((r) => console.log('region-cron', r)))
  },
}
