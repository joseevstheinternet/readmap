import { useState } from 'react'
import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom'
import { ReadingProvider, useReading } from './store/reading.jsx'
import { USER_PALETTE } from './lib/utils.js'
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
  const { setColor } = useReading()
  const [picked, setPicked] = useState(USER_PALETTE[12])
  const isCustom = !USER_PALETTE.includes(picked)
  return (
    <div className="modal-bg">
      <div className="modal">
        <h2>나를 나타낼 색 선택</h2>
        <p className="muted small">이름 대신 색상으로 기록되고, 언제든지 바꿀 수 있습니다.</p>
        <div className="swatches">
          {USER_PALETTE.map((c) => (
            <button key={c} className={`swatch ${picked === c ? 'on' : ''}`} style={{ background: c }} onClick={() => setPicked(c)} aria-label={c} />
          ))}
          <label className={`swatch custom ${isCustom ? 'on' : ''}`} style={isCustom ? { background: picked } : undefined} title="직접 고르기">
            <input type="color" value={picked} onChange={(e) => setPicked(e.target.value)} />
            {!isCustom && '+'}
          </label>
        </div>
        <button className="btn primary full" onClick={() => setColor(picked)}>
          시작하기
        </button>
      </div>
    </div>
  )
}
