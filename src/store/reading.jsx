// 나의 독서 상태. 이 기기(localStorage)에 먼저 저장하고, 바뀐 것만 서버(D1)에도 올림
import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { addDays, colorFromId, toDay } from '../lib/utils.js'
import { USE_MOCK } from '../api/library.js'
import {
  EMPTY, SyncOff, claimLinkCode, createLinkCode, deleteMe, diff, fetchMe, forgetAccount, getAccount, pushChanges, register, saveAccount, toSyncable,
} from '../api/me.js'

const KEY = 'readmap:v1'
const PENDING_KEY = 'readmap:sync-pending' // 서버에 아직 못 올린 변경이 있음
// reading: 읽는 중인 책 { [id]: { 책 정보, startDate: 'YYYY-MM-DD', logs: [{ page, date }] (최신순) } }
// finished: 다 읽은 책 [{ 책 정보, startDate: 'YYYY-MM-DD', date: 완독일 ISO, review, quote }]
// mode: 화면 모드 'light' | 'dark' | 'auto'(기기 설정)
// loans: 도서관 대출 [{ id, bookId, title, author, cover, libCode, libName, loanDate, dueDate, returnedDate, extended }]
//        날짜는 모두 'YYYY-MM-DD'. 반납 전이면 returnedDate가 null. 한 책을 여러 번 빌릴 수 있어서 대출 건마다 id
// wishlist: 읽고 싶은 책 (책 상세 북마크) [{ id, title, author, cover, coverColor, addedAt }]. 다 읽으면 빠짐
const initial = { color: null, palette: null, region: null, mode: 'auto', finished: [], reading: {}, libraries: [], loans: [], wishlist: [] }

function load() {
  try {
    const saved = { ...initial, ...JSON.parse(localStorage.getItem(KEY)) }
    // 예전 '샘플로 미리보기'로 넣은 책이 남아 있으면 정리 (서버에 올라가지 않게)
    return { ...saved, finished: saved.finished.filter((f) => !f.sample) }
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

  const sync = useServerSync(state, setState)

  const actions = {
    // palette를 같이 넘기면 세트도 바꿈, 안 넘기면 세트는 그대로 (hex 직접 입력)
    setColor: (color, palette) => setState((s) => ({ ...s, color, palette: palette || s.palette })),
    setMode: (mode) => setState((s) => ({ ...s, mode })),
    // region: { sido: '11', dtl: '11180' } (dtl ''이면 시도 전체)
    setRegion: (region) => setState((s) => ({ ...s, region })),

    // record: { review, quote, startDate, date }
    // 완독해도 읽는 중 기록(쪽마다 남긴 생각·필사)은 남겨 둠. 읽는 중 목록에서는 완독한 책을 빼고 보여 줌
    addFinished: (book, record = {}) =>
      setState((s) =>
        s.finished.some((f) => f.id === book.id)
          ? s
          : {
              ...s,
              wishlist: (s.wishlist || []).filter((w) => w.id !== book.id), // 다 읽었으니 읽고 싶은 책에서 뺌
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

    // extra: { note, quote } 그 쪽에서 남긴 생각·필사 (있을 때만 저장)
    logPage: (book, page, extra = {}) =>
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
            logs: [
              { page, date: new Date().toISOString(), ...(extra.note ? { note: extra.note } : {}), ...(extra.quote ? { quote: extra.quote } : {}) },
              ...(s.reading[book.id]?.logs || []),
            ],
          },
        },
      })),

    // 쪽 기록 하나 지우기 (기록 시각으로 찾음)
    removeLog: (id, date) =>
      setState((s) =>
        s.reading[id] ? { ...s, reading: { ...s.reading, [id]: { ...s.reading[id], logs: s.reading[id].logs.filter((l) => l.date !== date) } } } : s
      ),

    // 읽는 중 시작일 직접 수정
    setReadingStart: (id, startDate) =>
      setState((s) => (s.reading[id] ? { ...s, reading: { ...s.reading, [id]: { ...s.reading[id], startDate } } } : s)),

    removeFinished: (id) => setState((s) => ({ ...s, finished: s.finished.filter((f) => f.id !== id) })),

    // 책 한 권의 기록 전부 (완독·읽는 중·대출)
    removeBook: (id) =>
      setState((s) => {
        const { [id]: _, ...reading } = s.reading
        return {
          ...s,
          finished: s.finished.filter((f) => f.id !== id),
          reading,
          loans: (s.loans || []).filter((l) => l.bookId !== id),
          wishlist: (s.wishlist || []).filter((w) => w.id !== id),
        }
      }),

    // 읽고 싶은 책 넣기/빼기 (모양·순서는 서버 loadAll과 같게: 동기화 비교용)
    toggleWish: (book) =>
      setState((s) => {
        const list = s.wishlist || []
        if (list.some((w) => w.id === book.id)) return { ...s, wishlist: list.filter((w) => w.id !== book.id) }
        const item = {
          id: book.id, title: book.title || '', author: book.author || '', cover: book.cover || null,
          coverColor: book.coverColor || colorFromId(book.id), addedAt: new Date().toISOString(),
        }
        return { ...s, wishlist: [...list, item] }
      }),

    toggleLibrary: (lib) =>
      setState((s) =>
        s.libraries.some((l) => l.code === lib.code)
          ? { ...s, libraries: s.libraries.filter((l) => l.code !== lib.code) }
          : { ...s, libraries: [...s.libraries, { code: lib.code, name: lib.name, address: lib.address, hours: lib.hours || '', closed: lib.closed || '' }] }
      ),

    // 대출 기록. 아직 안 읽은 책이면 읽는 중에도 넣음 (빌렸으면 읽을 테니까, 시작일 = 대출일)
    addLoan: (book, { libCode, libName, loanDate, dueDate }) =>
      setState((s) => {
        const loan = {
          id: crypto.randomUUID(),
          bookId: book.id, title: book.title, author: book.author || '', cover: book.cover || null,
          libCode: libCode || '', libName, loanDate, dueDate, returnedDate: null, extended: false,
        }
        const reading =
          s.reading[book.id] || s.finished.some((f) => f.id === book.id)
            ? s.reading
            : {
                ...s.reading,
                [book.id]: {
                  id: book.id, title: book.title, author: book.author, pages: book.pages || null,
                  cover: book.cover || null, coverColor: book.coverColor || colorFromId(book.id),
                  startDate: loanDate, logs: [],
                },
              }
        return { ...s, reading, loans: [...s.loans, loan] }
      }),
    returnLoan: (id, day = toDay()) => setState((s) => ({ ...s, loans: s.loans.map((l) => (l.id === id ? { ...l, returnedDate: day } : l)) })),
    // 연장: 반납 예정일 +7일 (기본)
    extendLoan: (id, days = 7) =>
      setState((s) => ({ ...s, loans: s.loans.map((l) => (l.id === id ? { ...l, dueDate: addDays(l.dueDate, days), extended: true } : l)) })),
    updateLoan: (id, patch) => setState((s) => ({ ...s, loans: s.loans.map((l) => (l.id === id ? { ...l, ...patch } : l)) })),
    removeLoan: (id) => setState((s) => ({ ...s, loans: s.loans.filter((l) => l.id !== id) })),

    // 샘플 기록만 지움 (예전 목업 샘플은 b01 같은 id로 구분)
  }

  return <ReadingContext.Provider value={{ state, ...actions, sync }}>{children}</ReadingContext.Provider>
}

// ── 서버 동기화 ──
// 1) 켤 때: 계정이 없으면 만들고 이 기기 기록을 통째로 올림
//          계정이 있으면 서버 기록을 받아옴 (단, 못 올린 변경이 남아 있으면 이 기기 기록이 우선)
//          다른 기기에서 바꾼 것도 보이게, 앱으로 다시 돌아올 때도 받아옴
// 2) 그 뒤: 기록이 바뀔 때마다 0.8초 모아서 바뀐 것만 올림, 실패하면 15초 뒤 다시
// 3) 기기 연결: 코드 만들기 / 코드 입력해서 다른 기기 기록과 합치기
const pending = (on) => {
  try {
    on ? localStorage.setItem(PENDING_KEY, '1') : localStorage.removeItem(PENDING_KEY)
  } catch {
    /* 무시 */
  }
}
const isPending = () => {
  try {
    return !!localStorage.getItem(PENDING_KEY)
  } catch {
    return false
  }
}

// 서버 기록으로 맞춘 상태 (설정은 서버에 없으면 이 기기 값 유지, 예시 기록은 이 기기 것 유지)
function withServer(s, server) {
  const st = server.settings
  return {
    ...s,
    color: st.color ?? s.color,
    palette: st.palette ?? s.palette,
    mode: st.mode || s.mode,
    region: st.region ?? s.region,
    finished: server.finished,
    reading: server.reading,
    libraries: server.libraries,
    loans: server.loans || [],
    wishlist: server.wishlist || [],
  }
}

// 두 기기 기록 합치기: 같은 책이면 서버(원래 기기) 기록, 이 기기에만 있는 건 더함
function mergeInto(s, server) {
  const base = withServer(s, server)
  const has = new Set(server.finished.map((f) => f.id))
  const libCodes = new Set(server.libraries.map((l) => l.code))
  return {
    ...base,
    finished: [...server.finished, ...s.finished.filter((f) => !has.has(f.id))].sort((a, b) => String(a.date).localeCompare(String(b.date))),
    reading: { ...Object.fromEntries(Object.entries(s.reading).filter(([id]) => !has.has(id))), ...server.reading },
    libraries: [...server.libraries, ...s.libraries.filter((l) => !libCodes.has(l.code))],
    loans: [...(server.loans || []), ...s.loans.filter((l) => !(server.loans || []).some((x) => x.id === l.id))],
    wishlist: [...(server.wishlist || []), ...(s.wishlist || []).filter((w) => !(server.wishlist || []).some((x) => x.id === w.id))],
  }
}

const serverShape = (server) => toSyncable({ ...server.settings, ...server })

function useServerSync(state, setState) {
  const synced = useRef(null) // 서버와 마지막으로 맞춘 모양 (null = 아직 연결 전)
  const account = useRef(null)
  const [retry, setRetry] = useState(0)
  const [off, setOff] = useState(USE_MOCK)

  // 서버 기록 받아오기 (못 올린 변경이 있으면 덮어쓰지 않고 차이만 올리게 둠)
  const pull = async () => {
    const server = await fetchMe(account.current)
    synced.current = serverShape(server)
    if (isPending()) setRetry((n) => n + 1)
    else setState((s) => withServer(s, server))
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
        if (!stop) await pull()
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

  // 다른 기기에서 바꾼 기록: 앱(탭)으로 다시 돌아오면 받아옴
  useEffect(() => {
    if (off) return
    const onVisible = () => {
      if (document.visibilityState === 'visible' && synced.current && account.current && !isPending()) pull().catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [off]) // eslint-disable-line react-hooks/exhaustive-deps

  // 2) 바뀔 때마다 차이만 올림
  useEffect(() => {
    if (off || !synced.current || !account.current) return
    const next = toSyncable(state)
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

  // 3) 기기 연결 / 모든 기록 삭제
  return {
    available: !off,
    // 당겨서 새로고침: 서버 기록 받아오기 (올릴 게 남아 있으면 그게 먼저라 건너뜀)
    refresh: async () => {
      if (off || !synced.current || !account.current || isPending()) return
      await pull()
    },
    // 서버 계정(연결된 기기 기록 포함)과 이 기기 기록을 모두 지우고 처음 상태로
    // 서버 삭제가 실패하면 이 기기 기록도 그대로 두고 에러를 던짐 (반쯤 지워진 상태 방지)
    deleteAll: async () => {
      const acc = account.current || getAccount()
      if (!off && acc) await deleteMe(acc)
      forgetAccount()
      localStorage.removeItem('readmap:recent-searches') // 최근 검색어도 같이
      pending(false)
      account.current = null
      synced.current = null
      setState(initial)
      if (!off) setRetry((n) => n + 1) // 빈 새 계정으로 다시 시작
    },
    // 이 기기 계정으로 연결 코드 만들기 → { code, expiresAt }
    createCode: () => {
      if (off || !account.current) return Promise.reject(new Error('not_ready'))
      return createLinkCode(account.current)
    },
    // 다른 기기에서 만든 코드 입력: 그 계정으로 갈아타고 이 기기에만 있던 기록은 합쳐서 올림
    // → 합친 뒤 다 읽은 책 수
    claimCode: async (code) => {
      if (off) throw new Error('not_ready')
      const next = await claimLinkCode(code)
      const server = await fetchMe(next)
      const old = account.current
      account.current = next
      saveAccount(next)
      synced.current = serverShape(server) // 서버 기준 차이 = 이 기기에만 있던 기록 → 2)에서 올라감
      const merged = mergeInto(state, server)
      setState(merged)
      if (old && old.id !== next.id) deleteMe(old).catch(() => {}) // 이 기기가 쓰던 예전 계정은 정리
      return merged.finished.length
    },
  }
}

export function useReading() {
  return useContext(ReadingContext)
}
