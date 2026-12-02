// 나의 독서 기록 API (Cloudflare D1)
// POST   /api/me/register  익명 계정 만들기 → { id, token } (토큰은 이때 한 번만 내려줌)
// GET    /api/me           내 기록 전체
// POST   /api/me/sync      바뀐 것만 반영 { settings, finished: { upsert, remove }, reading, libraries, loans, wishlist: {...} }
// DELETE /api/me           내 계정과 기록 전부 삭제
// POST   /api/me/link      다른 기기 연결 코드 만들기 → { code, expiresAt } (10분, 한 번만)
// POST   /api/me/link/claim  { code } 코드 입력한 기기에 같은 계정의 새 토큰 발급 → { id, token } (인증 불필요)
// 인증: Authorization: Bearer <id>.<token>
import { MIGRATIONS, SCHEMA } from '../../_schema.js'
import { ipKey, json, rateLimit, sha256, tooMany } from '../../_shared.js'

let schemaReady = false // 같은 워커 안에서는 테이블 확인을 한 번만
async function ensureSchema(db) {
  if (schemaReady) return
  await db.batch(SCHEMA.map((sql) => db.prepare(sql)))
  for (const sql of MIGRATIONS) await db.prepare(sql).run().catch(() => {}) // duplicate column이면 이미 적용된 것
  schemaReady = true
}

const now = () => new Date().toISOString()

const randomHex = (bytes) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')

// 토큰 확인 → 사용자 id, 틀리면 null
// 처음 만든 기기는 users.token_hash, 연결한 기기는 devices에 있음
async function auth(request, db) {
  const m = /^Bearer ([a-f0-9-]{36})\.([a-f0-9]{64})$/.exec(request.headers.get('authorization') || '')
  if (!m) return null
  const hash = await sha256(m[2])
  const row = await db
    .prepare('SELECT 1 FROM users WHERE id = ?1 AND token_hash = ?2 UNION SELECT 1 FROM devices WHERE user_id = ?1 AND token_hash = ?2')
    .bind(m[1], hash)
    .first()
  return row ? m[1] : null
}

// 연결 코드: 헷갈리는 글자(0/O, 1/I/L) 뺀 31자 중 6자리 → 약 8억 9천만 가지, 10분 지나면 못 씀
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
// 코드 입력은 IP마다 10분에 10번까지 틀릴 수 있음 → 넘으면 10분 동안 막음 (429)
const CLAIM_LIMIT = 10
const CLAIM_WINDOW_MS = 10 * 60 * 1000
// 계정 만들기는 IP마다 1시간에 20개까지 (정상 사용은 기기당 한 번)
const REGISTER_LIMIT = 20
// 동기화: 계정마다 1분에 60번, 한 번에 바꾸는 줄 5,000개까지, 1시간에 쓰는 줄 2만 개까지
// (D1 무료 한도가 하루 쓰기 10만 건이라 한 계정이 다 써 버리지 못하게)
const SYNC_PER_MIN = 60
const SYNC_MAX_STATEMENTS = 5000
const WRITES_PER_HOUR = 20000
const newCode = () => [...crypto.getRandomValues(new Uint8Array(6))].map((b) => CODE_CHARS[b % CODE_CHARS.length]).join('')

// 글자 길이 제한 (이상한 값이 대량으로 들어오는 것 막기)
const str = (v, max = 300) => (v == null ? null : String(v).slice(0, max))
const int = (v) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : null)
const list = (v, max = 5000) => (Array.isArray(v) ? v.slice(0, max) : [])

async function loadAll(db, uid) {
  const [user, finished, reading, logs, libraries, loans, wishlist] = await db.batch([
    db.prepare('SELECT color, palette, mode, region_sido, region_dtl FROM users WHERE id = ?').bind(uid),
    db.prepare('SELECT * FROM finished WHERE user_id = ? ORDER BY finish_date').bind(uid),
    db.prepare('SELECT * FROM reading WHERE user_id = ?').bind(uid),
    db.prepare('SELECT book_id, page, logged_at, note, quote FROM reading_logs WHERE user_id = ? ORDER BY logged_at DESC').bind(uid),
    db.prepare('SELECT * FROM libraries WHERE user_id = ? ORDER BY position').bind(uid),
    db.prepare('SELECT * FROM loans WHERE user_id = ? ORDER BY loan_date').bind(uid),
    db.prepare('SELECT * FROM wishlist WHERE user_id = ? ORDER BY added_at').bind(uid),
  ])
  const u = user.results[0] || {}
  const logsByBook = {}
  // 앱과 같은 모양(생각·필사는 있을 때만)이어야 동기화 비교가 맞음
  for (const l of logs.results) (logsByBook[l.book_id] ||= []).push({ page: l.page, date: l.logged_at, ...(l.note ? { note: l.note } : {}), ...(l.quote ? { quote: l.quote } : {}) })
  return {
    settings: {
      color: u.color || null,
      palette: u.palette || null,
      mode: u.mode || 'auto',
      region: u.region_sido ? { sido: u.region_sido, dtl: u.region_dtl || '' } : null,
    },
    finished: finished.results.map((f) => ({
      id: f.book_id, title: f.title, author: f.author, genre: f.genre, pages: f.pages,
      cover: f.cover, coverColor: f.cover_color, startDate: f.start_date, date: f.finish_date,
      review: f.review || '', quote: f.quote || '',
    })),
    reading: Object.fromEntries(
      reading.results.map((r) => [
        r.book_id,
        {
          id: r.book_id, title: r.title, author: r.author, pages: r.pages,
          cover: r.cover, coverColor: r.cover_color, startDate: r.start_date,
          logs: logsByBook[r.book_id] || [],
        },
      ])
    ),
    libraries: libraries.results.map((l) => ({ code: l.lib_code, name: l.name, address: l.address, hours: l.hours || '', closed: l.closed || '' })),
    loans: loans.results.map((l) => ({
      id: l.loan_id, bookId: l.book_id, title: l.title, author: l.author || '', cover: l.cover,
      libCode: l.lib_code || '', libName: l.lib_name, loanDate: l.loan_date, dueDate: l.due_date,
      returnedDate: l.returned_date, extended: !!l.extended,
    })),
    // 앱과 같은 모양·순서여야 동기화 비교가 맞음 (store/reading.jsx toggleWish)
    wishlist: wishlist.results.map((w) => ({
      id: w.book_id, title: w.title || '', author: w.author || '', cover: w.cover || null, coverColor: w.cover_color || null, addedAt: w.added_at,
    })),
  }
}

// 바뀐 것만 한 번에(batch = 트랜잭션처럼 전부 성공하거나 전부 실패) 반영
function syncStatements(db, uid, body) {
  const st = []
  const s = body.settings
  if (s) {
    st.push(
      db
        .prepare('UPDATE users SET color = ?, palette = ?, mode = ?, region_sido = ?, region_dtl = ?, updated_at = ? WHERE id = ?')
        .bind(str(s.color, 20), str(s.palette, 40), str(s.mode, 10), str(s.region?.sido, 4), str(s.region?.dtl, 8), now(), uid)
    )
  }

  for (const f of list(body.finished?.upsert)) {
    st.push(
      db
        .prepare(
          `INSERT OR REPLACE INTO finished (user_id, book_id, title, author, genre, pages, cover, cover_color, start_date, finish_date, review, quote)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(uid, str(f.id, 20), str(f.title), str(f.author), str(f.genre, 50), int(f.pages), str(f.cover, 500), str(f.coverColor, 20),
          str(f.startDate, 10), str(f.date, 30), str(f.review, 200), str(f.quote, 2000))
    )
  }
  for (const id of list(body.finished?.remove)) {
    st.push(db.prepare('DELETE FROM finished WHERE user_id = ? AND book_id = ?').bind(uid, str(id, 20)))
  }

  for (const r of list(body.reading?.upsert)) {
    const id = str(r.id, 20)
    st.push(
      db
        .prepare(
          `INSERT OR REPLACE INTO reading (user_id, book_id, title, author, pages, cover, cover_color, start_date)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(uid, id, str(r.title), str(r.author), int(r.pages), str(r.cover, 500), str(r.coverColor, 20), str(r.startDate, 10))
    )
    // 쪽수 기록은 통째로 바꿈 (책 한 권 기록이라 많지 않음)
    st.push(db.prepare('DELETE FROM reading_logs WHERE user_id = ? AND book_id = ?').bind(uid, id))
    for (const l of list(r.logs, 1000)) {
      st.push(
        db
          .prepare('INSERT INTO reading_logs (user_id, book_id, page, logged_at, note, quote) VALUES (?, ?, ?, ?, ?, ?)')
          .bind(uid, id, int(l.page) ?? 0, str(l.date, 30) || now(), str(l.note, 300) || null, str(l.quote, 500) || null)
      )
    }
  }
  for (const id of list(body.reading?.remove)) {
    st.push(db.prepare('DELETE FROM reading WHERE user_id = ? AND book_id = ?').bind(uid, str(id, 20)))
    st.push(db.prepare('DELETE FROM reading_logs WHERE user_id = ? AND book_id = ?').bind(uid, str(id, 20)))
  }

  for (const l of list(body.libraries?.upsert, 200)) {
    st.push(
      db
        .prepare('INSERT OR REPLACE INTO libraries (user_id, lib_code, name, address, hours, closed, position) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(uid, str(l.code, 20), str(l.name, 100), str(l.address, 200), str(l.hours, 200), str(l.closed, 200), int(l.position) ?? 0)
    )
  }
  for (const code of list(body.libraries?.remove, 200)) {
    st.push(db.prepare('DELETE FROM libraries WHERE user_id = ? AND lib_code = ?').bind(uid, str(code, 20)))
  }

  const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(v || '') ? v : null)
  for (const l of list(body.loans?.upsert, 2000)) {
    const loanDate = day(l.loanDate)
    const dueDate = day(l.dueDate)
    if (!loanDate || !dueDate) continue // 날짜가 이상하면 건너뜀
    st.push(
      db
        .prepare(
          `INSERT OR REPLACE INTO loans (user_id, loan_id, book_id, title, author, cover, lib_code, lib_name, loan_date, due_date, returned_date, extended)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(uid, str(l.id, 40), str(l.bookId, 20), str(l.title), str(l.author), str(l.cover, 500), str(l.libCode, 20), str(l.libName, 100),
          loanDate, dueDate, day(l.returnedDate), l.extended ? 1 : 0)
    )
  }
  for (const id of list(body.loans?.remove, 2000)) {
    st.push(db.prepare('DELETE FROM loans WHERE user_id = ? AND loan_id = ?').bind(uid, str(id, 40)))
  }

  for (const w of list(body.wishlist?.upsert, 2000)) {
    st.push(
      db
        .prepare('INSERT OR REPLACE INTO wishlist (user_id, book_id, title, author, cover, cover_color, added_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(uid, str(w.id, 20), str(w.title), str(w.author), str(w.cover, 500), str(w.coverColor, 20), str(w.addedAt, 30) || now())
    )
  }
  for (const id of list(body.wishlist?.remove, 2000)) {
    st.push(db.prepare('DELETE FROM wishlist WHERE user_id = ? AND book_id = ?').bind(uid, str(id, 20)))
  }
  return st
}

export async function onRequest({ request, env, params }) {
  const db = env.DB
  if (!db) return json({ error: 'no_database' }, 503) // D1이 연결 안 된 환경 (vite dev 등)
  await ensureSchema(db)

  const path = (params.path || []).join('/')
  const method = request.method

  // 코드로 연결 (새 기기는 아직 이 계정 토큰이 없으니 인증 없이)
  if (method === 'POST' && path === 'link/claim') {
    const ipHash = `link:${await ipKey(request, env)}`
    const since = new Date(Date.now() - CLAIM_WINDOW_MS).toISOString()
    const tries = await db.prepare('SELECT fails, window_start FROM link_attempts WHERE ip_hash = ?').bind(ipHash).first()
    const live = tries && tries.window_start > since // 10분 안의 기록만 셈
    if (live && tries.fails >= CLAIM_LIMIT) {
      const retryAfter = Math.ceil((new Date(tries.window_start).getTime() + CLAIM_WINDOW_MS - Date.now()) / 1000)
      return json({ error: 'too_many', retryAfter }, 429)
    }
    let code = ''
    try {
      code = String((await request.json()).code || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
    } catch {
      /* 아래에서 잘못된 코드로 처리 */
    }
    const t = now()
    const row = code.length === 6 && (await db.prepare('SELECT user_id FROM link_codes WHERE code = ? AND expires_at > ?').bind(code, t).first())
    if (!row) {
      // 틀림: 10분 창 안이면 +1, 창이 지났으면 새로 1부터
      await db
        .prepare(
          `INSERT INTO link_attempts (ip_hash, fails, window_start) VALUES (?1, 1, ?2)
           ON CONFLICT(ip_hash) DO UPDATE SET
             fails = CASE WHEN window_start > ?3 THEN fails + 1 ELSE 1 END,
             window_start = CASE WHEN window_start > ?3 THEN window_start ELSE ?2 END`
        )
        .bind(ipHash, t, since)
        .run()
      if (Math.random() < 0.02) await db.prepare('DELETE FROM link_attempts WHERE window_start < ?').bind(since).run() // 지난 기록 가끔 정리
      return json({ error: 'invalid_code' }, 400)
    }
    const token = randomHex(32)
    await db.batch([
      db.prepare('DELETE FROM link_codes WHERE code = ?').bind(code), // 한 번 쓰면 끝
      db.prepare('DELETE FROM link_attempts WHERE ip_hash = ?').bind(ipHash), // 맞히면 실패 횟수 초기화
      db.prepare('INSERT INTO devices (token_hash, user_id, created_at) VALUES (?, ?, ?)').bind(await sha256(token), row.user_id, t),
    ])
    return json({ id: row.user_id, token })
  }

  if (method === 'POST' && path === 'register') {
    const limit = await rateLimit(db, `reg:${await ipKey(request, env)}`, REGISTER_LIMIT, 60 * 60 * 1000)
    if (!limit.ok) return tooMany(limit.retryAfter)
    const id = crypto.randomUUID()
    const token = randomHex(32)
    const t = now()
    await db.prepare('INSERT INTO users (id, token_hash, created_at, updated_at) VALUES (?, ?, ?, ?)').bind(id, await sha256(token), t, t).run()
    return json({ id, token }, 201)
  }

  const uid = await auth(request, db)
  if (!uid) return json({ error: 'unauthorized' }, 401)

  if (method === 'GET' && path === '') return json(await loadAll(db, uid))

  if (method === 'POST' && path === 'sync') {
    let body
    try {
      body = await request.json()
    } catch {
      return json({ error: 'bad_json' }, 400)
    }
    const st = syncStatements(db, uid, body)
    if (st.length > SYNC_MAX_STATEMENTS) return json({ error: 'too_large' }, 413)
    const perMin = await rateLimit(db, `sync:${uid}`, SYNC_PER_MIN, 60_000)
    if (!perMin.ok) return tooMany(perMin.retryAfter)
    const perHour = await rateLimit(db, `writes:${uid}`, WRITES_PER_HOUR, 60 * 60 * 1000, st.length)
    if (!perHour.ok) return tooMany(perHour.retryAfter)
    if (st.length) await db.batch(st)
    return json({ ok: true, applied: st.length })
  }

  if (method === 'POST' && path === 'link') {
    const code = newCode()
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString()
    await db.batch([
      db.prepare('DELETE FROM link_codes WHERE user_id = ? OR expires_at <= ?').bind(uid, now()), // 예전 코드·지난 코드 정리
      db.prepare('INSERT INTO link_codes (code, user_id, expires_at) VALUES (?, ?, ?)').bind(code, uid, expiresAt),
    ])
    return json({ code, expiresAt })
  }

  if (method === 'DELETE' && path === '') {
    await db.batch(
      ['finished', 'reading', 'reading_logs', 'libraries', 'loans', 'wishlist', 'devices', 'link_codes']
        .map((t) => db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(uid))
        .concat(db.prepare('DELETE FROM users WHERE id = ?').bind(uid))
        .concat(db.prepare("DELETE FROM rate_limits WHERE key IN ('sync:' || ?1, 'writes:' || ?1)").bind(uid))
    )
    return json({ ok: true })
  }

  return json({ error: 'not_found' }, 404)
}
