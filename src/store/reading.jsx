// 나의 독서 상태. 이 기기(localStorage)에 먼저 저장하고, 바뀐 것만 서버(D1)에도 올림
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { colorFromId, toDay } from '../lib/utils.js'
import { sampleFinished } from '../data/mock.js'
import { USE_MOCK } from '../api/library.js'
import { EMPTY, SyncOff, diff, fetchMe, forgetAccount, getAccount, pushChanges, register, toSyncable } from '../api/me.js'

const KEY = 'readmap:v1'
const PENDING_KEY = 'readmap:sync-pending' // 서버에 아직 못 올린 변경이 있음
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

  useServerSync(state, setState)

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

// ── 서버 동기화 ──
// 1) 켤 때: 계정이 없으면 만들고 이 기기 기록을 통째로 올림
//          계정이 있으면 서버 기록을 받아옴 (단, 못 올린 변경이 남아 있으면 이 기기 기록이 우선)
// 2) 그 뒤: 기록이 바뀔 때마다 0.8초 모아서 바뀐 것만 올림, 실패하면 15초 뒤 다시
function useServerSync(state, setState) {
  const synced = useRef(null) // 서버와 마지막으로 맞춘 모양 (null = 아직 연결 전)
  const account = useRef(null)
  const [retry, setRetry] = useState(0)
  const [off, setOff] = useState(USE_MOCK)

  const pending = (on) => {
    try {
      on ? localStorage.setItem(PENDING_KEY, '1') : localStorage.removeItem(PENDING_KEY)
    } catch {
      /* 무시 */
    }
  }

  // 1) 켤 때 한 번 (실패하면 retry가 바뀌며 다시)
  useEffect(() => {
    if (off || synced.current) return
    let stop = false
    ;(async () => {
      try {
        account.current = getAccount()
        if (!account.current) {
          account.current = await register()
          synced.current = EMPTY // 빈 서버 → 아래 2)에서 이 기기 기록 전부 올라감
          setRetry((n) => n + 1)
          return
        }
        const server = await fetchMe(account.current)
        if (stop) return
        synced.current = toSyncable({ ...server.settings, ...server }, isSample)
        if (localStorage.getItem(PENDING_KEY)) {
          setRetry((n) => n + 1) // 못 올린 게 있음 → 이 기기 기록 기준으로 차이만 올림
        } else {
          // 서버 기록으로 맞춤 (설정은 서버에 없으면 이 기기 값 유지, 예시 기록은 이 기기 것 유지)
          const st = server.settings
          setState((s) => ({
            ...s,
            color: st.color ?? s.color,
            palette: st.palette ?? s.palette,
            mode: st.mode || s.mode,
            region: st.region ?? s.region,
            finished: [...server.finished, ...s.finished.filter(isSample)],
            reading: server.reading,
            libraries: server.libraries,
          }))
        }
      } catch (e) {
        if (stop) return
        if (e instanceof SyncOff) return setOff(true)
        if (e.status === 401) {
          forgetAccount() // 서버에 계정이 없어짐 → 새로 만들고 이 기기 기록을 올림
          pending(true)
        }
        setTimeout(() => setRetry((n) => n + 1), 15000)
      }
    })()
    return () => {
      stop = true
    }
  }, [off, retry]) // eslint-disable-line react-hooks/exhaustive-deps

  // 2) 바뀔 때마다 차이만 올림
  useEffect(() => {
    if (off || !synced.current || !account.current) return
    const next = toSyncable(state, isSample)
    const changes = diff(synced.current, next)
    if (!changes) return pending(false)
    pending(true)
    const timer = setTimeout(async () => {
      try {
        await pushChanges(account.current, changes)
        synced.current = next
        pending(false)
      } catch (e) {
        if (e instanceof SyncOff) return setOff(true)
        setTimeout(() => setRetry((n) => n + 1), 15000)
      }
    }, 800)
    return () => clearTimeout(timer)
  }, [state, retry, off])
}

export function useReading() {
  return useContext(ReadingContext)
}
