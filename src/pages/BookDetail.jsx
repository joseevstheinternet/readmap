import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getBook, getLibrariesWithBook, getPageLogs } from '../api/library.js'
import { useReading } from '../store/reading.jsx'
import { BookCover } from '../components/Book.jsx'
import { StarButton, OpenBadge } from '../components/Icons.jsx'
import { useNow } from '../lib/useNow.js'
import { formatDate } from '../lib/utils.js'

export default function BookDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state, addFinished, addLog, toggleLibrary } = useReading()
  const [book, setBook] = useState(null)
  const [libs, setLibs] = useState(null)
  const [error, setError] = useState(null)
  const [page, setPage] = useState('')
  const now = useNow()

  useEffect(() => {
    setBook(null)
    setLibs(null)
    setError(null)
    getBook(id).then(setBook).catch((e) => setError(e.message))
    getLibrariesWithBook(id).then(setLibs).catch(() => setLibs([]))
  }, [id])

  if (error) return <p className="error">{error}</p>
  if (!book) return <p className="muted">불러오는 중…</p>

  const finished = state.finished.some((f) => f.id === id)
  const logs = [
    ...(state.logs[id] || []).map((l) => ({ ...l, color: state.color, mine: true })),
    ...getPageLogs(id, book.pages),
  ].sort((a, b) => b.date.localeCompare(a.date))

  function onLog(e) {
    e.preventDefault()
    const n = Number(page)
    if (!n || n < 1) return
    addLog(id, n)
    setPage('')
  }

  return (
    <>
      <button className="back" onClick={() => navigate(-1)}>← 뒤로</button>

      <div className="detail-hero">
        <BookCover book={book} size="lg" />
        <div>
          <h1 className="detail-title">{book.title}</h1>
          {book.subtitle && <p className="detail-subtitle">{book.subtitle}</p>}
          <p className="muted">{book.author}</p>
          <p className="muted small">
            {[book.publisher, book.year, book.pages && `${book.pages}쪽`].filter(Boolean).join(' · ')}
          </p>
          {book.loanCount > 0 && <p className="small">도서관 대출 {book.loanCount.toLocaleString()}회</p>}
        </div>
      </div>

      {book.description && <p className="desc">{book.description}</p>}

      <button className={`btn full ${finished ? '' : 'primary'}`} disabled={finished} onClick={() => addFinished(book)}>
        {finished ? '책탑에 쌓았어요 ✓' : '다 읽었어요 · 책탑에 쌓기'}
      </button>

      <section>
        <h2>읽는 방법</h2>
        <div className="card">
          <h3>도서관에서 빌리기</h3>
          {!libs && <p className="muted small">소장 도서관 찾는 중…</p>}
          {libs?.length === 0 && <p className="muted small">근처에 소장한 도서관이 없어요.</p>}
          {libs?.map((lib) => {
            const saved = state.libraries.some((l) => l.code === lib.code)
            return (
              <div key={lib.code} className="lib-row">
                <div>
                  <p className="lib-name">
                    {lib.name}
                    <OpenBadge hours={lib.hours} closed={lib.closed} now={now} />
                  </p>
                  <p className="muted small">{lib.address}</p>
                </div>
                <span className={`badge ${lib.available === true ? 'ok' : lib.available === false ? 'no' : ''}`}>
                  {lib.available === true ? '대출 가능' : lib.available === false ? '대출 중' : '확인 불가'}
                </span>
                <StarButton on={saved} onClick={() => toggleLibrary(lib)} />
              </div>
            )
          })}
        </div>
        <a className="card link-card" href={`https://search.kyobobook.co.kr/search?keyword=${encodeURIComponent(book.title)}`} target="_blank" rel="noreferrer">
          <h3>서점에서 사기</h3>
          <span className="muted small">교보문고에서 검색 →</span>
        </a>
      </section>

      <section>
        <h2>페이지 로그</h2>
        <form onSubmit={onLog} className="log-form">
          <span className="dot" style={{ background: state.color }} />
          <input type="number" min="1" value={page} onChange={(e) => setPage(e.target.value)} placeholder="몇 쪽까지 읽었나요?" />
          <button className="btn primary">기록</button>
        </form>
        <ul className="logs">
          {logs.map((l, i) => (
            <li key={i}>
              <span className="dot" style={{ background: l.color }} />
              <span>p.{l.page}까지{l.mine && <em> · 나</em>}</span>
              <span className="muted small">{formatDate(l.date)}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
