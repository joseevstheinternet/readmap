import { LinesSkeleton, ShelfSkeleton } from '../components/Skeleton.jsx'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getPopularBooks, getRegions, getRegionGenres, getRecommendations, USE_MOCK } from '../api/library.js'
import { useReading } from '../store/reading.jsx'
import { BookCover, Shelf, ShelfItem } from '../components/Book.jsx'
import { Progress } from '../components/Review.jsx'
import { ArrowIcon, BarcodeIcon, SearchIcon } from '../components/Icons.jsx'
import { daysUntil, dueLabel } from '../lib/utils.js'
import { dueTone } from '../components/Loan.jsx'

export default function Home() {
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
    getRegionGenres(selected).then(setGenres).catch(() => setGenres({ top: [], sub: null, books: [], failed: true })) // 실패해도 화면이 깨지지 않게 빈 모양으로
  }, [selected])

  // 개인화: 마지막으로 다 읽은 책을 빌린 사람들이 함께 빌린 책
  // (장르로 거르면 인기 목록과 거의 겹쳐서, 책 기준 함께 빌린 책을 씀)
  // 3권이 안 되면 그 전에 읽은 책(최대 2권)의 추천을 이어 붙이고, 그래도 3권 미만이면 숨김
  const recent = state.finished.slice(-3).reverse()
  const lastBook = recent[0]
  const recentKey = recent.map((b) => b.id).join(',')
  const [picksFrom, setPicksFrom] = useState(0) // 추천을 몇 권에서 모았는지 (제목 문구용)
  useEffect(() => {
    if (!recent.length) return setPicks([])
    let alive = true
    ;(async () => {
      const seen = new Set([...(popular || []).slice(0, 10).map((b) => b.id), ...state.finished.map((f) => f.id)])
      const out = []
      let used = 0
      for (const b of recent) {
        const recs = await getRecommendations(b.id).catch(() => [])
        used += 1
        for (const r of recs) if (!seen.has(r.id)) (seen.add(r.id), out.push(r))
        if (out.length >= 3) break
      }
      if (alive) (setPicks(out), setPicksFrom(used))
    })()
    return () => {
      alive = false
    }
  }, [recentKey, popular]) // eslint-disable-line react-hooks/exhaustive-deps

  const forYou = picks.length >= 3 ? picks.slice(0, 6) : []

  // 이어 읽기: 최근에 기록한 읽는 중 책 2권까지 (다 읽은 책은 노트 때문에 남아 있어서 뺌)
  const done = new Set(state.finished.map((f) => f.id))
  const lastTouch = (r) => r.logs?.[0]?.date || r.startDate || ''
  const reading = Object.values(state.reading || {})
    .filter((r) => !done.has(r.id))
    .sort((x, y) => lastTouch(y).localeCompare(lastTouch(x)))
  const firstTime = !state.finished.length && !reading.length && !(state.wishlist || []).length

  const region = regions.find((r) => r.code === selected)
  const maxPct = Math.max(1, ...(genres?.top || []).map(([, pct]) => pct))

  // 반납이 3일 안으로 다가왔거나 지난 대출 → 맨 위에 한 줄씩
  const dueSoon = (state.loans || [])
    .filter((l) => !l.returnedDate && daysUntil(l.dueDate) <= 3)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))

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

      {reading.length > 0 && (
        <section>
          <div className="section-head">
            <h2>이어 읽기</h2>
            {reading.length > 2 && (
              <Link className="more-link arrow-link" to="/me" state={{ list: 'reading' }}>
                {reading.length}권 모두 보기 <ArrowIcon />
              </Link>
            )}
          </div>
          <div className="card resume-card">
            {reading.slice(0, 2).map((r) => (
              <div key={r.id} className="resume-row">
                <Link to={`/book/${r.id}`} state={{ book: r }} className="resume-book">
                  <BookCover book={r} size="xs" />
                  <div className="resume-body">
                    <p className="book-title">{r.title}</p>
                    {r.logs?.[0] ? <Progress page={r.logs[0].page} total={r.pages} /> : <span className="muted small">아직 p. 기록 전</span>}
                  </div>
                </Link>
                {/* 책 상세로 가면서 기록 칸을 바로 엶 */}
                <Link className="btn resume-log" to={`/book/${r.id}`} state={{ book: r, openLog: true }}>기록</Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 처음 쓰는 사람: 기록이 하나도 없을 때만 */}
      {firstTime && (
        <section className="card first-card">
          <h3>첫 책을 기록해 보세요</h3>
          <p className="muted small">읽고 있는 책을 찾아 쪽수를 남기면, 다 읽은 책이 나의 독서 책장에 하나씩 쌓입니다.</p>
          <div className="first-actions">
            <Link className="btn" to="/search"><SearchIcon size={18} />책 검색</Link>
            <Link className="btn" to="/search?scan=1"><BarcodeIcon size={18} />바코드로 찾기</Link>
          </div>
        </section>
      )}

      {forYou.length > 0 && (
        <section>
          <h2>{picksFrom > 1 ? '최근 읽은 책과 함께 빌린 책' : `‘${lastBook.title}’ 좋았다면`}</h2>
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
              {genres?.top.length === 0 && <p className="muted small">{genres.failed ? '불러오지 못했습니다' : '데이터 없음'}</p>}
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
