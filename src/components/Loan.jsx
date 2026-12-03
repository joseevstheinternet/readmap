// 도서관 대출: 기록 입력칸 + 대출 한 줄 (D-day, 반납·연장)
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { addDays, daysUntil, dueLabel, formatDate, toDay } from '../lib/utils.js'
import { useReading } from '../store/reading.jsx'
import { searchLibraries } from '../api/library.js'
import { DateField } from './DateField.jsx'
import { Select } from './Select.jsx'
import { CloseIcon } from './Icons.jsx'

// 반납 예정일 표시 색: 3일 이내면 강조, 지나면 경고
export const dueTone = (day) => {
  const n = daysUntil(day)
  return n < 0 ? 'over' : n <= 3 ? 'soon' : ''
}

// libraries: 고를 수 있는 도서관 [{ code, name }] (자주 가는 도서관 먼저)
export function LoanForm({ libraries, onSave, onCancel }) {
  const { state } = useReading()
  const today = toDay()
  const [lib, setLib] = useState(libraries[0]?.code || '_custom')
  const [custom, setCustom] = useState({ name: '', code: '' }) // 직접 입력: 자동 완성에서 고르면 code도 채움
  const [loanDate, setLoanDate] = useState(today)
  const [dueDate, setDueDate] = useState(addDays(today, 14))
  const [period, setPeriod] = useState(14) // 대출일을 바꾸면 반납일도 같이 밀리게

  const changeLoanDate = (day) => {
    setLoanDate(day)
    setDueDate(addDays(day, period))
  }
  const pick = (days) => {
    setPeriod(days)
    setDueDate(addDays(loanDate, days))
  }

  function onSubmit(e) {
    e.preventDefault()
    const chosen = libraries.find((l) => l.code === lib)
    const libName = chosen ? chosen.name : custom.name.trim()
    if (!libName) return
    onSave({ libCode: chosen?.code || custom.code, libName, loanDate, dueDate: dueDate < loanDate ? loanDate : dueDate })
  }

  return (
    <form className="card loan-form" onSubmit={onSubmit}>
      <div className="field">
        <span className="field-label">빌린 도서관</span>
        <Select
          label="빌린 도서관"
          value={lib}
          onChange={setLib}
          options={[
            ...libraries.map((l) => ({ value: l.code, label: l.name, sub: l.address })),
            { value: '_custom', label: '직접 입력', sub: '목록에 없는 도서관' },
          ]}
        />
      </div>
      {lib === '_custom' && (
        <LibraryInput value={custom.name} onChange={setCustom} region={state.region?.sido || '11'} pastNames={(state.loans || []).map((l) => l.libName)} />
      )}
      <div className="date-range">
        <div className="field">
          <span className="field-label">대출일</span>
          <DateField value={loanDate} max={today} onChange={changeLoanDate} label="대출일" />
        </div>
        <span className="date-tilde">~</span>
        <div className="field">
          <span className="field-label">반납 예정일</span>
          <DateField value={dueDate} min={loanDate} onChange={setDueDate} label="반납 예정일" align="right" />
        </div>
      </div>
      <div className="loan-chips">
        {[14, 21].map((d) => (
          <button key={d} type="button" className={`chip ${dueDate === addDays(loanDate, d) ? 'on' : ''}`} onClick={() => pick(d)}>
            +{d}일
          </button>
        ))}
        <span className="muted small">도서관마다 대출 기간이 다릅니다.</span>
      </div>
      <div className="form-actions">
        <button type="button" className="btn" onClick={onCancel}>취소</button>
        <button className="btn primary">저장</button>
      </div>
    </form>
  )
}

// 도서관 이름 직접 입력 + 자동 완성
// 후보: 예전에 빌린 도서관 이름 → 나의 지역(시도) 도서관 전체 (처음 열 때 한 번 불러옴, 캐시됨)
function LibraryInput({ value, onChange, region, pastNames }) {
  const [regionLibs, setRegionLibs] = useState([])
  const [focus, setFocus] = useState(false)
  const [active, setActive] = useState(0) // 키보드로 고르는 위치

  useEffect(() => {
    searchLibraries('', region)
      .then(setRegionLibs)
      .catch(() => setRegionLibs([]))
  }, [region])

  const q = value.trim()
  const past = [...new Set(pastNames.filter(Boolean))].map((name) => ({ code: '', name, address: '예전에 빌린 곳' }))
  const pool = [...past, ...regionLibs.filter((l) => !past.some((p) => p.name === l.name))]
  // 띄어쓰기 무시하고 이름·주소에 들어 있으면 후보 (예: '독산' → 금천구립독산도서관)
  const norm = (t) => t.replace(/\s/g, '')
  const matches = (q ? pool.filter((l) => norm(l.name).includes(norm(q)) || norm(l.address || '').includes(norm(q))) : past).slice(0, 6)
  const show = focus && matches.length > 0 && !(matches.length === 1 && matches[0].name === q)

  const choose = (l) => {
    onChange({ name: l.name, code: l.code })
    setFocus(false)
  }
  const onKey = (e) => {
    if (!show) return
    if (e.key === 'ArrowDown') setActive((i) => Math.min(i + 1, matches.length - 1))
    else if (e.key === 'ArrowUp') setActive((i) => Math.max(i - 1, 0))
    else if (e.key === 'Enter') choose(matches[active])
    else return
    e.preventDefault()
  }

  return (
    <div className="lib-input">
      <input
        className="loan-custom"
        value={value}
        onChange={(e) => {
          onChange({ name: e.target.value, code: '' })
          setActive(0)
        }}
        onFocus={() => setFocus(true)}
        onBlur={() => setTimeout(() => setFocus(false), 120)} // 후보를 누를 시간
        onKeyDown={onKey}
        maxLength={60}
        placeholder="도서관 이름 (예: 독산)"
        autoComplete="off"
        role="combobox"
        aria-expanded={show}
        aria-autocomplete="list"
        autoFocus
        required
      />
      {show && (
        <ul className="pop-list" role="listbox">
          {matches.map((l, i) => (
            <li key={l.code || l.name} role="option" aria-selected={i === active}>
              <button type="button" className={i === active ? 'on' : ''} onMouseDown={(e) => e.preventDefault()} onClick={() => choose(l)}>
                <b>{l.name}</b>
                <span className="muted small">{l.address}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

// 대출 한 줄. withTitle: 나의 독서처럼 여러 책이 섞인 목록이면 제목도 보여 줌
export function LoanItem({ loan, withTitle, onReturned }) {
  const { returnLoan, extendLoan, removeLoan } = useReading()
  const [confirmDelete, setConfirmDelete] = useState(false)
  return (
    <div className="loan-item">
      <div className="loan-body">
        {withTitle && (
          <Link className="loan-title" to={`/book/${loan.bookId}`}>{loan.title}</Link>
        )}
        <span className="muted small">
          {loan.libName} · {formatDate(loan.dueDate).slice(5)}까지{loan.extended ? ' · 연장함' : ''}
        </span>
      </div>
      <span className={`due ${dueTone(loan.dueDate)}`}>{dueLabel(loan.dueDate)}</span>
      <div className="loan-actions">
        {!loan.extended && (
          <button className="text-btn" onClick={() => extendLoan(loan.id)}>연장</button>
        )}
        <button
          className="btn small primary"
          onClick={() => {
            returnLoan(loan.id)
            onReturned?.(loan)
          }}
        >
          반납
        </button>
        {confirmDelete ? (
          <button className="text-btn danger" onClick={() => removeLoan(loan.id)}>기록 삭제</button>
        ) : (
          <button className="x" onClick={() => setConfirmDelete(true)} aria-label="대출 기록 삭제"><CloseIcon size={16} /></button>
        )}
      </div>
    </div>
  )
}
