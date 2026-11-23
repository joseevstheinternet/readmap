import { useState } from 'react'
import { formatDate } from '../lib/utils.js'

// 완독 기록 입력: 한줄평, 인상 깊은 문장 둘 다 선택
export function ReviewForm({ initial, finished, onSave, onCancel }) {
  const [review, setReview] = useState(initial?.review || '')
  const [quote, setQuote] = useState(initial?.quote || '')

  function onSubmit(e) {
    e.preventDefault()
    onSave({ review: review.trim(), quote: quote.trim() })
  }

  return (
    <form className="card review-form" onSubmit={onSubmit}>
      <label className="field">
        <span className="field-label">
          한줄평 <span className="muted">(선택)</span>
        </span>
        <input value={review} onChange={(e) => setReview(e.target.value)} maxLength={80} placeholder="이 책을 한 줄로 남긴다면" />
      </label>
      <label className="field">
        <span className="field-label">
          인상 깊은 문장 <span className="muted">(선택)</span>
        </span>
        <textarea value={quote} onChange={(e) => setQuote(e.target.value)} maxLength={200} rows={3} placeholder="마음에 남은 문장을 옮겨 적어 보세요" />
      </label>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>취소</button>
        <button className="btn primary">{finished ? '저장' : '책탑에 쌓기'}</button>
      </div>
    </form>
  )
}

// 사람들의 기록 한 줄 (이름 대신 색 원)
export function ReviewItem({ r }) {
  return (
    <li className="review-item">
      <span className="dot" style={{ background: r.color }} />
      <div className="review-body">
        <div className="review-head">
          {r.mine && <em>나</em>}
          <span className="muted small">{formatDate(r.date)}</span>
        </div>
        {r.review && <p className="review-text">{r.review}</p>}
        {r.quote && <blockquote>{r.quote}</blockquote>}
      </div>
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
