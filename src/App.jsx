import { useEffect, useRef, useState } from 'react'
import { BrowserRouter, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { App as NativeApp } from '@capacitor/app'
import { syncLoanAlerts } from './lib/notify.js'
import { haptic } from './lib/haptics.js'
import { ReadingProvider, useReading } from './store/reading.jsx'
import { PALETTES } from './lib/palettes.js'
import { PalettePicker } from './components/PalettePicker.jsx'
import { RegionPicker } from './components/RegionPicker.jsx'
import { useApplyTheme } from './lib/theme.js'
import { HomeIcon, SearchIcon, SettingsIcon, ShelfIcon } from './components/Icons.jsx'
import { USE_MOCK } from './api/library.js'
import Home from './pages/Home.jsx'
import Search from './pages/Search.jsx'
import BookDetail from './pages/BookDetail.jsx'
import MyReading from './pages/MyReading.jsx'
import Privacy from './pages/Privacy.jsx'
import Settings from './pages/Settings.jsx'

const tabs = [
  { to: '/', label: '홈', Icon: HomeIcon, end: true },
  { to: '/search', label: '검색', Icon: SearchIcon },
  { to: '/me', label: '나의 독서', Icon: ShelfIcon },
]

// 예전 주소(#/book/...)로 들어오면 새 주소(/book/...)로 바꿔 줌
if (window.location.hash.startsWith('#/')) {
  window.history.replaceState(null, '', window.location.hash.slice(1))
}

export default function App() {
  return (
    <ReadingProvider>
      <BrowserRouter>
        <Shell />
      </BrowserRouter>
    </ReadingProvider>
  )
}

function Shell() {
  const { state, sync } = useReading()
  const { pathname } = useLocation()
  // 당겨서 새로고침: 지금 화면을 다시 그려서(데이터 다시 불러옴) + 다른 기기 기록 받아오기
  const [refreshKey, setRefreshKey] = useState(0)
  const pull = usePullToRefresh(async () => {
    setRefreshKey((k) => k + 1)
    await sync.refresh().catch(() => {})
  })
  useApplyTheme()
  const exitHint = useBackButton()
  const edge = useEdgeSwipeBack()
  // 대출이 바뀔 때마다 반납 알림을 다시 잡음 (앱에서만)
  useEffect(() => {
    syncLoanAlerts(state.loans)
  }, [state.loans])
  return (
    <div className="app">
      {USE_MOCK && <div className="mock-banner">예시 데이터 모드</div>}
      {/* 어느 화면에서든 위에 고정되는 헤더: 로고는 홈, 색 원은 나의 독서로 */}
      <header className="app-head">
        <Link to="/" className="logo">READMAP</Link>
        <div className="head-right">
          {/* 나의 독서·설정에선 설정 아이콘 (설정을 나의 독서에서 따로 뺌) */}
          {(pathname === '/me' || pathname === '/settings') && (
            <Link to="/settings" className={`head-icon ${pathname === '/settings' ? 'on' : ''}`} aria-label="설정">
              <SettingsIcon size={22} />
            </Link>
          )}
          <Link to="/me" className="me-dot" style={{ background: state.color || '#ccc' }} aria-label="나의 독서" />
        </div>
      </header>
      <main className="page">
        <Routes key={refreshKey}>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/book/:id" element={<BookDetail />} />
          <Route path="/ai" element={<Navigate to="/search" replace />} />
          <Route path="/me" element={<MyReading />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
      <TabBar tabs={tabs} />
      {exitHint && <div className="app-toast" role="status">한 번 더 누르면 종료됩니다</div>}
      {(pull.p > 0 || pull.busy) && (
        <div className={`pull-refresh ${pull.busy ? 'busy' : ''} ${pull.p >= 1 ? 'ready' : ''}`} style={{ '--p': pull.busy ? 1 : pull.p }} aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 18 18"><path d="M14.5 9a5.5 5.5 0 1 1-1.6-3.9M14.5 3v3.5H11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
      )}
      {edge > 0 && (
        <div className={`edge-back ${edge >= 1 ? 'ready' : ''}`} style={{ '--p': edge }} aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 16 16"><path d="M10 3L5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </div>
      )}
      {!state.color && pathname !== '/privacy' && <ColorOnboarding />} {/* 방침은 스토어 심사용 주소라 색 고르기 없이 바로 */}
    </div>
  )
}

// 아이폰엔 뒤로 버튼이 없어서: 화면 왼쪽 끝(24px 안)에서 오른쪽으로 90px 넘게 밀었다 놓으면 이전 화면
// 웹뷰 자체 스와이프 기능은 앱 안 화면 이동(pushState)에서 동작하지 않아 직접 만듦. 미는 정도(0~1)를 돌려줌
const EDGE_START = 24
const EDGE_GO = 90
function useEdgeSwipeBack() {
  const navigate = useNavigate()
  const [p, setP] = useState(0)
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'ios') return
    let drag = null
    const onStart = (e) => {
      const t = e.touches[0]
      drag = t.clientX <= EDGE_START && window.history.state?.idx > 0 ? { x: t.clientX, y: t.clientY, ready: false } : null
    }
    const onMove = (e) => {
      if (!drag) return
      const t = e.touches[0]
      const dx = t.clientX - drag.x
      const dy = Math.abs(t.clientY - drag.y)
      if (dy > 40 && dy > dx) return ((drag = null), setP(0)) // 세로 스크롤이면 취소
      const next = Math.max(0, Math.min(1, dx / EDGE_GO))
      if (next >= 1 && !drag.ready) haptic.tick() // 놓으면 돌아가는 지점에서 톡
      drag.ready = next >= 1
      setP(next)
    }
    const onEnd = () => {
      if (drag?.ready) navigate(-1)
      drag = null
      setP(0)
    }
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchmove', onMove, { passive: true })
    window.addEventListener('touchend', onEnd)
    window.addEventListener('touchcancel', onEnd)
    return () => {
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onEnd)
    }
  }, [navigate])
  return p
}

// 화면 맨 위에서 아래로 당겼다 놓으면 새로고침 (앱·웹 모두)
// 손가락 이동의 절반만큼 따라오고, 140px(표시 70px) 넘게 당기면 준비 → 놓으면 onRefresh
// 창(영수증·바코드·색 고르기)이 떠 있거나 아이폰 왼쪽 끝(뒤로 가기)에서 시작하면 안 함
const PULL_GO = 70
const OVERLAY = '.modal-bg, .receipt-bg, .scanner'
function usePullToRefresh(onRefresh) {
  const [p, setP] = useState(0)
  const [busy, setBusy] = useState(false)
  const run = useRef(onRefresh)
  run.current = onRefresh
  useEffect(() => {
    const busyRef = { current: false } // 새로고침 중엔 다시 안 당겨지게
    let drag = null
    const onStart = (e) => {
      const t = e.touches[0]
      const ok = !busyRef.current && window.scrollY <= 0 && t.clientX > EDGE_START && !document.querySelector(OVERLAY)
      drag = ok ? { x: t.clientX, y: t.clientY, ready: false } : null
    }
    const onMove = (e) => {
      if (!drag) return
      const t = e.touches[0]
      const dy = t.clientY - drag.y
      if (window.scrollY > 0 || Math.abs(t.clientX - drag.x) > Math.abs(dy)) return ((drag = null), setP(0)) // 스크롤 중이거나 옆으로 밀면 취소
      const next = Math.max(0, Math.min(1, dy / 2 / PULL_GO))
      if (next >= 1 && !drag.ready) haptic.tick()
      drag.ready = next >= 1
      setP(next)
    }
    const onEnd = async () => {
      const go = drag?.ready
      drag = null
      setP(0)
      if (!go) return
      busyRef.current = true
      setBusy(true)
      await Promise.all([run.current(), new Promise((r) => setTimeout(r, 600))]) // 너무 빨리 사라지면 됐는지 모름
      busyRef.current = false
      setBusy(false)
    }
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchmove', onMove, { passive: true })
    window.addEventListener('touchend', onEnd)
    window.addEventListener('touchcancel', onEnd)
    return () => {
      window.removeEventListener('touchstart', onStart)
      window.removeEventListener('touchmove', onMove)
      window.removeEventListener('touchend', onEnd)
      window.removeEventListener('touchcancel', onEnd)
    }
  }, [])
  return { p, busy }
}

// 안드로이드 뒤로가기: 홈이 아니면 이전 화면
// 홈에서는 안내 띄우고, 2초 안에 한 번 더 누르면 백그라운드로 (완전 종료 X → 다시 열면 그대로)
// 안내가 떠 있는지 돌려줌
const EXIT_WAIT = 2000

function useBackButton() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const [hint, setHint] = useState(false)
  const lastBack = useRef(0) // 홈에서 마지막으로 누른 시각

  useEffect(() => {
    if (!hint) return
    const t = setTimeout(() => setHint(false), EXIT_WAIT)
    return () => clearTimeout(t)
  }, [hint])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const sub = NativeApp.addListener('backButton', () => {
      if (pathname === '/') {
        const now = Date.now()
        if (now - lastBack.current < EXIT_WAIT) {
          lastBack.current = 0
          setHint(false)
          NativeApp.minimizeApp()
        } else {
          lastBack.current = now
          setHint(true)
        }
      } else if (window.history.state?.idx > 0) navigate(-1) // 앱 안에서 이동한 기록이 있을 때만 뒤로
      else navigate('/', { replace: true })
    })
    return () => {
      sub.then((s) => s.remove())
    }
  }, [pathname, navigate])
  return hint
}

// 첫 방문 시 색 선택 (가입 대체, rlog 스타일 익명 정체성)
// 이 창은 테마와 상관없이 흰 배경 + 먹색 글자로 고정 (CSS .modal에서 변수 덮어씀)
function ColorOnboarding() {
  const { setColor, setRegion } = useReading()
  const [region, setRegionDraft] = useState({ sido: '11', dtl: '' })
  const [picked, setPicked] = useState({ palette: PALETTES[0].id, color: PALETTES[0].colors[0].bg })
  return (
    <div className="modal-bg">
      <div className="modal">
        <h2>나를 나타낼 색 선택</h2>
        <p className="muted small modal-desc">이름 대신 색상으로 기록되고, 언제든지 바꿀 수 있습니다. 책장의 책은 고른 세트의 색으로 꽂힙니다.</p>
        <PalettePicker palette={picked.palette} color={picked.color} onPick={(color, palette) => setPicked({ palette, color })} />
        <p className="modal-label">자주 가는 지역</p>
        <RegionPicker value={region} onChange={setRegionDraft} />
        <p className="muted small">이 지역 도서관의 소장·대출 여부를 먼저 보여 줍니다.</p>
        <button
          className="btn primary full"
          onClick={() => {
            setRegion(region)
            setColor(picked.color, picked.palette)
          }}
        >
          시작하기
        </button>
      </div>
    </div>
  )
}

// 하단 탭바: 떠 있는 유리 알약 + 고른 탭 뒤 바탕(thumb)
// 누르면 바탕이 스프링처럼 늘어났다 미끄러져 가고, 바탕을 끌면 손가락을 따라오다 놓은 자리 가까운 탭으로 감
// 아이콘만, 이름은 스크린리더용. 고른 탭은 아이콘을 다시 그리며 톡 튐 (key로 애니메이션 재시작)
const TAB_FROM_KEY = 'readmap:tab-from'

function TabBar({ tabs }) {
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const navRef = useRef(null)
  const drag = useRef(null) // { startX, moved }
  const [dragPos, setDragPos] = useState(null) // 끄는 중 바탕 위치 (0 ~ 탭 수-1, 소수)
  const [moving, setMoving] = useState(false)
  const here = tabs.findIndex((t) => (t.end ? pathname === t.to : pathname.startsWith(t.to)))
  // 책 상세처럼 탭이 아닌 화면에선 들어온 탭을 그대로 켜 둠 (새로고침해도 유지)
  const [from, setFrom] = useState(() => {
    try { return Number(sessionStorage.getItem(TAB_FROM_KEY) ?? -1) } catch { return -1 }
  })
  const lastAt = useRef({}) // 탭마다 마지막으로 있던 주소 + 방문 기록 위치
  useEffect(() => {
    if (here < 0) return
    lastAt.current[here] = { url: pathname + search, idx: window.history.state?.idx }
    setFrom(here)
    try { sessionStorage.setItem(TAB_FROM_KEY, here) } catch { /* 무시 */ }
  }, [here, pathname, search])
  const active = here >= 0 ? here : from
  const prev = useRef(active)

  // 탭 이동. 상세에서 켜져 있는 (들어온) 탭을 누르면 뒤로 가기처럼 그 탭의 마지막 화면으로 돌아감 (검색어·결과 유지)
  const goTab = (i) => {
    const tab = tabs[i]
    if (!tab) return
    if (here < 0 && i === active) {
      const last = lastAt.current[i]
      const delta = last?.idx != null && window.history.state?.idx != null ? last.idx - window.history.state.idx : 0
      return delta < 0 ? navigate(delta) : navigate(last?.url || tab.to)
    }
    if (i !== here || pathname + search !== tab.to) navigate(tab.to)
  }

  // 탭이 바뀌면 한 번 '출렁' (늘어났다 돌아오며 가장자리 무지개)
  useEffect(() => {
    if (prev.current === active || active < 0 || prev.current < 0) return void (prev.current = active)
    prev.current = active
    setMoving(true)
    const t = setTimeout(() => setMoving(false), 480)
    return () => clearTimeout(t)
  }, [active])

  // 손가락 x → 바탕 위치 (칸 가운데 기준)
  const posAt = (x) => {
    const r = navRef.current.getBoundingClientRect()
    const cell = (r.width - 12) / tabs.length
    return Math.min(tabs.length - 1, Math.max(0, (x - r.left - 6) / cell - 0.5))
  }

  const onPointerDown = (e) => {
    drag.current = { startX: e.clientX, moved: false, id: e.pointerId }
  }
  const onPointerMove = (e) => {
    const d = drag.current
    if (!d) return
    if (!d.moved && Math.abs(e.clientX - d.startX) < 8) return // 살짝 흔들린 건 누르기로
    if (!d.moved) {
      d.moved = true
      d.snap = active
      navRef.current.setPointerCapture?.(d.id)
    }
    const p = posAt(e.clientX)
    if (Math.round(p) !== d.snap) { d.snap = Math.round(p); haptic.tick() } // 칸을 넘어갈 때마다 톡
    setDragPos(p)
  }
  const onPointerUp = (e) => {
    const d = drag.current
    drag.current = null
    if (!d?.moved) return
    setDragPos(null)
    goTab(Math.round(posAt(e.clientX)))
  }
  // 끌고 나서 손을 뗄 때 생기는 click은 무시 (놓은 자리 탭으로 이미 이동함)
  const onClickCapture = (e) => {
    if (dragPos !== null || drag.current?.moved) e.preventDefault()
  }

  const pos = dragPos ?? active
  const thumbClass = ['tab-thumb', dragPos !== null && 'dragging', moving && 'moving', active < 0 && dragPos === null && 'hidden'].filter(Boolean).join(' ')

  return (
    <nav
      ref={navRef}
      className="tabbar"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => ((drag.current = null), setDragPos(null))}
      onClickCapture={onClickCapture}
      style={{ '--tabs': tabs.length }}
    >
      <span className={thumbClass} style={{ transform: `translateX(${Math.max(0, pos) * 100}%)` }} aria-hidden="true">
        <span className="tab-thumb-glass" />
      </span>
      {tabs.map(({ to, label, Icon }, i) => (
        <Link key={to} to={to} aria-label={label} title={label} draggable={false} aria-current={i === active ? 'page' : undefined}
          className={i === active ? 'tab on' : 'tab'} onClick={(e) => {
            if (e.defaultPrevented) return // 끌고 놓은 click은 위에서 막음
            e.preventDefault()
            goTab(i)
          }}>
          <Icon key={i === active ? 'on' : 'off'} />
        </Link>
      ))}
    </nav>
  )
}
