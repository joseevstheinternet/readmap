// 나의 독서 상태. 일단 localStorage, 나중에 Firestore로
import { createContext, useContext, useEffect, useState } from 'react'
import { colorFromId } from '../lib/utils.js'
import { sampleFinished } from '../data/mock.js'

const KEY = 'readmap:v1'
const initial = { color: null, finished: [], logs: {}, libraries: [] }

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

    addFinished: (book) =>
      setState((s) =>
        s.finished.some((f) => f.id === book.id)
          ? s
          : {
              ...s,
              finished: [
                ...s.finished,
                {
                  id: book.id, title: book.title, author: book.author, genre: book.genre,
                  pages: book.pages || 300,
                  coverColor: book.coverColor || colorFromId(book.id),
                  date: new Date().toISOString(),
                },
              ],
            }
      ),

    removeFinished: (id) => setState((s) => ({ ...s, finished: s.finished.filter((f) => f.id !== id) })),

    addLog: (bookId, page) =>
      setState((s) => ({
        ...s,
        logs: { ...s.logs, [bookId]: [{ page, date: new Date().toISOString() }, ...(s.logs[bookId] || [])] },
      })),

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
