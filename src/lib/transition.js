// 화면 전환 효과 (View Transitions API). 지원 안 하는 브라우저나 동작 줄이기 설정이면 그냥 바로 바뀜
import { flushSync } from 'react-dom'

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
export const canTransition = () => typeof document !== 'undefined' && !!document.startViewTransition && !reduced()

// 누른 자리에서 원이 퍼지며 새 테마가 덮임
export function withCircle(x, y, update) {
  if (!canTransition()) return update()
  const root = document.documentElement
  root.classList.add('vt-circle')
  const vt = document.startViewTransition(() => flushSync(update))
  vt.ready.then(() => {
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
    root.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 520, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', pseudoElement: '::view-transition-new(root)' }
    )
  }).catch(() => {})
  vt.finished.finally(() => root.classList.remove('vt-circle'))
}

// 누른 표지가 책 상세 표지 자리로 날아감
// 이전 화면: 누른 표지에만 이름을 붙임 / 새 화면: .detail-hero 표지가 같은 이름 (html.vt-book일 때만)
export function withCover(el, update) {
  if (!canTransition() || !el) return update()
  const root = document.documentElement
  el.style.viewTransitionName = 'book-cover'
  const vt = document.startViewTransition(() => {
    el.style.viewTransitionName = ''
    root.classList.add('vt-book')
    flushSync(update)
  })
  vt.finished.finally(() => root.classList.remove('vt-book'))
}
