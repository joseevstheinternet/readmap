import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

// 실행 화면 마무리: 원이 커지면서 앱 배경색으로 화면을 덮고, 덮이면 사라지며 앱이 보임
// 첫 화면과 테마(--bg)가 적용된 뒤에 시작
function playBoot() {
  const boot = document.getElementById('boot')
  if (!boot) return
  if (boot.hidden) return boot.remove()
  let done = false
  const end = () => {
    if (done) return
    done = true
    boot.classList.add('out')
    setTimeout(() => boot.remove(), 300)
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return end()
  const dot = boot.firstElementChild
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#f6f1e7'
  dot.style.transform = `scale(${Math.hypot(innerWidth, innerHeight) / 192 + 0.2})` // 화면 대각선보다 크게
  dot.style.backgroundColor = bg
  dot.addEventListener('transitionend', end)
  setTimeout(end, 900) // transitionend가 안 오는 경우 대비
}
setTimeout(playBoot, 80)
