// 데이터 접근은 전부 여기서. 목업/실제 API 분기도 여기서만 처리
import { mockBooks, mockRegions, mockLibraries, mockPageLogs } from '../data/mock.js'
import { hash } from '../lib/utils.js'

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms))

async function call(endpoint, params = {}) {
  const res = await fetch(`/api/library/${endpoint}?${new URLSearchParams(params)}`)
  if (!res.ok) throw new Error(`정보나루 요청 실패 (${res.status})`)
  const data = await res.json()
  return data.response
}

// 정보나루 doc → 앱 내부 book 객체
function toBook(doc) {
  return {
    id: doc.isbn13,
    title: doc.bookname,
    author: doc.authors,
    publisher: doc.publisher,
    year: doc.publication_year,
    cover: doc.bookImageURL || null,
    genre: doc.class_nm?.split('>')[0]?.trim() || '',
    loanCount: Number(doc.loan_count || 0),
    description: doc.description || '',
  }
}

export async function getPopularBooks() {
  if (USE_MOCK) {
    await wait()
    return [...mockBooks].sort((a, b) => b.loanCount - a.loanCount)
  }
  const r = await call('loanItemSrch', { pageSize: 20 })
  return (r.docs || []).map((d) => toBook(d.doc))
}

export async function searchBooks(keyword) {
  if (USE_MOCK) {
    await wait()
    const q = keyword.trim()
    return mockBooks.filter((b) => [b.title, b.author, b.genre, ...b.tags].some((t) => t.includes(q)))
  }
  const r = await call('srchBooks', { keyword, pageSize: 20 })
  return (r.docs || []).map((d) => toBook(d.doc))
}

export async function getBook(id) {
  if (USE_MOCK) {
    await wait(150)
    const book = mockBooks.find((b) => b.id === id)
    if (!book) throw new Error('책을 찾을 수 없어요')
    return book
  }
  const r = await call('srchDtlList', { isbn13: id, loaninfoYN: 'N' })
  const book = r.detail?.[0]?.book
  if (!book) throw new Error('책을 찾을 수 없어요')
  return toBook(book)
}

// 소장 도서관 + 대출 가능 여부
export async function getLibrariesWithBook(id, region = '11') {
  if (USE_MOCK) {
    await wait()
    return mockLibraries.map((lib) => ({ ...lib, available: hash(id + lib.code) % 2 === 0 }))
  }
  const r = await call('libSrchByBook', { isbn: id, region, pageSize: 5 })
  const libs = (r.libs || []).map(({ lib }) => ({ code: lib.libCode, name: lib.libName, address: lib.address }))
  return Promise.all(
    libs.map(async (lib) => {
      try {
        const e = await call('bookExist', { libCode: lib.code, isbn13: id })
        return { ...lib, available: e.result?.loanAvailable === 'Y' }
      } catch {
        return { ...lib, available: null }
      }
    })
  )
}

// 지역 목록 (지역 코드 + 타일맵 위치)
export async function getRegions() {
  return mockRegions
}

// 지역별 강세 장르: 그 지역 인기 대출 상위 100권의 KDC 대분류 비율 (상위 3개)
// 1위 장르가 DOMINANT_PCT% 이상이면 그 장르를 한 단계 세분한 상위 3개도 같이 반환
// 반환값: { top: [[장르, %]...], sub: { genre, items: [[세부장르, 장르 내 %]...] } | null }
const DOMINANT_PCT = 50
const regionCache = {}

function topN(counts, total, n = 3) {
  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, c]) => [name, Math.round((c / total) * 100)])
}

export async function getRegionGenres(code) {
  if (USE_MOCK) {
    await wait(100)
    return { top: mockRegions.find((r) => r.code === code)?.genres || [], sub: null }
  }
  if (regionCache[code]) return regionCache[code]

  const r = await call('loanItemSrch', { region: code, pageSize: 100 })
  // class_nm 예: "문학 > 한국문학 > 소설"
  const paths = (r.docs || []).map((d) => (d.doc.class_nm || '').split('>').map((s) => s.trim()))
  const counts = {}
  for (const [genre] of paths) {
    if (genre) counts[genre] = (counts[genre] || 0) + 1
  }
  const top = topN(counts, paths.length || 1)

  let sub = null
  const [first] = top
  if (first && first[1] >= DOMINANT_PCT) {
    const subCounts = {}
    for (const [genre, detail] of paths) {
      if (genre === first[0] && detail) subCounts[detail] = (subCounts[detail] || 0) + 1
    }
    const items = topN(subCounts, counts[first[0]])
    if (items.length > 0) sub = { genre: first[0], items }
  }

  const result = { top, sub }
  regionCache[code] = result
  return result
}

// TODO: Firebase 붙이면 실제 로그로 교체
export function getPageLogs(id, pages) {
  return mockPageLogs(id, pages)
}

// TODO: Claude API + 정보나루 MCP로 교체 (지금은 태그 매칭)
export async function aiSearch(query) {
  await wait(500)
  return mockBooks
    .map((b) => {
      const matched = b.tags.filter((t) => query.includes(t))
      if (query.includes(b.genre)) matched.push(b.genre)
      return { book: b, matched }
    })
    .filter((r) => r.matched.length > 0)
    .sort((a, b) => b.matched.length - a.matched.length)
    .slice(0, 4)
}
