// D1 테이블 구조. 처음 요청이 올 때 없으면 만듦 (CREATE TABLE IF NOT EXISTS라 여러 번 돌아도 괜찮음)
// 계정은 익명: 앱이 처음 켜질 때 받은 id + 비밀 토큰으로 구분, 서버엔 토큰의 해시만 저장
// 기기를 연결하면 같은 계정에 기기별 토큰이 하나씩 늘어남 (devices)
export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL,
    color TEXT,
    palette TEXT,
    mode TEXT,
    region_sido TEXT,
    region_dtl TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  // 다 읽은 책
  `CREATE TABLE IF NOT EXISTS finished (
    user_id TEXT NOT NULL,
    book_id TEXT NOT NULL,
    title TEXT, author TEXT, genre TEXT, pages INTEGER,
    cover TEXT, cover_color TEXT,
    start_date TEXT,
    finish_date TEXT,
    review TEXT, quote TEXT,
    PRIMARY KEY (user_id, book_id)
  )`,
  // 읽는 중인 책 + 쪽수 기록
  `CREATE TABLE IF NOT EXISTS reading (
    user_id TEXT NOT NULL,
    book_id TEXT NOT NULL,
    title TEXT, author TEXT, pages INTEGER,
    cover TEXT, cover_color TEXT,
    start_date TEXT,
    PRIMARY KEY (user_id, book_id)
  )`,
  `CREATE TABLE IF NOT EXISTS reading_logs (
    user_id TEXT NOT NULL,
    book_id TEXT NOT NULL,
    page INTEGER NOT NULL,
    logged_at TEXT NOT NULL,
    note TEXT,
    quote TEXT
  )`,
  `CREATE INDEX IF NOT EXISTS reading_logs_book ON reading_logs (user_id, book_id)`,
  // 자주 가는 도서관
  `CREATE TABLE IF NOT EXISTS libraries (
    user_id TEXT NOT NULL,
    lib_code TEXT NOT NULL,
    name TEXT, address TEXT, hours TEXT, closed TEXT,
    position INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, lib_code)
  )`,
  // 도서관 대출: 한 책을 여러 번 빌릴 수 있어서 대출 건마다 loan_id. 날짜는 'YYYY-MM-DD', 반납 전이면 returned_date NULL
  `CREATE TABLE IF NOT EXISTS loans (
    user_id TEXT NOT NULL,
    loan_id TEXT NOT NULL,
    book_id TEXT NOT NULL,
    title TEXT, author TEXT, cover TEXT,
    lib_code TEXT, lib_name TEXT,
    loan_date TEXT NOT NULL,
    due_date TEXT NOT NULL,
    returned_date TEXT,
    extended INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (user_id, loan_id)
  )`,
  // 연결된 다른 기기의 토큰 (처음 만든 기기 토큰은 users.token_hash)
  `CREATE TABLE IF NOT EXISTS devices (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    created_at TEXT NOT NULL
  )`,
  // 연결 코드 입력 실패 횟수 (무작위로 계속 넣어 보는 것 막기). IP는 해시로만
  `CREATE TABLE IF NOT EXISTS link_attempts (
    ip_hash TEXT PRIMARY KEY,
    fails INTEGER NOT NULL,
    window_start TEXT NOT NULL
  )`,
  // 읽고 싶은 책 (책 상세 북마크)
  `CREATE TABLE IF NOT EXISTS wishlist (
    user_id TEXT NOT NULL,
    book_id TEXT NOT NULL,
    title TEXT, author TEXT, cover TEXT, cover_color TEXT,
    added_at TEXT NOT NULL,
    PRIMARY KEY (user_id, book_id)
  )`,
  // 요청 횟수 제한 (_shared.js rateLimit). key = 종류:IP해시 또는 종류:계정id
  `CREATE TABLE IF NOT EXISTS rate_limits (
    key TEXT PRIMARY KEY,
    count INTEGER NOT NULL,
    window_start TEXT NOT NULL
  )`,
  // 기기 연결 코드: 10분 동안 한 번만 쓸 수 있음
  `CREATE TABLE IF NOT EXISTS link_codes (
    code TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    expires_at TEXT NOT NULL
  )`,
]

// 이미 있는 테이블에 칸 추가 (이미 있으면 에러 → 무시)
export const MIGRATIONS = [
  'ALTER TABLE reading_logs ADD COLUMN note TEXT', // 쪽마다 남긴 생각
  'ALTER TABLE reading_logs ADD COLUMN quote TEXT', // 쪽마다 남긴 필사
]
