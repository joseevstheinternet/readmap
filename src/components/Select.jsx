// 드롭다운: 브라우저 기본 목록은 꾸밀 수 없어서 도서관 자동 완성 목록과 같은 모양으로 직접 그림
// options: [{ value, label, sub? }]
import { useEffect, useRef, useState } from 'react'

export function Select({ value, options, onChange, label }) {
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0) // 키보드로 고르는 위치
  const [up, setUp] = useState(false) // 아래 공간이 부족하면 위로 펼침
  const box = useRef(null)
  const current = options.find((o) => o.value === value)

  // 열 때 지금 고른 항목에 맞춤
  useEffect(() => {
    if (!open) return
    setActive(Math.max(0, options.findIndex((o) => o.value === value)))
    const r = box.current?.getBoundingClientRect()
    if (r) setUp(window.innerHeight - r.bottom < 300 && r.top > window.innerHeight - r.bottom)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  // 바깥을 누르면 닫기
  useEffect(() => {
    if (!open) return
    const onDown = (e) => box.current && !box.current.contains(e.target) && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [open])

  const choose = (o) => {
    onChange(o.value)
    setOpen(false)
  }
  const onKey = (e) => {
    if (e.key === 'Escape') return setOpen(false)
    if (!open && (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault()
      return setOpen(true)
    }
    if (!open) return
    if (e.key === 'ArrowDown') setActive((i) => Math.min(i + 1, options.length - 1))
    else if (e.key === 'ArrowUp') setActive((i) => Math.max(i - 1, 0))
    else if (e.key === 'Enter' || e.key === ' ') choose(options[active])
    else return
    e.preventDefault()
  }

  return (
    <div className="select-box" ref={box}>
      <button type="button" className={`select-btn ${open ? 'open' : ''}`} onClick={() => setOpen((v) => !v)} onKeyDown={onKey}
        aria-haspopup="listbox" aria-expanded={open} aria-label={label}>
        {current?.label ?? '선택'}
      </button>
      {open && (
        <ul className={`pop-list ${up ? 'up' : ''}`} role="listbox" aria-label={label}>
          {options.map((o, i) => (
            <li key={o.value} role="option" aria-selected={o.value === value}>
              <button type="button" className={`${i === active ? 'on' : ''} ${o.value === value ? 'picked' : ''}`} onClick={() => choose(o)} onMouseEnter={() => setActive(i)}>
                <b>{o.label}</b>
                {o.sub && <span className="muted small">{o.sub}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
