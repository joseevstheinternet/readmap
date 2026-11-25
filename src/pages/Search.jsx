import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { searchBooks, searchLibraries, getRegions } from '../api/library.js'
import { useReading } from '../store/reading.jsx'
import { BookRow } from '../components/Book.jsx'
import { StarButton, OpenBadge, SearchIcon, ArrowIcon } from '../components/Icons.jsx'
import { useNow } from '../lib/useNow.js'
import { ViewTabs, usePaneClass } from '../components/ViewTabs.jsx'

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

function BookSearch({ params, setParams }) {
  const q = params.get('q') || ''
  const [result, setResult] = useState({ status: 'idle', items: [] })

  useEffect(() => {
    if (!q) return setResult({ status: 'idle', items: [] })
    let alive = true // 검색어 바뀌면 이전 응답 무시
    setResult({ status: 'loading', items: [] })
    searchBooks(q)
      .then((items) => alive && setResult({ status: 'done', items }))
      .catch((e) => alive && setResult({ status: 'error', items: [], message: e.message }))
    return () => {
      alive = false
    }
  }, [q])

  function onSubmit(e) {
    e.preventDefault()
    const value = new FormData(e.currentTarget).get('q').trim()
    setParams(value ? { q: value } : {})
  }

  return (
    <>
      <form onSubmit={onSubmit} className="searchbar">
        <input name="q" defaultValue={q} key={q} placeholder="책 제목, 저자, 장르" autoFocus />
        <button className="btn primary search-btn" aria-label="검색"><SearchIcon size={20} /></button>
      </form>

      {result.status === 'idle' && <p className="muted">예: 한강, 소설, 우주, 위로</p>}
      {result.status === 'loading' && <p className="muted">찾는 중…</p>}
      {result.status === 'error' && <p className="error">{result.message}</p>}
      {result.status === 'done' && (
        <>
          <p className="muted small">‘{q}’ 검색 결과 {result.items.length}권</p>
          {result.items.length === 0 && <p className="empty">검색 결과가 없습니다. 다른 검색어를 입력해 주세요.</p>}
          <div className="list">
            {result.items.map((b) => <BookRow key={b.id} book={b} />)}
          </div>
        </>
      )}
    </>
  )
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
        <select value={region} onChange={(e) => update({ region: e.target.value })} aria-label="지역">
          {regions.map((r) => (
            <option key={r.code} value={r.code}>{r.name}</option>
          ))}
        </select>
        <input name="q" defaultValue={q} key={q} placeholder="도서관 이름, 동네" />
        <button className="btn primary search-btn" aria-label="검색"><SearchIcon size={20} /></button>
      </form>

      {result.status === 'loading' && <p className="muted">찾는 중…</p>}
      {result.status === 'error' && <p className="error">{result.message}</p>}
      {result.status === 'done' && (
        <>
          <p className="muted small center">
            {q ? `‘${q}’ ` : ''}도서관 {result.items.length}곳
            {result.items.length > LIB_LIMIT && ` 중 상위 ${LIB_LIMIT}곳 표시`}
          </p>
          {result.items.length === 0 && <p className="empty">검색 결과가 없습니다.</p>}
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
