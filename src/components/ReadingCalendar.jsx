// 독서 캘린더: 완독한 날엔 표지, 읽은 기간엔 책 색 선, 반납 예정일엔 '반납' 표시
// 책 색은 책장과 같은 팔레트 세트 색 (colorOf → { bg, text })
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { coverLinkProps } from './Book.jsx'
import { ArrowIcon, CloseIcon } from './Icons.jsx'
import { toDay, formatDate, dueLabel } from '../lib/utils.js'

const WEEK = ['일', '월', '화', '수', '목', '금', '토']
const MAX_LINES = 3 // 기간 선 줄 수 (넘치는 책은 선 없이 목록에서만)

// 'YYYY-MM-DD' 문자열은 사전순 비교가 곧 날짜 비교라 그대로 씀
function buildMonth(year, month) {
  const first = new Date(year, month, 1)
  const days = new Date(year, month + 1, 0).getDate()
  const cells = Array(first.getDay()).fill(null) // 1일 앞 빈칸
  for (let d = 1; d <= days; d++) cells.push(toDay(new Date(year, month, d)))
  while (cells.length % 7) cells.push(null)
  return cells
}

const FALLBACK = (b) => ({ bg: b.coverColor || '#888', text: '#fff' })

export function ReadingCalendar({ finished, reading, loans = [], colorOf = FALLBACK }) {
  const today = toDay()
  const navigate = useNavigate()
  // 표지 → 책 상세 표지 전환 (책장·목록과 같음)
  const go = (book, selector) => coverLinkProps(navigate, book, selector)
  const [cursor, setCursor] = useState(() => {
    const d = new Date()
    return { year: d.getFullYear(), month: d.getMonth() }
  })

  // 기간: 완독 책은 시작일~완독일, 읽는 중인 책은 시작일~오늘
  const spans = [
    ...finished.map((b) => ({ ...b, from: b.startDate || toDay(b.date), to: toDay(b.date), done: true })),
    ...reading.map((r) => ({ ...r, from: r.startDate || toDay(r.logs?.at(-1)?.date), to: today, done: false })),
  ]

  // 기간 선 자리: 하루짜리는 선 없이, 여러 날짜는 책마다 줄(lane)을 하나 정해 두고 끝날 때까지 같은 줄에
  // (날마다 순서를 새로 정하면 선이 위아래로 튀어서 이어져 보이지 않음)
  const lanes = {}
  const laneEnd = [] // 줄마다 마지막으로 차지한 날
  for (const s of spans.filter((x) => x.from < x.to).sort((a, b) => a.from.localeCompare(b.from) || b.to.localeCompare(a.to))) {
    const lane = laneEnd.findIndex((end) => end < s.from)
    const at = lane === -1 ? laneEnd.length : lane
    if (at >= MAX_LINES) continue
    laneEnd[at] = s.to
    lanes[s.id] = at
  }

  const [selected, setSelected] = useState(null) // 그날 기록 목록을 펼칠 날짜
  const [slide, setSlide] = useState('') // 달을 넘긴 방향: 다음 달이면 오른쪽에서, 이전 달이면 왼쪽에서 들어옴
  const cells = buildMonth(cursor.year, cursor.month)
  const move = (step) => {
    setSelected(null)
    setSlide(step > 0 ? 'from-right' : 'from-left')
    setCursor(({ year, month }) => {
      const d = new Date(year, month + step, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  }

  // 반납 예정 (반납 전인 대출만 받음)
  const dueOn = (day) => loans.filter((l) => l.dueDate === day).map((l) => ({ ...l, key: `due-${l.id}`, due: true }))

  // 그날 기록: 반납 예정 먼저, 그날 끝낸 책, 그다음 그날 읽고 있던 책
  const onDay = (day) => {
    const ends = spans.filter((s) => s.done && s.to === day)
    const during = spans.filter((s) => !ends.includes(s) && s.from <= day && day <= s.to)
    return [...dueOn(day), ...ends, ...during]
  }
  const selectedItems = selected ? onDay(selected) : []

  const monthPrefix = `${cursor.year}-${String(cursor.month + 1).padStart(2, '0')}`
  const doneThisMonth = finished.filter((b) => toDay(b.date).startsWith(monthPrefix)).length
  const isThisMonth = today.startsWith(monthPrefix)

  return (
    <div className="cal">
      <div className="cal-head">
        <button className="cal-nav" onClick={() => move(-1)} aria-label="이전 달"><ArrowIcon left size={22} /></button>
        <div className={`cal-title cal-slide ${slide}`} key={`t-${monthPrefix}`}>
          <b>{cursor.year}년 {cursor.month + 1}월</b>
          <span className="muted small">{isThisMonth ? `이번 달 ${doneThisMonth}권` : `${doneThisMonth}권 완독`}</span>
        </div>
        <button className="cal-nav" onClick={() => move(1)} aria-label="다음 달"><ArrowIcon size={22} /></button>
      </div>

      <div className="cal-grid cal-weeks">
        {WEEK.map((w, i) => (
          <span key={w} className={`cal-week ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}`}>{w}</span>
        ))}
      </div>

      {/* 요일 줄은 그대로, 날짜만 넘긴 방향으로 슉 */}
      <div className={`cal-grid cal-slide ${slide}`} key={monthPrefix}>
        {cells.map((day, i) => {
          if (!day) return <span key={i} className="cal-cell empty" />
          const ends = spans.filter((s) => s.done && s.to === day)
          const lines = spans.filter((s) => s.id in lanes && s.from <= day && day <= s.to)
          const cover = ends[0]
          const dues = dueOn(day)
          const cellBody = (
            <>
              {cover &&
                (cover.cover ? (
                  <img className="cal-cover" src={cover.cover.replace(/^http:\/\//, 'https://')} alt={cover.title} referrerPolicy="no-referrer" />
                ) : (
                  // 표지 없는 책: 책장 책등처럼 세트 색 + 글자색
                  <span className="cal-cover" style={{ background: colorOf(cover).bg }}>
                    <i style={{ color: colorOf(cover).text }}>{cover.title}</i>
                  </span>
                ))}
              <span className="cal-date">{Number(day.slice(8))}</span>
              {dues.length > 0 && <span className="cal-due">반납</span>}
              {ends.length > 1 && <span className="cal-more">+{ends.length - 1}</span>}
              {/* 기간 선: 칸 맨 아래 선 전용 줄에 (표지는 그 위까지만이라 안 가림) */}
              {lines.length > 0 && (
                <span className="cal-lines">
                  {lines.map((s) => (
                    <i
                      key={s.id}
                      className={`${s.from === day ? 'start' : ''} ${s.to === day ? 'end' : ''}`}
                      style={{ background: colorOf(s).bg, bottom: lanes[s.id] * 5 }}
                      title={s.title}
                    />
                  ))}
                </span>
              )}
            </>
          )
          const items = onDay(day)
          const cls = `cal-cell ${day === today ? 'today' : ''} ${cover ? 'has-cover' : ''} ${selected === day ? 'selected' : ''} ${ends.length > 1 ? 'multi' : ''}`
          // 그날 기록이 완독 책 하나뿐이면 바로 책 상세로, 여러 개면 아래에 목록을 펼침
          if (items.length === 1 && cover) {
            return <Link key={day} {...go(cover, '.cal-cover')} className={cls} title={cover.title}>{cellBody}</Link>
          }
          if (items.length > 0) {
            // <button>은 브라우저마다 안쪽 여백·크기 계산이 달라서 표지가 덜 차는 문제가 있어 div로
            const toggle = () => setSelected((v) => (v === day ? null : day))
            return (
              <div key={day} role="button" tabIndex={0} className={`${cls} clickable`} onClick={toggle}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), toggle())} aria-pressed={selected === day}>
                {cellBody}
              </div>
            )
          }
          return <span key={day} className={cls}>{cellBody}</span>
        })}
      </div>

      {selected && selectedItems.length > 0 && (
        <div className="cal-day">
          <p className="cal-day-title">
            {Number(selected.slice(5, 7))}월 {Number(selected.slice(8))}일
            <button className="cal-day-close" onClick={() => setSelected(null)} aria-label="닫기"><CloseIcon size={16} /></button>
          </p>
          <ul>
            {selectedItems.map((s) =>
              s.due ? (
                <li key={s.key}>
                  <Link {...go({ ...s, id: s.bookId }, '.cal-day-cover')}>
                    {s.cover ? (
                      <img className="cal-day-cover" src={s.cover.replace(/^http:\/\//, 'https://')} alt="" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="cal-day-cover due" />
                    )}
                    <span className="cal-day-body">
                      <b>{s.title}</b>
                      <span className="muted small">반납 예정 · {s.libName} · {dueLabel(s.dueDate)}</span>
                    </span>
                  </Link>
                </li>
              ) : (
              <li key={s.id}>
                <Link {...go(s, '.cal-day-cover')}>
                  {s.cover ? (
                    <img className="cal-day-cover" src={s.cover.replace(/^http:\/\//, 'https://')} alt="" referrerPolicy="no-referrer" />
                  ) : (
                    <span className="cal-day-cover" style={{ background: colorOf(s).bg }} />
                  )}
                  <span className="cal-day-body">
                    <b>{s.title}</b>
                    <span className="muted small">
                      {s.done && s.to === selected ? '이날 완독' : s.done ? '읽는 중이었음' : '읽는 중'} · {formatDate(s.from).slice(5)} ~ {s.done ? formatDate(s.to).slice(5) : ''}
                    </span>
                  </span>
                </Link>
              </li>
              )
            )}
          </ul>
        </div>
      )}
    </div>
  )
}
