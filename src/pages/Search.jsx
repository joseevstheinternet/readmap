import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { searchBooks } from '../api/library.js'
import { BookRow } from '../components/Book.jsx'

export default function Search() {
  const [params, setParams] = useSearchParams()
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
      <h1 className="page-title">검색</h1>
      <form onSubmit={onSubmit} className="searchbar">
        <input name="q" defaultValue={q} key={q} placeholder="책 제목, 저자, 장르" autoFocus />
        <button className="btn primary">검색</button>
      </form>

      {result.status === 'idle' && <p className="muted">예: 한강, 소설, 우주, 위로</p>}
      {result.status === 'loading' && <p className="muted">찾는 중…</p>}
      {result.status === 'error' && <p className="error">{result.message}</p>}
      {result.status === 'done' && (
        <>
          <p className="muted small">‘{q}’ 검색 결과 {result.items.length}권</p>
          {result.items.length === 0 && <p className="empty">찾는 책이 없어요. 다른 단어로 검색해 보세요.</p>}
          <div className="list">
            {result.items.map((b) => <BookRow key={b.id} book={b} />)}
          </div>
        </>
      )}
    </>
  )
}
