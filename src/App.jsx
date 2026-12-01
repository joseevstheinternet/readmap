import { useEffect, useRef, useState } from 'react'
import { BrowserRouter, Routes, Route, NavLink, Navigate, Link, useLocation, useNavigate } from 'react-router-dom'
import { Capacitor } from '@capacitor/core'
import { App as NativeApp } from '@capacitor/app'
import { syncLoanAlerts } from './lib/notify.js'
import { ReadingProvider, useReading } from './store/reading.jsx'
import { PALETTES } from './lib/palettes.js'
import { PalettePicker } from './components/PalettePicker.jsx'
import { RegionPicker } from './components/RegionPicker.jsx'
import { useApplyTheme } from './lib/theme.js'
import { HomeIcon, SearchIcon, ShelfIcon } from './components/Icons.jsx'
import { USE_MOCK } from './api/library.js'
import Home from './pages/Home.jsx'
import Search from './pages/Search.jsx'
import BookDetail from './pages/BookDetail.jsx'
import MyReading from './pages/MyReading.jsx'
import Privacy from './pages/Privacy.jsx'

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
  const { state } = useReading()
  const { pathname } = useLocation()
  useApplyTheme()
  const exitHint = useBackButton()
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
        <Link to="/me" className="me-dot" style={{ background: state.color || '#ccc' }} aria-label="나의 독서" />
      </header>
      <main className="page">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/search" element={<Search />} />
          <Route path="/book/:id" element={<BookDetail />} />
          <Route path="/ai" element={<Navigate to="/search" replace />} />
          <Route path="/me" element={<MyReading />} />
          <Route path="/privacy" element={<Privacy />} />
        </Routes>
      </main>
      <nav className="tabbar">
        {/* 아이콘만, 이름은 스크린리더용. 고른 탭은 아이콘을 다시 그리며 톡 튐 (key로 애니메이션 재시작) */}
        {tabs.map(({ to, label, Icon, end }) => (
          <NavLink key={to} to={to} end={end} aria-label={label} title={label} className={({ isActive }) => (isActive ? 'tab on' : 'tab')}>
            {({ isActive }) => <Icon key={isActive ? 'on' : 'off'} />}
          </NavLink>
        ))}
      </nav>
      {exitHint && <div className="app-toast" role="status">한 번 더 누르면 종료됩니다</div>}
      {!state.color && pathname !== '/privacy' && <ColorOnboarding />} {/* 방침은 스토어 심사용 주소라 색 고르기 없이 바로 */}
    </div>
  )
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
