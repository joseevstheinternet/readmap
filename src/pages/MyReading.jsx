import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useReading, isSample } from '../store/reading.jsx'
import { getPopularBooks, USE_MOCK } from '../api/library.js'
import { BookShelf } from '../components/BookShelf.jsx'
import { ReadingCalendar } from '../components/ReadingCalendar.jsx'
import { Progress } from '../components/Review.jsx'
import { exportSvgAsPng, formatDate, hash } from '../lib/utils.js'
import { findPalette, bookColor } from '../lib/palettes.js'
import { useCoverColors } from '../lib/coverColor.js'
import { PalettePicker } from '../components/PalettePicker.jsx'
import { ViewTabs, usePaneClass } from '../components/ViewTabs.jsx'
import { RegionPicker } from '../components/RegionPicker.jsx'
import { DeviceLink } from '../components/DeviceLink.jsx'
import { LoanItem } from '../components/Loan.jsx'
import { useTheme } from '../lib/theme.js'

const filters = [
  { key: 'all', label: '전체' },
  { key: 'year', label: '올해' },
  { key: 'month', label: '이번 달' },
]

const VIEWS = [['tower', '책장'], ['calendar', '캘린더']]

export default function MyReading() {
  const { state, setColor, setRegion, setMode, fillSample, clearSample, removeFinished, toggleLibrary } = useReading()
  const hasSample = state.finished.some(isSample)
  // 실제 모드에선 진짜 인기 대출 책으로 샘플을 만들어야 눌렀을 때 책 상세가 열림
  const loadSample = () => (USE_MOCK ? fillSample() : getPopularBooks().then((books) => fillSample(books)).catch(() => {}))
  const theme = useTheme()
  const [filter, setFilter] = useState('all')
  const [view, setView] = useState('tower') // 'tower' | 'calendar'
  const pane = usePaneClass(VIEWS, view)
  const [hex, setHex] = useState(state.color || '')
  const towerRef = useRef(null)
  // 읽는 중: 최근에 기록한 순 (대출로 들어와서 쪽수 기록이 아직 없으면 시작일 기준)
  const lastTouch = (r) => r.logs?.[0]?.date || r.startDate || ''
  const reading = Object.values(state.reading || {}).sort((x, y) => lastTouch(y).localeCompare(lastTouch(x)))

  useEffect(() => setHex(state.color || ''), [state.color])

  // 목록 색 막대도 책장과 같은 세트 색으로
  const palette = findPalette(state.palette, state.color)
  const coverColors = useCoverColors([...state.finished, ...reading])
  const colorOf = (b) => bookColor(b.id, coverColors[b.id], palette, state.color, hash) // { bg, text }
  const spineColor = (b) => colorOf(b).bg

  const now = new Date()
  const books = state.finished.filter((b) => {
    const d = new Date(b.date)
    if (filter === 'year') return d.getFullYear() === now.getFullYear()
    if (filter === 'month') return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
    return true
  })
  const totalPages = books.reduce((sum, b) => sum + (b.pages || 0), 0)
  const widthCm = (totalPages * 0.0065).toFixed(1) // 책장에서 차지하는 너비, 한 쪽 ≈ 0.065mm 기준 어림값

  function saveHex(e) {
    e.preventDefault()
    if (/^#[0-9a-fA-F]{6}$/.test(hex)) setColor(hex.toLowerCase())
    else setHex(state.color || '')
  }

  // 반납 전인 대출, 반납일 가까운 순
  const loans = (state.loans || []).filter((l) => !l.returnedDate).sort((a, b) => a.dueDate.localeCompare(b.dueDate))

  return (
    <>
      {loans.length > 0 && (
        <section className="loans-section">
          <h2>빌린 책</h2>
          <div className="card loan-card">
            {loans.map((l) => (
              <LoanItem key={l.id} loan={l} withTitle />
            ))}
          </div>
        </section>
      )}

      <ViewTabs tabs={VIEWS} value={view} onChange={setView} />

      {view === 'calendar' ? (
        <section className={`card ${pane}`} key="calendar">
          <ReadingCalendar finished={state.finished} reading={reading} loans={loans} colorOf={colorOf} />
          {state.finished.length === 0 && reading.length === 0 && (
            <div className="empty">
              <p className="muted small">읽는 중이나 완독을 기록하면 캘린더에 표시됩니다.</p>
              <button className="btn" onClick={loadSample}>샘플로 미리보기</button>
            </div>
          )}
        </section>
      ) : (
      <section className={`card tower-card ${pane}`} key="tower">
        <div className="seg">
          {filters.map((f) => (
            <button key={f.key} className={filter === f.key ? 'on' : ''} onClick={() => setFilter(f.key)}>{f.label}</button>
          ))}
        </div>

        {books.length > 0 ? (
          <>
            <BookShelf books={books} palette={palette} exclude={state.color} exportRef={towerRef} bg={theme.bg} ink={theme.point} muted={theme.muted} />
            <div className="stats">
              <div><b>{books.length}</b><span>권</span></div>
              <div><b>{totalPages.toLocaleString()}</b><span>쪽</span></div>
              <div><b>{widthCm}</b><span>cm 너비</span></div>
            </div>
            <button className="btn full" onClick={() => exportSvgAsPng(towerRef.current, 'readmap-책장.png')}>
              이미지로 저장
            </button>
          </>
        ) : (
          <div className="empty">
            <p>아직 쌓인 책이 없습니다.</p>
            <p className="muted small">책 상세에서 ‘완독’을 누르면 책장에 꽂힙니다.</p>
            {state.finished.length === 0 && (
              <button className="btn" onClick={loadSample}>샘플로 미리보기</button>
            )}
          </div>
        )}
      </section>
      )}

      <section className="card">
        <h3>나의 색</h3>
        <form onSubmit={saveHex} className="color-row">
          <label className="dot big color-dot" style={{ background: state.color }} title="눌러서 색 바꾸기">
            <input type="color" value={state.color || '#000000'} onChange={(e) => setColor(e.target.value)} aria-label="색 고르기" />
          </label>
          <input value={hex} onChange={(e) => setHex(e.target.value)} onBlur={saveHex} maxLength={7} spellCheck={false} />
        </form>
        <PalettePicker palette={palette.id} color={state.color} onPick={setColor} />
        <p className="muted small">세트에서 고르거나 코드를 입력해 변경할 수 있습니다.<br />선택한 색은 앱 전체에, 세트는 책장에 적용되며, 다른 사람에게는 색상으로만 표시됩니다.</p>

        <h3 className="mode-title">화면 모드</h3>
        <div className="seg">
          {[['light', '라이트'], ['dark', '다크'], ['auto', '자동']].map(([key, label]) => (
            <button key={key} className={(state.mode || 'auto') === key ? 'on' : ''} onClick={() => setMode(key)}>{label}</button>
          ))}
        </div>
        <p className="muted small">라이트 모드에서는 배경색, 다크 모드에서는 글자색으로 적용됩니다. 자동은 기기 설정을 따릅니다.</p>
      </section>

      {reading.length > 0 && (
        <section>
          <h2>읽는 중</h2>
          <ul className="finished">
            {reading.map((r) => (
              <li key={r.id}>
                <span className="spine" style={{ background: spineColor(r) }} />
                <div className="finished-body">
                  <Link to={`/book/${r.id}`}>{r.title}</Link>
                  {r.logs?.[0] ? <Progress page={r.logs[0].page} total={r.pages} /> : <span className="muted small">아직 쪽수 기록 전</span>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="section-head">
          <h2>다 읽은 책</h2>
          {hasSample && <button className="text-btn" onClick={clearSample}>샘플 지우기</button>}
        </div>
        {state.finished.length === 0 && <p className="muted small">완독한 책이 없습니다.</p>}
        <ul className="finished">
          {[...state.finished].reverse().map((b) => (
            <li key={b.id}>
              <span className="spine" style={{ background: spineColor(b) }} />
              <div className="finished-body">
                <Link to={`/book/${b.id}`}>{b.title}</Link>
                {b.review && <p className="muted small">{b.review}</p>}
              </div>
              <span className="muted small">
                {b.startDate && b.startDate !== b.date.slice(0, 10) ? `${formatDate(b.startDate).slice(5)} ~ ` : ''}
                {formatDate(b.date)}
              </span>
              <button className="x" onClick={() => removeFinished(b.id)} aria-label="삭제">×</button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>나의 지역</h2>
        <RegionPicker value={state.region} onChange={setRegion} />
        <p className="muted small region-note">책 상세에서 이 지역 도서관의 소장·대출 여부를 보여 줍니다.</p>
      </section>

      <section>
        <h2>자주 가는 도서관</h2>
        {state.libraries.length === 0 && <p className="muted small">책 상세나 도서관 검색에서 ☆를 눌러 추가할 수 있습니다.</p>}
        <ul className="finished">
          {state.libraries.map((l) => (
            <li key={l.code}>
              <span>{l.name}</span>
              <span className="muted small">{l.address}</span>
              <button className="x" onClick={() => toggleLibrary(l)} aria-label="삭제">×</button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>기기 연결</h2>
        <p className="muted small">휴대폰과 컴퓨터처럼 여러 기기에서 같은 기록을 쓸 수 있습니다.</p>
        <DeviceLink />
      </section>
    </>
  )
}
