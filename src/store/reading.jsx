// 나의 독서 상태. 일단 localStorage, 나중에 Firestore로
import { createContext, useContext, useEffect, useState } from 'react'
import { colorFromId, toDay } from '../lib/utils.js'
import { sampleFinished } from '../data/mock.js'

const KEY = 'readmap:v1'
// reading: 읽는 중인 책 { [id]: { 책 정보, startDate: 'YYYY-MM-DD', logs: [{ page, date }] (최신순) } }
// finished: 다 읽은 책 [{ 책 정보, startDate: 'YYYY-MM-DD', date: 완독일 ISO, review, quote }]
// mode: 화면 모드 'light' | 'dark' | 'auto'(기기 설정)
const initial = { color: null, palette: null, region: null, mode: 'auto', finished: [], reading: {}, libraries: [] }

function load() {
  try {
    return { ...initial, ...JSON.parse(localStorage.getItem(KEY)) }
  } catch {
    return initial
  }
}

export const isSample = (f) => f.sample || /^b\d{2}$/.test(f.id)

const ReadingContext = createContext(null)

export function ReadingProvider({ children }) {
  const [state, setState] = useState(load)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      /* 저장 불가 환경이면 메모리에만 유지 */
    }
  }, [state])

  const actions = {
    // palette를 같이 넘기면 세트도 바꿈, 안 넘기면 세트는 그대로 (hex 직접 입력)
    setColor: (color, palette) => setState((s) => ({ ...s, color, palette: palette || s.palette })),
    setMode: (mode) => setState((s) => ({ ...s, mode })),
    // region: { sido: '11', dtl: '11180' } (dtl ''이면 시도 전체)
    setRegion: (region) => setState((s) => ({ ...s, region })),

    // record: { review, quote, startDate, date } — 완독하면 읽는 중 목록에서 빠짐
    addFinished: (book, record = {}) =>
      setState((s) =>
        s.finished.some((f) => f.id === book.id)
          ? s
          : {
              ...s,
              reading: Object.fromEntries(Object.entries(s.reading).filter(([k]) => k !== book.id)),
              finished: [
                ...s.finished,
                {
                  id: book.id, title: book.title, author: book.author, genre: book.genre,
                  pages: book.pages || s.reading[book.id]?.pages || 300,
                  cover: book.cover || null,
                  coverColor: book.coverColor || colorFromId(book.id),
                  startDate: s.reading[book.id]?.startDate || toDay(),
                  date: new Date().toISOString(),
                  ...record,
                },
              ],
            }
      ),

    updateFinished: (id, patch) =>
      setState((s) => ({ ...s, finished: s.finished.map((f) => (f.id === id ? { ...f, ...patch } : f)) })),

    logPage: (book, page) =>
      setState((s) => ({
        ...s,
        reading: {
          ...s.reading,
          [book.id]: {
            id: book.id, title: book.title, author: book.author,
            pages: book.pages || s.reading[book.id]?.pages || null,
            cover: book.cover || s.reading[book.id]?.cover || null,
            coverColor: book.coverColor || colorFromId(book.id),
            startDate: s.reading[book.id]?.startDate || toDay(),
            logs: [{ page, date: new Date().toISOString() }, ...(s.reading[book.id]?.logs || [])],
          },
        },
      })),

    // 읽는 중 시작일 직접 수정
    setReadingStart: (id, startDate) =>
      setState((s) => (s.reading[id] ? { ...s, reading: { ...s.reading, [id]: { ...s.reading[id], startDate } } } : s)),

    removeFinished: (id) => setState((s) => ({ ...s, finished: s.finished.filter((f) => f.id !== id) })),

    toggleLibrary: (lib) =>
      setState((s) =>
        s.libraries.some((l) => l.code === lib.code)
          ? { ...s, libraries: s.libraries.filter((l) => l.code !== lib.code) }
          : { ...s, libraries: [...s.libraries, { code: lib.code, name: lib.name, address: lib.address, hours: lib.hours || '', closed: lib.closed || '' }] }
      ),

    fillSample: (books) => setState((s) => ({ ...s, finished: sampleFinished(books) })),
    // 샘플 기록만 지움 (예전 목업 샘플은 b01 같은 id로 구분)
    clearSample: () => setState((s) => ({ ...s, finished: s.finished.filter((f) => !isSample(f)) })),
  }

  return <ReadingContext.Provider value={{ state, ...actions }}>{children}</ReadingContext.Provider>
}

export function useReading() {
  return useContext(ReadingContext)
}
