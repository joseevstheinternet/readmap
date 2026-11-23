// 나의 독서 상태. 일단 localStorage, 나중에 Firestore로
import { createContext, useContext, useEffect, useState } from 'react'
import { colorFromId } from '../lib/utils.js'
import { sampleFinished } from '../data/mock.js'

const KEY = 'readmap:v1'
// reading: 읽는 중인 책 { [id]: { 책 정보, logs: [{ page, date }] (최신순) } }
// mode: 화면 모드 'light' | 'dark' | 'auto'(기기 설정)
const initial = { color: null, mode: 'auto', finished: [], reading: {}, libraries: [] }

function load() {
  try {
    return { ...initial, ...JSON.parse(localStorage.getItem(KEY)) }
  } catch {
    return initial
  }
}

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
    setColor: (color) => setState((s) => ({ ...s, color })),
    setMode: (mode) => setState((s) => ({ ...s, mode })),

    // record: { review, quote } — 완독하면 읽는 중 목록에서 빠짐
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
                  pages: book.pages || 300,
                  coverColor: book.coverColor || colorFromId(book.id),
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
            coverColor: book.coverColor || colorFromId(book.id),
            logs: [{ page, date: new Date().toISOString() }, ...(s.reading[book.id]?.logs || [])],
          },
        },
      })),

    removeFinished: (id) => setState((s) => ({ ...s, finished: s.finished.filter((f) => f.id !== id) })),

    toggleLibrary: (lib) =>
      setState((s) =>
        s.libraries.some((l) => l.code === lib.code)
          ? { ...s, libraries: s.libraries.filter((l) => l.code !== lib.code) }
          : { ...s, libraries: [...s.libraries, { code: lib.code, name: lib.name, address: lib.address }] }
      ),

    fillSample: () => setState((s) => ({ ...s, finished: sampleFinished() })),
  }

  return <ReadingContext.Provider value={{ state, ...actions }}>{children}</ReadingContext.Provider>
}

export function useReading() {
  return useContext(ReadingContext)
}
