// 데이터 접근은 전부 여기서. 목업/실제 API 분기도 여기서만 처리
import { mockBooks, mockRegions, mockLibraries, mockReviews, mockUsage } from '../data/mock.js'
import { hash, recentRange } from '../lib/utils.js'
import { REGION_DAYS, SPLIT_PAGE_SIZE, SPLIT_REGIONS, mergeDocs, summarizeRegion } from '../../functions/_regionGenres.js'
import { DTL } from '../data/regions.js'
import { API_BASE } from './base.js'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms))

// 응답 캐시: 같은 요청은 24시간 동안 localStorage에 저장된 결과 사용
// 대출 가능 여부(bookExist)는 실시간이어야 해서 캐시 안 함
const CACHE_TTL = 24 * 60 * 60 * 1000
const NO_CACHE = ['bookExist']

function readCache(key) {
  try {
    const hit = JSON.parse(localStorage.getItem(key))
    if (hit && Date.now() - hit.t < CACHE_TTL) return hit.v
  } catch {
    /* 캐시 못 읽으면 그냥 새로 요청 */
  }
  return null
}

function writeCache(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify({ t: Date.now(), v: value }))
  } catch {
    /* 용량 초과 등은 무시 */
  }
}

// 진행 중인 요청: 같은 요청이 동시에 여러 번 불리면 하나만 보내고 결과를 나눠 씀
const inflight = new Map()

async function call(endpoint, params = {}) {
  const qs = new URLSearchParams(params).toString()
  const key = `readmap:api:${endpoint}?${qs}`
  const useCache = !NO_CACHE.includes(endpoint)

  if (useCache) {
    const cached = readCache(key)
    if (cached) return cached
  }
  if (inflight.has(key)) return inflight.get(key)

  const request = (async () => {
    const res = await fetch(`${API_BASE}/api/library/${endpoint}?${qs}`)
    if (!res.ok) throw new Error(`정보나루 요청 실패 (${res.status})`)
    const data = await res.json()
    if (useCache && data.response && !data.response.error) writeCache(key, data.response)
    return data.response
  })()
  inflight.set(key, request)
  try {
    return await request
  } finally {
    inflight.delete(key)
  }
}

// "지은이: 히가시노 게이고 ;옮긴이: 양윤옥" → "히가시노 게이고"
// 역자·감수 등은 빼고, "지은이:" 같은 역할 표시와 "지음" 같은 꼬리말 제거
const SKIP_ROLE = /(옮긴이|옮김|번역|역자|감수|해설|(^|\s)역(\s|$))/
export function cleanAuthors(raw = '') {
  const names = raw
    .split(';')
    .map((s) => s.trim())
    .filter((s) => s && !SKIP_ROLE.test(s))
    .map((s) => s.replace(/^[^:]*:\s*/, '').replace(/\s*(지음|지은이|저|글)$/, '').trim())
    .filter(Boolean)
  return names.length ? [...new Set(names)].join(', ') : raw.trim() // 글·그림 같은 사람이면 한 번만
}

// &lt; &gt; &amp; &#39; 같은 HTML 엔티티 → 실제 문자
const ENTITIES = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", nbsp: ' ', middot: '·', hellip: '…' }
export function decodeEntities(str = '') {
  return str.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isNaN(n) ? m : String.fromCodePoint(n)
    }
    return ENTITIES[code.toLowerCase()] ?? m
  })
}

// 제목 분리: "제목 =원제 :부제" 형태
// ":" 뒤가 "히가시노 게이고 장편소설"처럼 작가명이나 장르 설명이면 버리고, 진짜 부제만 subtitle로
const DESC_ENDING = /(소설|장편|단편|연작|에세이|산문|산문집|시집|동화|그림책|만화|평전|전집|선집|작품집|희곡|회고록)$/
export function parseTitle(raw = '', authors = '') {
  const names = authors.split(',').map((s) => s.trim()).filter(Boolean)
  const dropOriginal = (s) => s.split(/\s*=\s*/)[0].trim() // "=" 뒤 원제 제거
  const [main, ...rest] = decodeEntities(raw).split(/\s*:\s*/)
  const subtitle = rest
    .map(dropOriginal)
    .filter((s) => s && !DESC_ENDING.test(s) && !names.some((n) => s.includes(n)))
    .join(' : ')
  return { title: dropOriginal(main) || raw.trim(), subtitle }
}

// 정보나루 doc → 앱 내부 book 객체
function toBook(doc) {
  const author = cleanAuthors(decodeEntities(doc.authors))
  const { title, subtitle } = parseTitle(doc.bookname, author)
  return {
    id: doc.isbn13,
    title,
    subtitle,
    author,
    publisher: decodeEntities(doc.publisher),
    year: doc.publication_year,
    cover: doc.bookImageURL || null,
    genre: doc.class_nm?.split('>')[0]?.trim() || '',
    loanCount: Number(doc.loan_count || 0),
    description: decodeEntities(doc.description || ''),
  }
}

// 시리즈는 권마다 ISBN이 달라서 순위에 같은 책이 여러 번 나옴 (제목에서 권수를 떼면 똑같이 보임)
// 제목·작가가 같으면 앞의 한 권만 남김
function uniqueBooks(books) {
  const seen = new Set()
  return books.filter((b) => {
    const key = `${b.title}|${b.author}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

export async function getPopularBooks() {
  if (USE_MOCK) {
    await wait()
    return [...mockBooks].sort((a, b) => b.loanCount - a.loanCount)
  }
  // 최근 7일 인기 대출 (중복 빼고도 10권 넘게 30권)
  // 1) 예약 작업이 매일 새벽 저장해 둔 것 2) 없으면 정보나루 직접 3) 그것도 실패하면 마지막으로 받았던 목록
  const LAST = 'readmap:last:popular'
  try {
    let docs = await fetch(`${API_BASE}/api/snapshot?key=popular`)
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => d?.docs)
      .catch(() => null)
    if (!docs) docs = ((await call('loanItemSrch', { ...recentRange(7), pageSize: 30 })).docs || []).map((d) => d.doc)
    const books = uniqueBooks(docs.map(toBook))
    if (books.length) writeCache(LAST, books)
    return books
  } catch (e) {
    try {
      const last = JSON.parse(localStorage.getItem(LAST))?.v
      if (last?.length) return last
    } catch {
      /* 저장본도 없으면 오류 그대로 */
    }
    throw e
  }
}

export async function searchBooks(keyword) {
  if (USE_MOCK) {
    await wait()
    const q = keyword.trim()
    return mockBooks.filter((b) => [b.title, b.author, b.genre, ...b.tags].some((t) => t.includes(q)))
  }
  // keyword는 단어 단위로 느슨하게 걸려서 엉뚱한 책이 섞임 → 제목·저자로 따로 찾고 합침
  const q = keyword.trim()
  const opts = { pageSize: 20, sort: 'loan', order: 'desc' }
  const safe = (p) => p.then((r) => (r.docs || []).map((d) => toBook(d.doc))).catch(() => [])
  const [byTitle, byAuthor] = await Promise.all([
    safe(call('srchBooks', { ...opts, title: q })),
    safe(call('srchBooks', { ...opts, author: q, pageSize: 10 })),
  ])
  let books = dedupe([...byTitle, ...byAuthor])
  if (books.length === 0) books = await safe(call('srchBooks', { keyword: q, pageSize: 20 }))
  return rankByTitle(books, q)
}

// 자동완성 후보: 최근 3개월 많이 빌린 책 제목 (처음 한 번 받아 두고 계속 씀)
let titlePool = null
export function getTitlePool() {
  if (USE_MOCK) return Promise.resolve(mockBooks.map((b) => ({ title: b.title, author: b.author })))
  titlePool ||= call('loanItemSrch', { ...recentRange(90), pageSize: 200 })
    .then((r) => uniqueBooks((r.docs || []).map((d) => toBook(d.doc))).map((b) => ({ title: b.title, author: b.author })))
    .catch(() => ((titlePool = null), []))
  return titlePool
}

// 자동완성용 제목 검색 (완성된 글자로 칠 때만). 많이 빌린 순 10권
export async function suggestTitles(q) {
  if (USE_MOCK) return []
  const r = await call('srchBooks', { title: q.trim(), pageSize: 10, sort: 'loan', order: 'desc' })
  return uniqueBooks((r.docs || []).map((d) => toBook(d.doc))).map((b) => ({ title: b.title, author: b.author }))
}

// 키워드(주제어)로 찾기: 정보나루가 책마다 뽑아 둔 키워드에 걸리는 책을 대출 많은 순으로
// 시리즈 다른 권은 한 권만
export async function searchByKeyword(keyword) {
  const q = keyword.trim()
  if (USE_MOCK) {
    await wait()
    return mockBooks.filter((b) => [b.genre, ...b.tags].some((t) => t.includes(q)))
  }
  const r = await call('srchBooks', { keyword: q, pageSize: 40, sort: 'loan', order: 'desc' })
  return uniqueBooks((r.docs || []).map((d) => toBook(d.doc)))
}

function dedupe(books) {
  const seen = new Set()
  return books.filter((b) => !seen.has(b.id) && seen.add(b.id))
}

// 제목이 검색어와 같으면 맨 위, 제목에 포함되면 그다음, 나머지는 원래 순서
function rankByTitle(books, q) {
  const norm = (s) => s.replace(/\s+/g, '')
  const nq = norm(q)
  const score = (b) => (norm(b.title) === nq ? 0 : norm(b.title).includes(nq) ? 1 : 2)
  return books.map((b, i) => [b, i]).sort((x, y) => score(x[0]) - score(y[0]) || x[1] - y[1]).map(([b]) => b)
}

export async function getBook(id) {
  if (USE_MOCK) {
    await wait(150)
    const book = mockBooks.find((b) => b.id === id)
    if (!book) throw new Error('책 정보를 찾을 수 없습니다.')
    return book
  }
  // 정보나루엔 쪽수가 없어서 국립중앙도서관 서지정보에서 같이 가져옴 (실패해도 책 정보는 보여줌)
  const [r, pages] = await Promise.all([
    call('srchDtlList', { isbn13: id, loaninfoYN: 'N' }),
    getPageCount(id).catch(() => null),
  ])
  const book = r.detail?.[0]?.book
  if (!book) throw new Error('책 정보를 찾을 수 없습니다.')
  return { ...toBook(book), pages }
}

export async function getRecommendations(isbn) {
  if (USE_MOCK) {
    await wait(150)
    return mockBooks.filter((b) => b.id !== isbn).slice(0, 6)
  }
  
  const r = await call('usageAnalysisList', { isbn13: isbn })
  const books = (r.coLoanBooks || []).map((d) => toBook(d.book)).slice(0, 10)
  return fillCovers(books)
}

// 함께 빌린 책 목록엔 표지 주소가 없어서, 표지 없는 책만 책 정보(srchDtlList)로 채움
// call() 캐시(브라우저 24시간 + 서버 6시간) 덕분에 같은 책은 다시 부르지 않음
async function fillCovers(books) {
  return Promise.all(
    books.map(async (b) => {
      if (b.cover || !b.id) return b
      try {
        const r = await call('srchDtlList', { isbn13: b.id, loaninfoYN: 'N' })
        return { ...b, cover: r.detail?.[0]?.book?.bookImageURL || null }
      } catch {
        return b
      }
    })
  )
}

// 이 책을 빌린 사람들: 연령·성별 분포, 키워드, 월별 대출 추이 (usageAnalysisList 하나로 전부)
// 같은 요청을 getRecommendations도 쓰지만 call()의 캐시·중복 방지 덕분에 호출은 한 번
const AGE_ORDER = ['청소년', '20대', '30대', '40대', '50대', '60대이상', '기타']

export async function getBookStats(isbn) {
  if (USE_MOCK) {
    await wait(200)
    return parseBookStats(mockUsage(isbn))
  }
  const r = await call('usageAnalysisList', { isbn13: isbn })
  return parseBookStats(r)
}

export function parseBookStats(r) {
  // 연령이 빈 값("")인 그룹이 여럿 옴 → '기타'로 합침
  const sums = {}
  const ranks = []
  for (const { loanGrp: g } of r.loanGrps || []) {
    const age = g.age || '기타'
    const key = `${age}|${g.gender}`
    sums[key] = (sums[key] || 0) + Number(g.loanCnt || 0)
    // ranking: 그 그룹이 빌린 책 중 이 책의 순위
    if (age !== '기타' && Number(g.ranking) > 0) ranks.push({ age, gender: g.gender, ranking: Number(g.ranking) })
  }
  const total = Object.values(sums).reduce((a, b) => a + b, 0)

  const pct = (age, gender) => (total ? Math.round(((sums[`${age}|${gender}`] || 0) / total) * 1000) / 10 : 0)
  const rows = AGE_ORDER.filter((age) => sums[`${age}|남성`] || sums[`${age}|여성`]).map((age) => ({
    age,
    male: pct(age, '남성'),
    female: pct(age, '여성'),
  }))
  const top = Object.entries(sums)
    .filter(([key]) => !key.startsWith('기타|'))
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([key]) => {
      const [age, gender] = key.split('|')
      return { age, gender, pct: pct(age, gender) }
    })
  const bestRanks = ranks.filter((g) => g.ranking <= 3).sort((a, b) => a.ranking - b.ranking).slice(0, 3)

  const keywords = (r.keywords || [])
    .map(({ keyword: k }) => ({ word: decodeEntities(k.word || ''), weight: Number(k.weight || 0) }))
    .filter((k) => k.word)
    .slice(0, 20)

  const history = (r.loanHistory || []).map(({ loan: l }) => ({
    month: l.month,
    label: (l.month.match(/(\d+)월/) || [])[1] ? `${Number(l.month.match(/(\d+)월/)[1])}월` : l.month,
    loanCnt: Number(l.loanCnt || 0),
  }))

  if (!total && !keywords.length && !history.length) return null
  return { rows, top, bestRanks, keywords, history }
}

// 국립중앙도서관 ISBN 서지정보 → docs[0].PAGE (예: "312 p."). 쪽수는 안 바뀌니 localStorage에 기한 없이 저장
const PAGE_CACHE = 'readmap:pages:'

// "xii, 312 p." 같은 표기에서 가장 큰 숫자를 쪽수로 봄
export function parsePages(value) {
  const nums = String(value || '').match(/\d+/g)
  if (!nums) return null
  const n = Math.max(...nums.map(Number))
  return n > 0 && n < 10000 ? n : null
}

export async function getPageCount(isbn) {
  if (!isbn) return null
  try {
    const hit = localStorage.getItem(PAGE_CACHE + isbn)
    if (hit) return Number(hit) || null
  } catch {
    /* 저장소 못 쓰면 그냥 요청 */
  }

  const res = await fetch(`${API_BASE}/api/seoji?isbn=${encodeURIComponent(isbn)}`)
  if (!res.ok) return null
  const data = await res.json().catch(() => null)
  const pages = parsePages(data?.docs?.[0]?.PAGE)
  if (pages) {
    try {
      localStorage.setItem(PAGE_CACHE + isbn, String(pages))
    } catch {
      /* 용량 초과 등은 무시 */
    }
  }
  return pages
}

// 대출 가능 여부 (실시간, 캐시 안 함). 소장 안 하면 has: false
async function checkBook(lib, isbn) {
  try {
    const e = await call('bookExist', { libCode: lib.code, isbn13: isbn })
    return { ...lib, has: e.result?.hasBook === 'Y', available: e.result?.loanAvailable === 'Y' }
  } catch {
    return { ...lib, has: null, available: null }
  }
}

// 소장 도서관 + 대출 가능 여부
// 자주 가는 도서관은 소장 여부부터 바로 확인, 그다음 나의 지역(시도 > 시군구)에서 소장한 도서관
// 반환값: { favorites: [...], nearby: [...] }
export async function getLibrariesWithBook(id, region = { sido: '11', dtl: '' }, favorites = []) {
  if (USE_MOCK) {
    await wait()
    const mark = (lib) => ({ ...lib, has: true, available: hash(id + lib.code) % 2 === 0 })
    return {
      favorites: favorites.map((f) => ({ ...f, has: hash(id + f.code) % 3 !== 0, available: hash(id + f.code) % 2 === 0 })),
      nearby: mockLibraries.map(mark),
    }
  }
  const params = { isbn: id, region: region.sido || '11', pageSize: 10 }
  if (region.dtl) params.dtl_region = region.dtl
  const [favs, r] = await Promise.all([
    Promise.all(favorites.slice(0, 10).map((f) => checkBook(f, id))),
    call('libSrchByBook', params).catch(() => ({})),
  ])
  const libs = (r.libs || [])
    .map(({ lib }) => ({
      code: lib.libCode,
      name: decodeEntities(lib.libName || ''),
      address: decodeEntities(lib.address || ''),
      hours: decodeEntities(lib.operatingTime || ''),
      closed: decodeEntities(lib.closed || ''),
    }))
  return { favorites: favs, nearby: await Promise.all(libs.map((lib) => checkBook(lib, id))) }
}

// 도서관 검색: 지역 도서관 전체를 받아서 이름·주소로 거름 (정보나루 libSrch엔 키워드 검색이 없음)
export async function searchLibraries(keyword = '', region = '11') {
  const q = keyword.trim()
  const match = (lib) => !q || lib.name.includes(q) || lib.address.includes(q)
  if (USE_MOCK) {
    await wait()
    return region === '11' ? mockLibraries.filter(match) : []
  }
  const r = await call('libSrch', { region, pageSize: 500 })
  return (r.libs || [])
    .map(({ lib }) => ({
      code: lib.libCode,
      name: decodeEntities(lib.libName || ''),
      address: decodeEntities(lib.address || ''),
      tel: lib.tel || '',
      homepage: lib.homepage ? (/^https?:\/\//.test(lib.homepage) ? lib.homepage : `http://${lib.homepage}`) : '',
      hours: decodeEntities(lib.operatingTime || ''),
      closed: decodeEntities(lib.closed || ''),
    }))
    .filter(match)
}

// 지역 목록 (지역 코드 + 타일맵 위치)
export async function getRegions() {
  return mockRegions
}

// 지역별 강세 장르 (계산은 functions/_regionGenres.js)
// 서버 예약 작업이 매일 새벽 미리 계산해 둔 결과(/api/region-genres)를 먼저 쓰고, 아직 없으면 정보나루에서 직접 계산
// 반환값: { top: [[장르, %]...], sub: { genre, items } | null, books: 그 지역 인기 대출 1~3위 }
const regionCache = {}

// 저장된 결과가 없을 때 직접: 강원처럼 시도로는 0권인 지역은 시군별로 받아 합침
async function regionDocs(code) {
  const range = recentRange(REGION_DAYS)
  if (!SPLIT_REGIONS.includes(code)) {
    const r = await call('loanItemSrch', { region: code, ...range, pageSize: 100 })
    return (r.docs || []).map((d) => d.doc)
  }
  const lists = await Promise.all(
    (DTL[code] || []).map(([dtl]) =>
      call('loanItemSrch', { dtl_region: dtl, ...range, pageSize: SPLIT_PAGE_SIZE })
        .then((r) => (r.docs || []).map((d) => d.doc))
        .catch(() => [])
    )
  )
  return mergeDocs(lists)
}

export async function getRegionGenres(code) {
  if (USE_MOCK) {
    await wait(100)
    const books = [...mockBooks].sort((a, b) => hash(a.id + code) - hash(b.id + code)).slice(0, 3)
    return { top: mockRegions.find((r) => r.code === code)?.genres || [], sub: null, books }
  }
  if (regionCache[code]) return regionCache[code]

  let summary = await fetch(`${API_BASE}/api/region-genres?code=${code}`)
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null)
  if (!summary) summary = summarizeRegion(await regionDocs(code))
  const result = { top: summary.top, sub: summary.sub, books: uniqueBooks(summary.docs.map(toBook)).slice(0, 3) }
  regionCache[code] = result
  return result
}

// 다른 사람들의 한줄평: 실제 기능 전까지 예시 데이터 모드에서만 (가짜 기록을 실제처럼 보이면 안 돼서)
// 실제로 하려면 공개 동의, 신고·숨기기가 필요 (스토어 정책: 사용자 작성 콘텐츠)
export function getReviews(id) {
  return USE_MOCK ? mockReviews(id) : []
}
