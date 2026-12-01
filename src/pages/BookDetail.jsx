import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getBook, getLibrariesWithBook, getReviews, getRecommendations, getBookStats } from '../api/library.js'
import { useReading } from '../store/reading.jsx'
import { BookCover, Shelf, ShelfItem } from '../components/Book.jsx'
import { StarButton, OpenBadge, ArrowIcon } from '../components/Icons.jsx'
import { ReviewForm, ReviewItem, Progress } from '../components/Review.jsx'
import { BookStats } from '../components/BookStats.jsx'
import { useNow } from '../lib/useNow.js'
import { formatDate, toDay } from '../lib/utils.js'
import { regionLabel } from '../data/regions.js'
import { Receipt } from '../components/Receipt.jsx'
import { LoanForm, LoanItem } from '../components/Loan.jsx'
import { DateField } from '../components/DateField.jsx'

export default function BookDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { state, addFinished, updateFinished, logPage, setReadingStart, toggleLibrary, addLoan, removeBook } = useReading()
  const [book, setBook] = useState(null)
  const [libs, setLibs] = useState(null)
  const [recs, setRecs] = useState(null)
  const [stats, setStats] = useState(null)
  const [error, setError] = useState(null)
  const [editing, setEditing] = useState(false)
  const [page, setPage] = useState('')
  const [totalInput, setTotalInput] = useState('')
  const [logOpen, setLogOpen] = useState(false)
  const [loanOpen, setLoanOpen] = useState(false)
  const [finishStart, setFinishStart] = useState(null) // 반납하고 완독 기록을 열 때 시작일 = 대출일
  const now = useNow()
  // 완독 영수증: 처음 완독 기록할 때만 (고칠 땐 안 나옴). 훅이라 아래 early return보다 위에
  const [receipt, setReceipt] = useState(null)

  useEffect(() => {
    setBook(null)
    setRecs(null)
    setStats(null)
    setError(null)
    setEditing(false)
    setLogOpen(false)
    setLoanOpen(false)
    setFinishStart(null)
    getBook(id).then(setBook).catch((e) => setError(e.message))
    getRecommendations(id).then(setRecs).catch(() => setRecs([]))
    getBookStats(id).then(setStats).catch(() => setStats(null))
  }, [id])

  // 소장 도서관: 책이나 나의 지역이 바뀌면 다시 찾음 (별 누를 때마다 다시 부르진 않음)
  // 자주 가는 도서관 + 지역 도서관을 합쳐서, 별 켠 곳은 위 묶음 / 끈 곳은 아래 묶음으로 바로 이동
  // 같은 도서관이 둘 다 있으면 지역 쪽 정보(운영시간 등)를 씀
  const allLibs = libs ? [...new Map([...libs.favorites, ...libs.nearby].map((l) => [l.code, l])).values()] : []
  const isSaved = (lib) => state.libraries.some((l) => l.code === lib.code)
  const saved = sortLibs(allLibs.filter(isSaved))
  const others = sortLibs(allLibs.filter((l) => !isSaved(l)))
  // 이 책을 지금 빌리고 있는 기록 (반납 전)
  const activeLoans = (state.loans || []).filter((l) => l.bookId === id && !l.returnedDate)
  // 대출 기록할 때 고르는 도서관: 자주 가는 도서관 → 이 책 소장 도서관
  const loanLibs = [...new Map([...state.libraries, ...saved, ...others].map((l) => [l.code, { code: l.code, name: l.name, address: l.address }])).values()]
  const regionKey = `${state.region?.sido || '11'}-${state.region?.dtl || ''}`
  useEffect(() => {
    setLibs(null)
    getLibrariesWithBook(id, state.region || undefined, state.libraries)
      .then(setLibs)
      .catch(() => setLibs({ favorites: [], nearby: [] }))
  }, [id, regionKey]) // eslint-disable-line react-hooks/exhaustive-deps

  if (error)
    return (
      <>
        <button className="back arrow-link" onClick={() => navigate(-1)}><ArrowIcon left /> 뒤로</button>
        <p className="error">{error}</p>
      </>
    )
  if (!book) return <p className="muted">불러오는 중…</p>

  const mine = state.finished.find((f) => f.id === id)
  const reading = state.reading[id]
  const lastPage = reading?.logs?.[0]?.page
  const reviews = [
    ...(mine && (mine.review || mine.quote) ? [{ ...mine, color: state.color, mine: true }] : []),
    ...getReviews(id),
  ]

  // 전체 쪽수: 책 정보에 있으면 그걸, 없으면 한 번 입력받아 읽는 중 기록에 저장
  const knownTotal = book.pages || reading?.pages || null

  function onLog(e) {
    e.preventDefault()
    const n = Number(page)
    const total = knownTotal || Number(totalInput) || null
    if (!n || n < 1 || (total && n > total)) return
    logPage({ ...book, pages: total }, n)
    setPage('')
    setTotalInput('')
  }

  // 아직 완독 전인 책을 반납하면 완독 기록을 바로 열어 줌 (시작일 = 대출일, 완독일 = 오늘)
  function onLoanReturned(loan) {
    setFinishStart(loan.loanDate)
    setLogOpen(false)
    setLoanOpen(false)
    setEditing(true)
    setTimeout(() => document.querySelector('.review-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50)
  }

  function onSave(record) {
    if (mine) updateFinished(id, record)
    else {
      addFinished(book, record)
      const year = new Date(record.date).getFullYear()
      setReceipt({
        record,
        nthYear: state.finished.filter((f) => new Date(f.date).getFullYear() === year).length + 1,
        total: state.finished.length + 1,
      })
    }
    setEditing(false)
  }

  return (
    <>
      <button className="back arrow-link" onClick={() => navigate(-1)}><ArrowIcon left /> 뒤로</button>

      <div className="detail-hero">
        <BookCover book={book} size="lg" />
        <div>
          {/* 제목 · 저자 한 줄 (저자는 흐린 색) */}
          <h1 className="detail-title">
            {book.title}
            {book.author && <span className="detail-author"> · {book.author}</span>}
          </h1>
          {book.subtitle && <p className="detail-subtitle">{book.subtitle}</p>}
          <p className="muted small">
            {[book.publisher, book.year, book.pages && `${book.pages}쪽`].filter(Boolean).join(' · ')}
          </p>
          {book.loanCount > 0 && <p className="small">도서관 대출 {book.loanCount.toLocaleString()}회</p>}
        </div>
      </div>

      {book.description && (() => {
        const { text, cut } = formatDesc(book.description)
        return (
          <div className="desc-wrap">
            <p className="desc">
              {text}
              {cut && '…'}
            </p>
            {cut && (
              <a className="more-link arrow-link" href={kyoboUrl(book.title)} target="_blank" rel="noreferrer">교보문고에서 검색 <ArrowIcon /></a>
            )}
          </div>
        )
      })()}

      {/* 지금 빌리고 있으면 반납일. 다 읽었는데 아직 반납 전이면 한 줄로 물어봄 */}
      {activeLoans.length > 0 && (
        <div className="card loan-card">
          {mine && <p className="small loan-ask">다 읽었다면 반납도 했나요?</p>}
          {activeLoans.map((l) => (
            <LoanItem key={l.id} loan={l} onReturned={mine ? undefined : onLoanReturned} />
          ))}
        </div>
      )}

      {editing ? (
        <ReviewForm initial={mine} finished={!!mine} defaultStart={finishStart || reading?.startDate} onSave={onSave} onCancel={() => setEditing(false)} />
      ) : mine ? (
        <div className="card my-record">
          <div className="my-record-head">
            <span className="small">
              완독 ✓ · {mine.startDate ? `${formatDate(mine.startDate)} ~ ` : ''}{formatDate(mine.date)}
            </span>
            <button className="text-btn" onClick={() => setEditing(true)}>
              {mine.review || mine.quote ? '수정' : '한줄평 남기기'}
            </button>
          </div>
          {mine.review && <p className="review-text">{mine.review}</p>}
          {mine.quote && <blockquote>{mine.quote}</blockquote>}
        </div>
      ) : (
        <div className="reading-area">
          <div className="status-actions">
            <button className={`btn ${logOpen ? 'active' : ''}`} onClick={() => setLogOpen((v) => !v)} aria-expanded={logOpen}>
              읽는 중
            </button>
            <button className={`btn ${loanOpen ? 'active' : ''}`} onClick={() => setLoanOpen((v) => !v)} aria-expanded={loanOpen}>
              대출
            </button>
            <button className="btn primary" onClick={() => setEditing(true)}>완독</button>
          </div>
          {loanOpen && (
            <LoanForm
              libraries={loanLibs}
              onCancel={() => setLoanOpen(false)}
              onSave={(loan) => {
                addLoan(book, loan)
                setLoanOpen(false)
              }}
            />
          )}
          {lastPage && <Progress page={lastPage} total={knownTotal} />}
          {reading && (
            <div className="start-date">
              <span className="muted small">시작일</span>
              <DateField value={reading.startDate || toDay(reading.logs?.at(-1)?.date)} max={toDay()} onChange={(day) => setReadingStart(id, day)} label="시작일" />
            </div>
          )}
          {logOpen && (
            <form onSubmit={onLog} className="log-form">
              <div className="page-input">
                <input type="number" inputMode="numeric" min="1" max={knownTotal || undefined} value={page} onChange={(e) => setPage(e.target.value)} placeholder={lastPage ? String(lastPage) : '쪽'} aria-label="읽은 쪽수" autoFocus />
                <span className="page-slash">/</span>
                {knownTotal ? (
                  <span className="page-total">{knownTotal}</span>
                ) : (
                  <input type="number" inputMode="numeric" min="1" value={totalInput} onChange={(e) => setTotalInput(e.target.value)} placeholder="전체" aria-label="전체 쪽수" />
                )}
              </div>
              <button className="btn primary">기록</button>
            </form>
          )}
          {reading?.logs?.length > 1 && (
            <ul className="page-history">
              {reading.logs.slice(0, 5).map((l, i) => (
                <li key={i}>
                  <span>p.{l.page}</span>
                  <span className="muted small">{formatDate(l.date)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* 완독·읽는 중·대출 기록이 하나라도 있으면 한 번에 지우기 */}
      {!editing && (mine || reading || (state.loans || []).some((l) => l.bookId === id)) && (
        <div className="record-delete">
          <button
            className="text-btn danger"
            onClick={() => {
              if (window.confirm('이 책의 완독·읽는 중·대출 기록을 모두 삭제합니다. 되돌릴 수 없습니다.')) removeBook(id)
            }}
          >
            이 책 기록 삭제
          </button>
        </div>
      )}

      <section>
        <h2>사람들의 기록</h2>
        {reviews.length === 0 ? (
          <p className="muted small">아직 기록이 없습니다.</p>
        ) : (
          <ul className="reviews">
            {reviews.map((r, i) => <ReviewItem key={r.mine ? 'me' : i} r={r} />)}
          </ul>
        )}
      </section>

      <section>
        <div className="section-head">
          <h2>소장 도서관</h2>
          <Link className="text-btn" to="/me">{regionLabel(state.region || { sido: '11' })} 기준 · 변경</Link>
        </div>
        <div className="card">
          {!libs && <p className="muted small">소장 도서관 찾는 중…</p>}
          {libs && saved.length > 0 && (
            <>
              <p className="lib-group">자주 가는 도서관</p>
              {saved.map((lib) => (
                <LibRow key={lib.code} lib={lib} saved now={now} onStar={() => toggleLibrary(lib)} />
              ))}
            </>
          )}
          {libs && (others.length > 0 || saved.length === 0) && (
            <>
              {saved.length > 0 && <p className="lib-group">{regionLabel(state.region || { sido: '11' })}</p>}
              {others.length === 0 && <p className="muted small">이 지역에 소장 도서관이 없습니다.</p>}
              {others.map((lib) => (
                <LibRow key={lib.code} lib={lib} saved={false} now={now} onStar={() => toggleLibrary(lib)} />
              ))}
            </>
          )}
        </div>
      </section>

      {stats && (
        <section>
          <h2>이 책을 빌린 사람들</h2>
          <BookStats stats={stats} />
        </section>
      )}

      {recs?.length > 0 && (
        <section>
          <h2>함께 빌린 책</h2>
          <Shelf>
            {recs.map((b) => <ShelfItem key={b.id} book={b} />)}
          </Shelf>
        </section>
      )}
      {receipt && <Receipt book={book} {...receipt} onClose={() => setReceipt(null)} />}
    </>
  )
}

const kyoboUrl = (title) => `https://search.kyobobook.co.kr/search?keyword=${encodeURIComponent(title)}`

// 정보나루 소개글은 줄바꿈이 빠지고 200자 안쪽에서 잘려서 옴
// 한글 뒤 문장부호에 바로 글자가 붙어 있으면 거기서 줄바꿈, 끝의 ...는 떼고 잘렸다고 표시
function formatDesc(raw) {
  let text = raw.trim()
  const cut = /(\.\.\.|…)$/.test(text)
  if (cut) text = text.replace(/(\.\.\.|…)$/, '').trimEnd()
  text = text.replace(/([가-힣][.!?])(?=[^\s.!?…,)\]』」"'’”])/g, '$1\n')
  return { text, cut }
}

// 대출 가능 → 대출 중·확인 불가 → 미소장 순
const libRank = (lib) => (lib.has === false ? 2 : lib.available === true ? 0 : 1)
const sortLibs = (libs) => [...libs].sort((a, b) => libRank(a) - libRank(b))

// 도서관 한 줄: 이름 + 운영 상태, 주소, 대출 상태, 별
function LibRow({ lib, saved, now, onStar }) {
  const status =
    lib.has === false ? ['', '미소장'] : lib.available === true ? ['ok', '대출 가능'] : lib.available === false ? ['no', '대출 중'] : ['', '확인 불가']
  return (
    <div className="lib-row">
      <div>
        <p className="lib-name">
          {lib.name}
          {lib.hours && <OpenBadge hours={lib.hours} closed={lib.closed} now={now} />}
        </p>
        <p className="muted small">{lib.address}</p>
      </div>
      <span className={`badge ${status[0]}`}>{status[1]}</span>
      <StarButton id={lib.code} on={saved} onClick={onStar} />
    </div>
  )
}
