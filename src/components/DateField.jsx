// 날짜 고르기: 브라우저 기본 달력 대신 앱 색에 맞춘 달력
// value/min/max/onChange는 모두 'YYYY-MM-DD' (input type="date"와 같게)
import { useEffect, useRef, useState } from 'react'
import { toDay } from '../lib/utils.js'
import { ArrowIcon } from './Icons.jsx'

const WEEK = ['일', '월', '화', '수', '목', '금', '토']

// 'YYYY-MM-DD' → '2026.11.30 (월)'
const pretty = (day) => {
  if (!day) return '날짜 선택'
  const d = new Date(`${day}T12:00:00`)
  return `${day.replaceAll('-', '.')} (${WEEK[d.getDay()]})`
}

function monthCells(year, month) {
  const first = new Date(year, month, 1).getDay()
  const days = new Date(year, month + 1, 0).getDate()
  const cells = Array(first).fill(null)
  for (let d = 1; d <= days; d++) cells.push(toDay(new Date(year, month, d)))
  while (cells.length % 7) cells.push(null)
  return cells
}

export function DateField({ value, min, max, onChange, align = 'left', label }) {
  const [open, setOpen] = useState(false)
  const [cursor, setCursor] = useState(() => {
    const d = new Date(`${value || toDay()}T12:00:00`)
    return { year: d.getFullYear(), month: d.getMonth() }
  })
  const box = useRef(null)
  const today = toDay()

  // 열 때마다 고른 날짜가 있는 달로
  useEffect(() => {
    if (!open) return
    const d = new Date(`${value || today}T12:00:00`)
    setCursor({ year: d.getFullYear(), month: d.getMonth() })
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // 바깥을 누르거나 Esc면 닫기
  useEffect(() => {
    if (!open) return
    const onDown = (e) => box.current && !box.current.contains(e.target) && setOpen(false)
    const onKey = (e) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const move = (step) =>
    setCursor(({ year, month }) => {
      const d = new Date(year, month + step, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  const allowed = (day) => (!min || day >= min) && (!max || day <= max)
  const pick = (day) => {
    onChange(day)
    setOpen(false)
  }

  return (
    <div className="date-field" ref={box}>
      <button type="button" className={`date-btn ${open ? 'open' : ''}`} onClick={() => setOpen((v) => !v)} aria-haspopup="dialog" aria-expanded={open} aria-label={label}>
        {pretty(value)}
      </button>
      {open && (
        <div className={`date-pop ${align}`} role="dialog" aria-label={label || '날짜 선택'}>
          <div className="date-pop-head">
            <button type="button" onClick={() => move(-1)} aria-label="이전 달"><ArrowIcon left size={18} /></button>
            <b>{cursor.year}년 {cursor.month + 1}월</b>
            <button type="button" onClick={() => move(1)} aria-label="다음 달"><ArrowIcon size={18} /></button>
          </div>
          <div className="date-grid">
            {WEEK.map((w, i) => (
              <span key={w} className={`date-week ${i === 0 ? 'sun' : i === 6 ? 'sat' : ''}`}>{w}</span>
            ))}
            {monthCells(cursor.year, cursor.month).map((day, i) =>
              day ? (
                <button
                  type="button"
                  key={day}
                  className={`date-day ${day === value ? 'on' : ''} ${day === today ? 'today' : ''}`}
                  disabled={!allowed(day)}
                  onClick={() => pick(day)}
                >
                  {Number(day.slice(8))}
                </button>
              ) : (
                <span key={i} />
              )
            )}
          </div>
          {allowed(today) && (
            <button type="button" className="text-btn date-today" onClick={() => pick(today)}>오늘</button>
          )}
        </div>
      )}
    </div>
  )
}
