import { useState } from 'react'
import { BrowserRouter, Routes, Route, NavLink, Navigate, Link } from 'react-router-dom'
import { ReadingProvider, useReading } from './store/reading.jsx'
import { PALETTES } from './lib/palettes.js'
import { PalettePicker } from './components/PalettePicker.jsx'
import { RegionPicker } from './components/RegionPicker.jsx'
import { useApplyTheme } from './lib/theme.js'
import { USE_MOCK } from './api/library.js'
import Home from './pages/Home.jsx'
import Search from './pages/Search.jsx'
import BookDetail from './pages/BookDetail.jsx'
import MyReading from './pages/MyReading.jsx'

const tabs = [
  { to: '/', label: '홈', end: true },
  { to: '/search', label: '검색' },
  { to: '/me', label: '나의 독서' },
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
  useApplyTheme()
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
        </Routes>
      </main>
      <nav className="tabbar">
        {tabs.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.end} className={({ isActive }) => (isActive ? 'tab on' : 'tab')}>
            {t.label}
          </NavLink>
        ))}
      </nav>
      {!state.color && <ColorOnboarding />}
    </div>
  )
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
        <p className="muted small">이름 대신 색상으로 기록되고, 언제든지 바꿀 수 있습니다. 책탑은 고른 세트의 색으로 쌓입니다.</p>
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
