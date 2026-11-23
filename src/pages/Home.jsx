import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getPopularBooks, getRegions, getRegionGenres, USE_MOCK } from '../api/library.js'
import { useReading } from '../store/reading.jsx'
import { Shelf, ShelfItem } from '../components/Book.jsx'

export default function Home() {
  const navigate = useNavigate()
  const { state } = useReading()
  const [popular, setPopular] = useState(null)
  const [error, setError] = useState(null)
  const [regions, setRegions] = useState([])
  const [selected, setSelected] = useState('11') // 지역 코드 (11 = 서울)
  const [genres, setGenres] = useState(null)

  useEffect(() => {
    getPopularBooks().then(setPopular).catch((e) => setError(e.message))
    getRegions().then(setRegions)
  }, [])

  useEffect(() => {
    setGenres(null)
    getRegionGenres(selected).then(setGenres).catch(() => setGenres([]))
  }, [selected])

  // 개인화: 마지막 완독 책 장르 기준 추천
  const lastGenre = state.finished.at(-1)?.genre
  const forYou =
    popular && lastGenre
      ? popular.filter((b) => b.genre === lastGenre && !state.finished.some((f) => f.id === b.id)).slice(0, 6)
      : []

  const region = regions.find((r) => r.code === selected)
  const maxPct = Math.max(1, ...(genres?.top || []).map(([, pct]) => pct))

  function onSearch(e) {
    e.preventDefault()
    const q = new FormData(e.currentTarget).get('q').trim()
    if (q) navigate(`/search?q=${encodeURIComponent(q)}`)
  }

  return (
    <>
      <header className="home-head">
        <h1 className="logo">READMAP</h1>
        <span className="me-dot" style={{ background: state.color || '#ccc' }} />
      </header>

      <form onSubmit={onSearch} className="searchbar">
        <input name="q" placeholder="책 제목, 저자로 찾기" />
        <button className="btn primary">검색</button>
      </form>

      {forYou.length > 0 && (
        <section>
          <h2>‘{lastGenre}’ 좋아하셨다면</h2>
          <Shelf>
            {forYou.map((b) => <ShelfItem key={b.id} book={b} />)}
          </Shelf>
        </section>
      )}

      <section>
        <h2>요즘 도서관에서 많이 빌린 책</h2>
        {error && <p className="error">{error}</p>}
        {!popular && !error && <p className="muted">불러오는 중…</p>}
        <Shelf>
          {popular?.slice(0, 10).map((b, i) => <ShelfItem key={b.id} book={b} rank={i + 1} />)}
        </Shelf>
      </section>

      <section>
        <h2>지역별 강세 장르</h2>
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
              {!genres && <p className="muted small">불러오는 중…</p>}
              {genres?.top.length === 0 && <p className="muted small">데이터가 없어요.</p>}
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
                    {genres.books.map((b) => (
                      <li key={b.id}>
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
        <p className="note">{USE_MOCK ? '지역 장르는 아직 예시 데이터예요.' : '지역별 인기 대출 상위 100권 기준'}</p>
      </section>
    </>
  )
}
