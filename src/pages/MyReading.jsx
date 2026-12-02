import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useReading } from '../store/reading.jsx'
import { BookShelf } from '../components/BookShelf.jsx'
import { ReadingCalendar } from '../components/ReadingCalendar.jsx'
import { Progress } from '../components/Review.jsx'
import { exportSvgAsPng, formatDate, hash } from '../lib/utils.js'
import { PALETTES, findPalette, bookColor } from '../lib/palettes.js'
import { useCoverColors } from '../lib/coverColor.js'
import { PalettePicker } from '../components/PalettePicker.jsx'
import { ViewTabs, usePaneClass } from '../components/ViewTabs.jsx'
import { RegionPicker } from '../components/RegionPicker.jsx'
import { DeviceLink } from '../components/DeviceLink.jsx'
import { LoanItem } from '../components/Loan.jsx'
import { useTheme } from '../lib/theme.js'
import { Capacitor } from '@capacitor/core'
import { SHOW_ALERT_TEST, testAlert } from '../lib/notify.js'
import { Seg } from '../components/Seg.jsx'
import { withCircle } from '../lib/transition.js'
import { CountUp } from '../lib/useCountUp.js'
import { applyIcon, canChangeIcon, currentIconKey, iconKey } from '../lib/appIcon.js'

const filters = [
  { key: 'all', label: '전체' },
  { key: 'year', label: '올해' },
  { key: 'month', label: '이번 달' },
]

const VIEWS = [['tower', '책장'], ['calendar', '캘린더']]
const MODES = [['light', '라이트'], ['dark', '다크'], ['auto', '자동']]
const LISTS = [['reading', '읽는 중'], ['wish', '읽고 싶은 책']]

export default function MyReading() {
  const { state, setColor, setRegion, setMode, toggleLibrary, toggleWish, sync } = useReading()
  // 실제 모드에선 진짜 인기 대출 책으로 샘플을 만들어야 눌렀을 때 책 상세가 열림
  const theme = useTheme()
  const [filter, setFilter] = useState('all')
  const [view, setView] = useState('tower') // 'tower' | 'calendar'
  const pane = usePaneClass(VIEWS, view)
  const [list, setList] = useState(null) // 'reading' | 'wish' (처음엔 읽는 중, 비어 있으면 읽고 싶은 책)
  const towerRef = useRef(null)
  // 읽는 중: 최근에 기록한 순 (대출로 들어와서 쪽수 기록이 아직 없으면 시작일 기준)
  const lastTouch = (r) => r.logs?.[0]?.date || r.startDate || ''
  const done = new Set(state.finished.map((f) => f.id)) // 완독해도 노트 때문에 읽는 중 기록이 남아 있어서 빼고 보여 줌
  const reading = Object.values(state.reading || {})
    .filter((r) => !done.has(r.id))
    .sort((x, y) => lastTouch(y).localeCompare(lastTouch(x)))

  // 목록 색 막대도 책장과 같은 세트 색으로
  const palette = findPalette(state.palette, state.color)
  const coverColors = useCoverColors([...state.finished, ...reading, ...(state.wishlist || [])])
  const colorOf = (b) => bookColor(b.id, coverColors[b.id], palette, state.color, hash) // { bg, text }
  const spineColor = (b) => colorOf(b).bg
  const wishlist = [...(state.wishlist || [])].reverse()
  const listKey = list || (reading.length === 0 && wishlist.length > 0 ? 'wish' : 'reading')
  const listPane = usePaneClass(LISTS, listKey)

  const now = new Date()
  const books = state.finished.filter((b) => {
    const d = new Date(b.date)
    if (filter === 'year') return d.getFullYear() === now.getFullYear()
    if (filter === 'month') return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
    return true
  })
  const totalPages = books.reduce((sum, b) => sum + (b.pages || 0), 0)
  const widthCm = (totalPages * 0.0065).toFixed(1) // 책장에서 차지하는 너비, 한 쪽 ≈ 0.065mm 기준 어림값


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
        </section>
      ) : (
      <section className={`card tower-card ${pane}`} key="tower">
        <Seg options={filters.map((f) => [f.key, f.label])} value={filter} onChange={setFilter} label="기간" />

        {books.length > 0 ? (
          <>
            <BookShelf books={books} palette={palette} exclude={state.color} exportRef={towerRef} bg={theme.bg} ink={theme.point} muted={theme.muted} />
            <div className="stats">
              <div><b><CountUp value={books.length} /></b><span>권</span></div>
              <div><b><CountUp value={totalPages} format={(v) => v.toLocaleString()} /></b><span>페이지</span></div>
              <div><b><CountUp value={widthCm} decimals={1} /></b><span>너비(cm)</span></div>
            </div>
            <button className="btn full" onClick={() => exportSvgAsPng(towerRef.current, 'readmap-책장.png')}>
              이미지로 저장
            </button>
          </>
        ) : (
          <div className="empty">
            <p>아직 쌓인 책이 없습니다.</p>
          </div>
        )}
      </section>
      )}

      {/* 읽는 중 · 읽고 싶은 책: 위 완독 책장과 같은 카드. 스위치로 바꾸고, 책장 아래에 목록 (다 읽은 책은 위 책장에 있어서 뺌) */}
      <section className="card tower-card list-card">
        <Seg options={LISTS.map(([key, label]) => [key, `${label} ${key === 'reading' ? reading.length : wishlist.length}`])} value={listKey} onChange={setList} label="책 목록" />
        <div className={listPane} key={listKey}>
          {listKey === 'reading' ? (
            <>
              {reading.length > 0 && <BookShelf books={[...reading].reverse()} palette={palette} exclude={state.color} bg={theme.bg} ink={theme.point} muted={theme.muted} />}
              {reading.length === 0 && <p className="muted small list-empty">읽는 중인 책이 없습니다. 책 상세에서 기록을 남기면 여기에 모입니다.</p>}
              <ul className="finished">
                {reading.map((r) => (
                  <li key={r.id}>
                    <span className="spine" style={{ background: spineColor(r) }} />
                    <div className="finished-body">
                      <Link to={`/book/${r.id}`}>{r.title}</Link>
                      {r.logs?.[0] ? <Progress page={r.logs[0].page} total={r.pages} /> : <span className="muted small">아직 p. 기록 전</span>}
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <>
              {/* 책장은 넣은 순(최근이 오른쪽), 목록은 최근에 넣은 순. 다 읽으면 저절로 빠짐 */}
              {wishlist.length > 0 && <BookShelf books={state.wishlist} palette={palette} exclude={state.color} bg={theme.bg} ink={theme.point} muted={theme.muted} />}
              {wishlist.length === 0 && <p className="muted small list-empty">책 상세에서 북마크를 누르면 여기에 모입니다.</p>}
              <ul className="finished">
                {wishlist.map((w) => (
                  <li key={w.id}>
                    <span className="spine" style={{ background: spineColor(w) }} />
                    <div className="finished-body">
                      <Link to={`/book/${w.id}`}>{w.title}</Link>
                      {w.author && <p className="muted small">{w.author}</p>}
                    </div>
                    <span className="muted small">{formatDate(w.addedAt)}</span>
                    <button className="x" onClick={() => toggleWish(w)} aria-label={`${w.title} 읽고 싶은 책에서 빼기`}>×</button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>

      <section className="card">
        <h3>나의 색</h3>
        <PalettePicker palette={palette.id} color={state.color} onPick={(bg, id, e) => withCircle(e.clientX, e.clientY, () => setColor(bg, id))} />
        {canChangeIcon() && <IconApply paletteId={palette.id} color={state.color} />}
        <p className="muted small">선택한 세트는 앱 전체에 적용되며, 타인에게는 색상으로만 표시됩니다.</p>

        <h3 className="mode-title">화면 모드</h3>
        {/* 색·모드를 바꾸면 누른 자리에서 새 테마가 원으로 퍼짐 */}
        <Seg options={MODES} value={state.mode || 'auto'} onChange={(key, e) => withCircle(e.clientX, e.clientY, () => setMode(key))} label="화면 모드" />
        <p className="muted small">라이트 모드에서는 배경색, 다크 모드에서는 글자색으로 적용됩니다.</p>
      </section>

      <section>
        <h2>나의 지역</h2>
        <RegionPicker value={state.region} onChange={setRegion} />
        <p className="muted small region-note">책 상세에서 이 지역 도서관의 소장·대출 여부를 보여 줍니다.</p>
      </section>

      <section>
        <div className="section-head">
          <h2>자주 가는 도서관</h2>
          {/* 검색 > 도서관 탭으로: 거기서 ☆로 추가 */}
          <Link className="text-btn" to="/search?type=lib">+ 추가</Link>
        </div>
        {state.libraries.length === 0 && <p className="muted small">추가를 눌러 도서관을 찾거나, 책 상세의 소장 도서관에서 ☆를 누르면 됩니다.</p>}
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
        <p className="muted small">여러 기기에서 같은 기록을 쓸 수 있습니다.</p>
        <DeviceLink />
      </section>

      <DeleteAll deleteAll={sync.deleteAll} linked={sync.available} />

      {SHOW_ALERT_TEST && Capacitor.isNativePlatform() && <AlertTest />}
    </>
  )
}

// 알림 테스트 (출시 전에 notify.js의 SHOW_ALERT_TEST를 false로)
function AlertTest() {
  const [msg, setMsg] = useState('')
  const run = async () => {
    try {
      setMsg(await testAlert())
    } catch (e) {
      setMsg(`알림을 예약하지 못했습니다. (${e?.message || e})`)
    }
  }
  return (
    <section>
      <h2>알림 테스트</h2>
      <button className="btn" onClick={run}>10초 뒤 알림 보내기</button>
      {msg && <p className="muted small">{msg}</p>}
    </section>
  )
}

// 앱 아이콘에도 적용: 고른 칸과 지금 아이콘이 다를 때만 버튼 활성
function IconApply({ paletteId, color }) {
  const want = iconKey(paletteId, color)
  const [current, setCurrent] = useState(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    currentIconKey().then(setCurrent).catch(() => {})
  }, [])
  if (!want) return null
  const chip = PALETTES.find((p) => p.id === paletteId).colors[Number(want.split('_').pop())]
  const same = current === want

  const apply = async () => {
    // 안드로이드만 앱이 다시 시작됨 (iOS는 시스템이 바뀌었다고 알려 줌)
    if (Capacitor.getPlatform() === 'android' && !window.confirm('앱 아이콘을 바꾸면 앱이 다시 시작됩니다. 바꿀까요?')) return
    setBusy(true)
    try {
      await applyIcon(want) // 성공하면 앱이 재시작돼서 아래는 보통 안 탐
      setCurrent(want)
    } catch {
      window.alert('아이콘을 바꾸지 못했습니다.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="icon-apply">
      <span className="icon-preview" style={{ background: chip.bg }} aria-hidden="true">
        <i style={{ background: chip.text }} />
      </span>
      <button className="btn" onClick={apply} disabled={same || busy}>
        {same ? '앱 아이콘에 적용됨' : '앱 아이콘에도 적용'}
      </button>
    </div>
  )
}

// 모든 기록 삭제 + 개인정보처리방침 링크 (스토어 필수)
function DeleteAll({ deleteAll, linked }) {
  const [busy, setBusy] = useState(false)
  const run = async () => {
    const extra = linked ? ' 기기 연결로 함께 쓰는 다른 기기의 기록도 삭제됩니다.' : ''
    if (!window.confirm(`이 기기와 서버에 저장된 모든 기록을 삭제합니다.${extra} 되돌릴 수 없습니다.`)) return
    setBusy(true)
    try {
      await deleteAll()
      window.scrollTo(0, 0)
    } catch {
      window.alert('서버에 연결하지 못해 삭제하지 않았습니다. 인터넷 연결을 확인한 뒤 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="data-section">
      <h2>기록 관리</h2>
      <p className="muted small">다 읽은 책, 읽는 중, 대출, 자주 가는 도서관, 색 및 지역 설정을 모두 삭제하고 처음 상태로 돌아갑니다.</p>
      <button className="btn danger" onClick={run} disabled={busy}>
        {busy ? '삭제하는 중' : '모든 기록 삭제'}
      </button>
      <p className="small">
        <Link to="/privacy" className="muted">개인정보처리방침</Link>
      </p>
    </section>
  )
}
