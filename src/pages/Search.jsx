import { useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { searchBooks, searchByKeyword, searchLibraries, getRegions, getTitlePool, suggestTitles } from '../api/library.js'
import { hasBareJamo, matchRank } from '../lib/hangul.js'
import { useReading } from '../store/reading.jsx'
import { BookRow } from '../components/Book.jsx'
import { Seg } from '../components/Seg.jsx'
import { StarButton, OpenBadge, SearchIcon, ArrowIcon, BarcodeIcon, CloseIcon, CheckIcon, BookmarkIcon } from '../components/Icons.jsx'
import { BarcodeScanner } from '../components/BarcodeScanner.jsx'
import { useNow } from '../lib/useNow.js'
import { ViewTabs, usePaneClass } from '../components/ViewTabs.jsx'
import { Select } from '../components/Select.jsx'
import { addRecent, clearRecent, loadRecent, removeRecent } from '../lib/recentSearch.js'
import { LinesSkeleton, RowSkeleton } from '../components/Skeleton.jsx'

const LIB_LIMIT = 50
const TABS = [['book', '책'], ['lib', '도서관']]

export default function Search() {
  const [params, setParams] = useSearchParams()
  const type = params.get('type') === 'lib' ? 'lib' : 'book'
  const pane = usePaneClass(TABS, type)

  return (
    <>
      <ViewTabs tabs={TABS} value={type} onChange={(key) => setParams(key === 'lib' ? { type: 'lib' } : {})} />
      <div className={pane} key={type}>
        {type === 'book' && <BookSearch params={params} setParams={setParams} />}
        {type === 'lib' && <LibrarySearch params={params} setParams={setParams} />}
      </div>
    </>
  )
}

// 찾는 방법: 제목·저자 / 키워드 (책 상세 키워드를 누르면 by=keyword로 들어옴)
const MODES = [['title', '제목·저자'], ['keyword', '키워드']]
const HINT = { title: '예: 한강, 작별하지 않는다', keyword: '예: 위로, 여행, 우주, 성장' }

function BookSearch({ params, setParams }) {
  const q = params.get('q') || ''
  const by = params.get('by') === 'keyword' ? 'keyword' : 'title'
  const [result, setResult] = useState({ status: 'idle', items: [] })
  const pane = usePaneClass(MODES, by) // 결과도 책/도서관 탭처럼 방향 따라 슉
  const [recent, setRecent] = useState(loadRecent)
  const [text, setText] = useState(q) // 입력칸 글자 (x 버튼 보이려고 직접 관리)
  const navigate = useNavigate()
  // 바코드 화면은 주소(scan=1)로 열어서 안드로이드 뒤로가기로도 닫히게
  const scanning = params.get('scan') === '1'
  const openScan = () => setParams({ ...Object.fromEntries(params), scan: '1' })
  const closeScan = () => {
    const next = Object.fromEntries(params)
    delete next.scan
    setParams(next, { replace: true })
  }
  const inputRef = useRef(null)
  useEffect(() => setText(q), [q])
  const [focused, setFocused] = useState(false)
  const suggestions = useSuggestions(text, by === 'title' && focused && text.trim() !== q)

  useEffect(() => {
    if (!q) return setResult({ status: 'idle', items: [] })
    let alive = true // 검색어 바뀌면 이전 응답 무시
    setResult({ status: 'loading', items: [] })
    setRecent(addRecent(q, by))
    ;(by === 'keyword' ? searchByKeyword(q) : searchBooks(q))
      .then((items) => alive && setResult({ status: 'done', items }))
      .catch((e) => alive && setResult({ status: 'error', items: [], message: e.message }))
    return () => {
      alive = false
    }
  }, [q, by])

  const go = (value, mode) => setParams({ ...(value ? { q: value } : {}), ...(mode === 'keyword' ? { by: 'keyword' } : {}) })

  function onSubmit(e) {
    e.preventDefault()
    go(new FormData(e.currentTarget).get('q').trim(), by)
    inputRef.current?.blur() // 결과 볼 수 있게 키보드 내림
  }

  // 자동완성 고르면 그 제목으로 바로 검색
  function pick(title) {
    setText(title)
    go(title, 'title')
    inputRef.current?.blur()
  }

  return (
    <>
      {/* 찾으면 바로 책 상세로 (바코드 화면은 기록에서 빼고 이동) */}
      {scanning && <BarcodeScanner onClose={closeScan} onFound={(isbn) => navigate(`/book/${isbn}`, { replace: true })} />}
      <form onSubmit={onSubmit} className="searchbar">
        <div className="search-field">
          <input
            ref={inputRef}
            name="q"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
            autoComplete="off"
            placeholder={by === 'keyword' ? '키워드로 검색' : '책 제목, 저자로 검색'} autoFocus={!q} />
          {/* 지우면 검색 전 화면(최근 검색어)으로 돌아가고 바로 다시 입력할 수 있게 */}
          {/* 입력칸은 검색어 없이 들어왔을 때만 자동 포커스 (키워드 눌러 결과로 바로 오면 키보드 안 올림) */}
          {/* 비어 있으면 바코드로 찾기, 글자가 있으면 지우기 */}
          {!text && (
            <button type="button" className="search-scan" aria-label="책 바코드로 찾기" onClick={openScan}>
              <BarcodeIcon size={22} />
            </button>
          )}
          {text && (
            <button
              type="button"
              className="search-clear"
              aria-label="검색어 지우기"
              onClick={() => {
                setText('')
                go('', by)
                inputRef.current?.focus()
              }}
            >
              <CloseIcon size={14} />
            </button>
          )}
        </div>
        <button className="btn primary search-btn" aria-label="검색"><SearchIcon size={20} /></button>
      </form>
      {/* 자동완성: 치는 동안 입력칸 아래에. 누르는 순간 입력칸 포커스가 빠져 목록이 닫히지 않게 pointerdown은 막음 */}
      {suggestions.length > 0 && (
        <ul className="suggest" onPointerDown={(e) => e.preventDefault()}>
          {suggestions.map((s) => (
            <li key={s.title}>
              <button type="button" onClick={() => pick(s.title)}>
                <SearchIcon size={18} />
                <span className="suggest-title">{s.title}</span>
                {s.author && <span className="suggest-author">{s.author}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {suggestions.length === 0 && (
      <>
      {/* 방법을 바꾸면 같은 검색어로 바로 다시 찾음. 흰 바탕(thumb)이 고른 쪽으로 미끄러짐 */}
      <Seg className="search-mode" options={MODES} value={by} onChange={(key) => go(q, key)} label="찾는 방법" />

      <div className={pane} key={by}>
        {/* 검색 전: 최근 검색어가 있으면 그걸, 없으면 예시 */}
        {result.status === 'idle' &&
          (recent.length ? (
            <div className="recent">
              <div className="section-head">
                <span className="muted small">최근 검색어</span>
                <button type="button" className="text-btn" onClick={() => setRecent(clearRecent())}>모두 삭제</button>
              </div>
              <div className="recent-list">
                {recent.map((r) => (
                  <span key={`${r.by}:${r.q}`} className="recent-chip">
                    <button type="button" onClick={() => go(r.q, r.by)}>
                      {r.by === 'keyword' && <span className="recent-kw">#</span>}
                      {r.q}
                    </button>
                    <button type="button" className="recent-x" aria-label={`${r.q} 삭제`} onClick={() => setRecent(removeRecent(r.q, r.by))}><CloseIcon size={12} /></button>
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <p className="muted">{HINT[by]}</p>
          ))}
        {result.status === 'loading' && <RowSkeleton />}
        {result.status === 'error' && <p className="error">{result.message}</p>}
        {result.status === 'done' && (
          <>
            <p className="muted small result-count">
              {by === 'keyword' ? `키워드 ‘${q}’` : `‘${q}’`} 검색 결과 {result.items.length}권
            </p>
            {result.items.length === 0 && (
              <div className="empty">
                <p>검색 결과가 없습니다.</p>
                <p className="muted small">{by === 'keyword' ? '다른 키워드로 찾거나 제목·저자로 바꿔 보세요.' : '띄어쓰기를 바꾸거나 키워드로 찾아 보세요.'}</p>
              </div>
            )}
            <div className="list">
              {result.items.map((b) => <BookRow key={b.id} book={b}><MyStatus id={b.id} /></BookRow>)}
            </div>
          </>
        )}
      </div>
      </>
      )}
    </>
  )
}

// 자동완성 목록: 제목으로만 맞춤 (작가·출판사로는 안 띄움)
// 제목 맨 앞부터 맞는 것 먼저, 그다음 중간 단어부터 맞는 것. 같은 순위 안에서는 내 기록·최근 검색어 → 많이 빌린 책 → 서버 제목 검색 순, 8개
// 초성('ㅌㅌ')이나 치는 중인 글자는 가진 목록에서만 맞추고, 완성된 글자면 서버에도 물어봄 (0.25초 멈췄을 때)
function useSuggestions(text, on) {
  const { state } = useReading()
  const [pool, setPool] = useState([])
  const [remote, setRemote] = useState([])
  const q = text.trim()

  useEffect(() => {
    if (on && !pool.length) getTitlePool().then(setPool)
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setRemote([])
    if (!on || q.length < 2 || hasBareJamo(q)) return
    let alive = true
    const t = setTimeout(() => suggestTitles(q).then((list) => alive && setRemote(list)).catch(() => {}), 250)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [q, on])

  if (!on || !q) return []
  const mine = [
    ...state.finished,
    ...Object.values(state.reading || {}),
    ...(state.loans || []),
    ...loadRecent().filter((r) => r.by === 'title').map((r) => ({ title: r.q })),
  ].map((b) => ({ title: b.title, author: b.author }))
  const seen = new Set()
  return [...mine, ...pool, ...remote]
    .map((b, order) => ({ ...b, rank: b.title ? matchRank(b.title, q) : -1, order }))
    .filter((b) => b.rank >= 0 && !seen.has(b.title) && seen.add(b.title))
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .slice(0, 8)
}

// 지역 선택 + 이름/주소 검색. 지역 전체 목록을 받아서 화면에서 거름
function LibrarySearch({ params, setParams }) {
  const q = params.get('q') || ''
  const { state, toggleLibrary } = useReading()
  const region = params.get('region') || state.region?.sido || '11'
  const [regions, setRegions] = useState([])
  const [result, setResult] = useState({ status: 'loading', items: [] })
  const now = useNow()

  useEffect(() => {
    getRegions().then(setRegions)
  }, [])

  useEffect(() => {
    let alive = true
    setResult({ status: 'loading', items: [] })
    searchLibraries(q, region)
      .then((items) => alive && setResult({ status: 'done', items }))
      .catch((e) => alive && setResult({ status: 'error', items: [], message: e.message }))
    return () => {
      alive = false
    }
  }, [q, region])

  function update(next) {
    const merged = { type: 'lib', region, q, ...next }
    if (!merged.q) delete merged.q
    setParams(merged)
  }

  function onSubmit(e) {
    e.preventDefault()
    update({ q: new FormData(e.currentTarget).get('q').trim() })
  }

  return (
    <>
      <form onSubmit={onSubmit} className="searchbar">
        <Select label="지역" value={region} onChange={(v) => update({ region: v })} options={regions.map((r) => ({ value: r.code, label: r.name }))} />
        <input name="q" defaultValue={q} key={q} placeholder="도서관 이름, 동네" />
        <button className="btn primary search-btn" aria-label="검색"><SearchIcon size={20} /></button>
      </form>

      {result.status === 'loading' && <LinesSkeleton lines={4} />}
      {result.status === 'error' && <p className="error">{result.message}</p>}
      {result.status === 'done' && (
        <>
          <p className="muted small center">
            {q ? `‘${q}’ ` : ''}도서관 {result.items.length}곳
            {result.items.length > LIB_LIMIT && ` 중 상위 ${LIB_LIMIT}곳 표시`}
          </p>
          {result.items.length === 0 && (
            <div className="empty">
              <p>조건에 맞는 도서관이 없습니다.</p>
              <p className="muted small">지역을 바꾸거나 이름의 일부만 입력해 보세요.</p>
            </div>
          )}
          <div className="list lib-cards">
            {result.items.slice(0, LIB_LIMIT).map((lib) => {
              const saved = state.libraries.some((l) => l.code === lib.code)
              return (
                <div key={lib.code} className="card lib-item">
                  <div className="lib-item-head">
                    <div className="lib-name">
                      <h3>{lib.name}</h3>
                      <OpenBadge hours={lib.hours} closed={lib.closed} now={now} />
                    </div>
                    <StarButton id={lib.code} on={saved} onClick={() => toggleLibrary(lib)} />
                  </div>
                  {/* 주소·운영·휴관 세 줄은 한 묶음으로 촘촘하게 */}
                  <div className="lib-meta-group">
                    <p className="lib-meta">{lib.address}</p>
                    {lib.hours && <p className="lib-meta">운영 {lib.hours}</p>}
                    {lib.closed && <p className="lib-meta">휴관 {lib.closed}</p>}
                  </div>
                  {(lib.tel || lib.homepage) && (
                    <div className="lib-links">
                      {lib.tel && <span>{lib.tel}</span>}
                      {lib.homepage && (
                        <a className="arrow-link" href={lib.homepage} target="_blank" rel="noreferrer">홈페이지 <ArrowIcon /></a>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </>
      )}
    </>
  )
}

// 검색 결과에 내 상태: 완독 / 읽는 중 / 읽고 싶은 책 (같은 책을 다시 찾았을 때 바로 알게)
function MyStatus({ id }) {
  const { state } = useReading()
  if (state.finished.some((f) => f.id === id)) return <span className="tag mine"><CheckIcon size={12} />완독</span>
  if (state.reading?.[id]) return <span className="tag mine">읽는 중</span>
  if ((state.wishlist || []).some((w) => w.id === id)) return <span className="tag mine"><BookmarkIcon on size={12} />읽고 싶은 책</span>
  return null
}
