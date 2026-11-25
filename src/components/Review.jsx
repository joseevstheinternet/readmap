import { useState } from 'react'
import { formatDate, toDay, dayToIso } from '../lib/utils.js'

// 완독 기록 입력: 읽은 기간 + 한줄평·사이버 필사(선택)
// defaultStart: 읽는 중 기록의 시작일 (없으면 오늘)
export function ReviewForm({ initial, finished, defaultStart, onSave, onCancel }) {
  const today = toDay()
  const [review, setReview] = useState(initial?.review || '')
  const [quote, setQuote] = useState(initial?.quote || '')
  const [start, setStart] = useState(initial?.startDate || defaultStart || today)
  const [end, setEnd] = useState(initial?.date ? toDay(initial.date) : today)

  function onSubmit(e) {
    e.preventDefault()
    const [s, d] = start <= end ? [start, end] : [end, start] // 순서가 뒤집혔으면 바로잡음
    onSave({ review: review.trim(), quote: quote.trim(), startDate: s, date: dayToIso(d) })
  }

  return (
    <form className="card review-form" onSubmit={onSubmit}>
      <div className="date-range">
        <label className="field">
          <span className="field-label">시작일</span>
          <input type="date" value={start} max={today} onChange={(e) => setStart(e.target.value)} required />
        </label>
        <span className="date-tilde">~</span>
        <label className="field">
          <span className="field-label">완독일</span>
          <input type="date" value={end} max={today} onChange={(e) => setEnd(e.target.value)} required />
        </label>
      </div>
      <label className="field">
        <span className="field-label">
          한줄평 <span className="muted">(선택)</span>
        </span>
        <input value={review} onChange={(e) => setReview(e.target.value)} maxLength={80} placeholder="이 책을 한 줄로 평가하기" />
      </label>
      <label className="field">
        <span className="field-label">
          사이버 필사 <span className="muted">(선택)</span>
        </span>
        <textarea value={quote} onChange={(e) => setQuote(e.target.value)} maxLength={200} rows={3} placeholder="기억하고 싶은 문장 옮겨 적기" />
      </label>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>취소</button>
        <button className="btn primary">{finished ? '저장' : '책장에 꽂기'}</button>
      </div>
    </form>
  )
}

// 사람들의 기록 한 줄: 색 원 · 한줄평 · 날짜를 한 줄에, 사이버 필사는 그 아래
// 한줄평 없이 필사만 있으면 한줄평 자리에 바로 필사
export function ReviewItem({ r }) {
  const me = r.mine && <em className="review-me">나</em>
  return (
    <li className="review-item">
      <div className="review-line">
        <span className="dot" style={{ background: r.color }} />
        {r.review ? (
          <p className="review-text">{r.review}{me}</p>
        ) : (
          <blockquote className="review-quote-only">{r.quote}{me}</blockquote>
        )}
        <span className="review-date">{formatDate(r.date)}</span>
      </div>
      {r.review && r.quote && <blockquote>{r.quote}</blockquote>}
    </li>
  )
}

// 읽은 쪽수 진행 막대. 전체 쪽수를 모르면 쪽수만 표시
export function Progress({ page, total }) {
  const pct = total ? Math.min(100, Math.round((page / total) * 100)) : null
  return (
    <div className="progress">
      <div className="progress-text">
        <b>p.{page}</b>
        {total ? <span className="muted small"> / {total}쪽 · {pct}%</span> : <span className="muted small">까지 읽음</span>}
      </div>
      {pct !== null && (
        <div className="bar"><i style={{ width: `${pct}%` }} /></div>
      )}
    </div>
  )
}
