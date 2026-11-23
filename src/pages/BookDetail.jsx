import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getBook, getLibrariesWithBook, getReviews } from '../api/library.js'
import { useReading } from '../store/reading.jsx'
import { BookCover } from '../components/Book.jsx'
import { StarButton, OpenBadge } from '../components/Icons.jsx'
import { ReviewForm, ReviewItem, Progress } from '../components/Review.jsx'
import { useNow } from '../lib/useNow.js'
import { formatDate } from '../lib/utils.js'

export default function BookDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state, addFinished, updateFinished, logPage, toggleLibrary } = useReading()
  const [book, setBook] = useState(null)
  const [libs, setLibs] = useState(null)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(false)
  const [page, setPage] = useState('')
  const now = useNow()

  useEffect(() => {
    setBook(null)
    setLibs(null)
    setError(null)
    setEditing(false)
    getBook(id).then(setBook).catch((e) => setError(e.message))
    getLibrariesWithBook(id).then(setLibs).catch(() => setLibs([]))
  }, [id])

  if (error) return <p className="error">{error}</p>
  if (!book) return <p className="muted">불러오는 중…</p>

  const mine = state.finished.find((f) => f.id === id)
  const reading = state.reading[id]
  const lastPage = reading?.logs[0]?.page
  const reviews = [
    ...(mine && (mine.review || mine.quote) ? [{ ...mine, color: state.color, mine: true }] : []),
    ...getReviews(id),
  ]

  function onLog(e) {
    e.preventDefault()
    const n = Number(page)
    if (!n || n < 1) return
    logPage(book, n)
    setPage('')
  }

  function onSave(record) {
    if (mine) updateFinished(id, record)
    else addFinished(book, record)
    setEditing(false)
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

      {editing ? (
        <ReviewForm initial={mine} finished={!!mine} onSave={onSave} onCancel={() => setEditing(false)} />
      ) : mine ? (
        <div className="card my-record">
          <div className="my-record-head">
            <span className="small">책탑에 쌓았어요 ✓ · {formatDate(mine.date)}</span>
            <button className="text-btn" onClick={() => setEditing(true)}>
              {mine.review || mine.quote ? '수정' : '한줄평 남기기'}
            </button>
          </div>
          {mine.review && <p className="review-text">{mine.review}</p>}
          {mine.quote && <blockquote>{mine.quote}</blockquote>}
        </div>
      ) : (
        <div className="card reading-card">
          <h3>읽는 중</h3>
          {lastPage && <Progress page={lastPage} total={book.pages} />}
          <form onSubmit={onLog} className="log-form">
            <input type="number" min="1" value={page} onChange={(e) => setPage(e.target.value)} placeholder={lastPage ? '이어서 몇 쪽까지?' : '몇 쪽까지 읽었나요?'} />
            <button className="btn">기록</button>
          </form>
          {reading?.logs.length > 1 && (
            <ul className="page-history">
              {reading.logs.slice(0, 5).map((l, i) => (
                <li key={i}>
                  <span>p.{l.page}</span>
                  <span className="muted small">{formatDate(l.date)}</span>
                </li>
              ))}
            </ul>
          )}
          <button className="btn full primary" onClick={() => setEditing(true)}>다 읽었어요</button>
        </div>
      )}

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
        <h2>사람들의 기록</h2>
        {reviews.length === 0 ? (
          <p className="muted small">아직 남긴 기록이 없어요.</p>
        ) : (
          <ul className="reviews">
            {reviews.map((r, i) => <ReviewItem key={r.mine ? 'me' : i} r={r} />)}
          </ul>
        )}
      </section>
    </>
  )
}
