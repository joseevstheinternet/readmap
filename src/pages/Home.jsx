import { LinesSkeleton, ShelfSkeleton } from '../components/Skeleton.jsx'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getPopularBooks, getRegions, getRegionGenres, getRecommendations, USE_MOCK } from '../api/library.js'
import { useReading } from '../store/reading.jsx'
import { Shelf, ShelfItem } from '../components/Book.jsx'
import { SearchIcon } from '../components/Icons.jsx'
import { daysUntil, dueLabel } from '../lib/utils.js'
import { dueTone } from '../components/Loan.jsx'

export default function Home() {
  const navigate = useNavigate()
  const { state } = useReading()
  const [popular, setPopular] = useState(null)
  const [error, setError] = useState(null)
  const [regions, setRegions] = useState([])
  const [selected, setSelected] = useState(state.region?.sido || '11') // 지역 코드, 처음엔 나의 지역
  const [genres, setGenres] = useState(null)
  const [picks, setPicks] = useState([])

  useEffect(() => {
    getPopularBooks().then(setPopular).catch((e) => setError(e.message))
    getRegions().then(setRegions)
  }, [])

  useEffect(() => {
    setGenres(null)
    getRegionGenres(selected).then(setGenres).catch(() => setGenres({ top: [], sub: null, books: [] })) // 실패해도 화면이 깨지지 않게 빈 모양으로
  }, [selected])

  // 개인화: 마지막으로 다 읽은 책을 빌린 사람들이 함께 빌린 책
  // (장르로 거르면 인기 목록과 거의 겹쳐서, 책 기준 함께 빌린 책을 씀)
  const lastBook = state.finished.at(-1)
  useEffect(() => {
    if (!lastBook) return setPicks([])
    getRecommendations(lastBook.id).then(setPicks).catch(() => setPicks([]))
  }, [lastBook?.id])

  const shownIds = new Set([...(popular || []).slice(0, 10).map((b) => b.id), ...state.finished.map((f) => f.id)])
  const forYou = picks.filter((b) => !shownIds.has(b.id)).slice(0, 6)

  const region = regions.find((r) => r.code === selected)
  const maxPct = Math.max(1, ...(genres?.top || []).map(([, pct]) => pct))

  // 반납이 3일 안으로 다가왔거나 지난 대출 → 맨 위에 한 줄씩
  const dueSoon = (state.loans || [])
    .filter((l) => !l.returnedDate && daysUntil(l.dueDate) <= 3)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  function onSearch(e) {
    e.preventDefault()
    const q = new FormData(e.currentTarget).get('q').trim()
    if (q) navigate(`/search?q=${encodeURIComponent(q)}`)
  }

  return (
    <>
      {dueSoon.length > 0 && (
        <div className="due-banners">
          {dueSoon.map((l) => (
            <Link key={l.id} to="/me" className={`due-banner ${dueTone(l.dueDate)}`}>
              <span className={`due ${dueTone(l.dueDate)}`}>{dueLabel(l.dueDate)}</span>
              <span className="due-banner-text">
                ‘{l.title}’ 반납 · <span className="muted">{l.libName}</span>
              </span>
            </Link>
          ))}
        </div>
      )}

      <form onSubmit={onSearch} className="searchbar">
        <input name="q" placeholder="책 제목, 저자로 검색" />
        <button className="btn primary search-btn" aria-label="검색"><SearchIcon size={20} /></button>
      </form>

      {forYou.length > 0 && (
        <section>
          <h2>‘{lastBook.title}’ 좋았다면</h2>
          <Shelf>
            {forYou.map((b) => <ShelfItem key={b.id} book={b} />)}
          </Shelf>
        </section>
      )}

      <section>
        <div className="section-head">
          <h2>요즈음 도서관에서 많이 빌린 책</h2>
          {!USE_MOCK && <span className="muted small">최근 7일</span>}
        </div>
        {error && <p className="error">{error}</p>}
        {!popular && !error && <ShelfSkeleton />}
        {popular && (
          <Shelf>
            {popular.slice(0, 10).map((b, i) => <ShelfItem key={b.id} book={b} rank={i + 1} />)}
          </Shelf>
        )}
      </section>

      <section>
        <div className="section-head">
          <h2>지역별 강세 장르</h2>
          {!USE_MOCK && <span className="muted small">최근 30일 · 상위 100권 기준</span>}
        </div>
        <div className="region-wrap">
          <div className="tilemap">
            {regions.map((r) => (
              <button
                key={r.code}
                className={`tile ${r.code === selected ? 'on' : ''}`}
                style={{ gridColumn: r.col + 1, gridRow: r.row + 1 }}
                onClick={() => setSelected(r.code)}
              >
                {r.name}
              </button>
            ))}
          </div>
          {region && (
            <div className="card region-card">
              <p className="muted small">{region.name}에서 많이 빌린 장르</p>
              {!genres && <LinesSkeleton lines={4} />}
              {genres?.top.length === 0 && <p className="muted small">데이터 없음</p>}
              {genres?.top.map(([genre, pct], i) => (
                <div key={genre} className="bar-row">
                  <span>{genre}</span>
                  <div className="bar"><i style={{ width: `${(pct / maxPct) * 100}%`, opacity: 1 - i * 0.25 }} /></div>
                  <b>{pct}%</b>
                </div>
              ))}
              {genres?.sub && (
                <div className="sub-genres">
                  <p className="muted small">{genres.sub.genre} 안에서는</p>
                  {genres.sub.items.map(([name, pct]) => (
                    <div key={name} className="bar-row sub">
                      <span>{name}</span>
                      <div className="bar"><i style={{ width: `${pct}%` }} /></div>
                      <b>{pct}%</b>
                    </div>
                  ))}
                </div>
              )}
              {genres?.books.length > 0 && (
                <div className="region-books">
                  <p className="muted small">{region.name}에서 많이 빌린 책</p>
                  <ol>
                    {genres.books.map((b, i) => (
                      <li key={b.id}>
                        <span className="rank-num"><span>{i + 1}</span></span>
                        <Link to={`/book/${b.id}`}>
                          <span className="region-book-title">{b.title}</span>
                          <span className="muted small">{b.author}</span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  )
}
