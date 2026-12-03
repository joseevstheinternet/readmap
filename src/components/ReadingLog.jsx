import { useEffect, useState } from 'react'
import { formatDate } from '../lib/utils.js'
import { CloseIcon } from './Icons.jsx'

// 기록 한 번: 쪽수 + (선택) 그 쪽에서 든 생각 또는 필사 + (선택) 다 읽었어요
// 다 읽었어요만 체크하면 쪽수 없이 바로 완독으로 넘어감. 마지막 쪽을 쓰면 자동 체크
// canFinish: 아직 완독 전인 책만
export function LogForm({ total, lastPage, canFinish, onSubmit, onCancel }) {
  const [page, setPage] = useState('')
  const [totalInput, setTotalInput] = useState('')
  const [kind, setKind] = useState(null) // 'note' | 'quote' | null
  const [text, setText] = useState('')
  const [done, setDone] = useState(false)
  const [warn, setWarn] = useState('')
  const max = total || Number(totalInput) || null

  useEffect(() => {
    if (canFinish && max && Number(page) >= max) setDone(true)
  }, [page, max, canFinish])

  function submit(e) {
    e.preventDefault()
    const n = Number(page)
    const body = text.trim()
    const needPage = !done || body // 생각·필사는 어느 쪽인지 있어야 해서 쪽수 필요
    if (needPage && (!n || n < 1)) return setWarn('몇 p.까지 읽었는지 입력해 주세요.')
    if (n && max && n > max) return setWarn(`전체 p.${max}보다 클 수 없습니다.`)
    onSubmit({ page: n || null, total: max, note: kind === 'note' ? body : '', quote: kind === 'quote' ? body : '', done: canFinish && done })
  }

  const pick = (k) => setKind((v) => (v === k ? null : k))

  return (
    <form className="card review-form log-card" onSubmit={submit}>
      <div className="page-input">
        <input type="number" inputMode="numeric" min="1" max={max || undefined} value={page} onChange={(e) => (setPage(e.target.value), setWarn(''))} placeholder={lastPage ? `p.${lastPage}` : 'p.'} aria-label="읽은 쪽수" />
        <span className="page-slash">/</span>
        {total ? (
          <span className="page-total">{total}</span>
        ) : (
          <input type="number" inputMode="numeric" min="1" value={totalInput} onChange={(e) => setTotalInput(e.target.value)} placeholder="전체" aria-label="전체 쪽수" />
        )}
      </div>

      <div className="log-kinds">
        <button type="button" className={`chip ${kind === 'note' ? 'on' : ''}`} onClick={() => pick('note')} aria-pressed={kind === 'note'}>생각</button>
        <button type="button" className={`chip ${kind === 'quote' ? 'on' : ''}`} onClick={() => pick('quote')} aria-pressed={kind === 'quote'}>필사</button>
      </div>
      {kind && (
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={kind === 'note' ? 300 : 500}
          rows={3}
          placeholder={kind === 'note' ? '이 페이지에서 든 생각' : '기억하고 싶은 문장 옮겨 적기'}
          aria-label={kind === 'note' ? '생각' : '필사'}
        />
      )}

      {canFinish && (
        <label className="log-done">
          <input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} />
          다 읽었어요
        </label>
      )}
      {warn && <p className="error small">{warn}</p>}

      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>취소</button>
        <button className="btn primary">{canFinish && done ? '완독 기록' : '저장'}</button>
      </div>
    </form>
  )
}

// 독서 노트: 쪽 기록을 최근 순으로. 생각·필사가 있으면 그 아래에
// 처음엔 5개까지, 더 있으면 펼치기
export function ReadingNotes({ logs, onRemove }) {
  const [all, setAll] = useState(false)
  if (!logs?.length) return null
  const shown = all ? logs : logs.slice(0, 5)
  return (
    <div className="reading-notes">
      <ul className="page-history">
        {shown.map((l) => (
          <li key={l.date}>
            <div className="log-row">
              <span>p.{l.page}</span>
              <span className="muted small">{formatDate(l.date)}</span>
              <button
                type="button"
                className="x"
                aria-label={`p.${l.page} 기록 삭제`}
                onClick={() => (l.note || l.quote ? window.confirm('이 기록을 삭제할까요?') : true) && onRemove(l.date)}
              >
                <CloseIcon size={14} />
              </button>
            </div>
            {l.quote && <blockquote className="log-quote">{l.quote}</blockquote>}
            {l.note && <p className="log-note">{l.note}</p>}
          </li>
        ))}
      </ul>
      {logs.length > 5 && (
        <button type="button" className="text-btn" onClick={() => setAll((v) => !v)}>
          {all ? '접기' : `전체 ${logs.length}개 보기`}
        </button>
      )}
    </div>
  )
}
