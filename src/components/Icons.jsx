import { getOpenStatus } from '../lib/openStatus.js'

// 모서리 둥근 별 (stroke-linejoin round로 꼭짓점을 굴림)
export function StarIcon({ filled, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 3.8l2.5 5.1 5.6.8-4.05 3.95.96 5.6L12 16.6l-5.01 2.65.96-5.6L3.9 9.7l5.6-.8z"
        fill={filled ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  )
}

// 자주 가는 도서관 저장 버튼
export function StarButton({ on, onClick }) {
  return (
    <button className={`star ${on ? 'on' : ''}`} onClick={onClick} aria-label="자주 가는 도서관" aria-pressed={on}>
      <StarIcon filled={on} />
    </button>
  )
}

// 지금 운영 중인지 색 배지
export function OpenBadge({ hours, closed, now }) {
  const { status, label } = getOpenStatus(hours, closed, now)
  return <span className={`open-badge ${status}`}>{label}</span>
}
