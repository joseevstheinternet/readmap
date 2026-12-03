import { useState } from 'react'
import { haptic } from '../lib/haptics.js'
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
// 누를 때만 애니메이션: 켜면 톡 커지며 채워지고, 끄면 살짝 줄었다 돌아옴 (처음 그릴 땐 가만히)
// 별을 누르면 도서관이 다른 묶음으로 옮겨지며 버튼이 새로 그려짐 → 방금 누른 별(id)을 기억해 뒀다가 새 버튼에서 이어서 애니메이션
let lastToggle = { id: null, t: 0 }
export function StarButton({ id, on, onClick }) {
  const [anim, setAnim] = useState(() =>
    id && lastToggle.id === id && Date.now() - lastToggle.t < 400 ? (on ? 'anim-on' : 'anim-off') : ''
  )
  return (
    <button
      className={`star ${on ? 'on' : ''} ${anim}`}
      onClick={(e) => {
        lastToggle = { id, t: Date.now() }
        haptic.tap()
        setAnim(on ? 'anim-off' : 'anim-on')
        onClick(e)
      }}
      onAnimationEnd={() => setAnim('')}
      aria-label="자주 가는 도서관"
      aria-pressed={on}
    >
      <StarIcon filled={on} />
    </button>
  )
}

// 지금 운영 중인지 색 배지
export function OpenBadge({ hours, closed, now }) {
  const { status, label } = getOpenStatus(hours, closed, now)
  return <span className={`open-badge ${status}`}>{label}</span>
}

// ── 선 아이콘 (24px 격자, 선 굵기 1.8, 끝·꺾임 둥글게로 통일) ──
// pathLength=1 → CSS에서 선을 0→1로 그리는 애니메이션에 씀
function LineIcon({ size = 24, className = '', children }) {
  return (
    <svg className={`line-icon ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

export const HomeIcon = (props) => (
  <LineIcon {...props}>
    <path pathLength="1" d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4v-5.5h-6V20H5a1 1 0 0 1-1-1z" />
  </LineIcon>
)

export const SearchIcon = (props) => (
  <LineIcon {...props}>
    <path pathLength="1" d="M17 11a6 6 0 1 1-12 0 6 6 0 0 1 12 0z" />
    <path pathLength="1" d="m15.5 15.5 4 4" />
  </LineIcon>
)

// 나의 독서 = 책장: 세운 책 두 권 + 기대 놓은 책 한 권 + 선반
export const ShelfIcon = (props) => (
  <LineIcon {...props}>
    <path pathLength="1" d="M5 19V6h3.5v13" />
    <path pathLength="1" d="M8.5 19V8.5H12V19" />
    <path pathLength="1" d="m13.2 9.3 3.3-1 3 10.5-3.3.9z" />
    <path pathLength="1" d="M3.5 19.5h17" />
  </LineIcon>
)

// 꺾쇠 (꼬리 없는 화살표). 기본 오른쪽, left·down으로 방향
export const ArrowIcon = ({ left, down, size = 14, className = '', ...props }) => (
  <LineIcon size={size} className={`arrow-icon ${left ? 'left' : ''} ${className}`} {...props}>
    <path d={left ? 'm14.5 6-6 6 6 6' : down ? 'm6 9.5 6 6 6-6' : 'm9.5 6 6 6-6 6'} />
  </LineIcon>
)

export const CheckIcon = (props) => (
  <LineIcon {...props}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </LineIcon>
)

export const CloseIcon = ({ size = 14, ...props }) => (
  <LineIcon size={size} {...props}>
    <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
  </LineIcon>
)

export const PlusIcon = ({ size = 14, ...props }) => (
  <LineIcon size={size} {...props}>
    <path d="M12 5.5v13M5.5 12h13" />
  </LineIcon>
)

// 설정: 둥근 조절 막대 세 줄
export const SettingsIcon = (props) => (
  <LineIcon {...props}>
    <path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1" />
    <circle cx="15" cy="7" r="2" />
    <circle cx="9" cy="12" r="2" />
    <circle cx="17" cy="17" r="2" />
  </LineIcon>
)

// 바코드: 모서리 괄호 + 굵기 다른 세로줄
export const BarcodeIcon = (props) => (
  <LineIcon {...props}>
    <path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16" />
    <path d="M8 8.5v7M10.5 8.5v7M14 8.5v7M16 8.5v7" />
    <path d="M12.2 8.5v7" strokeWidth="1.1" />
  </LineIcon>
)

export const SaveIcon = (props) => (
  <LineIcon {...props}>
    <path d="M12 4v11" />
    <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
    <path d="M5 19h14" />
  </LineIcon>
)

export const ShareIcon = (props) => (
  <LineIcon {...props}>
    <path d="M12 4v11" />
    <path d="m7.5 8.5 4.5-4.5 4.5 4.5" />
    <path d="M5 13v6a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-6" />
  </LineIcon>
)

// 읽고 싶은 책 북마크 (on이면 채움)
export const BookmarkIcon = ({ on, ...props }) => (
  <LineIcon {...props}>
    <path d="M7 4.5h10a1 1 0 0 1 1 1V20l-6-4.2L6 20V5.5a1 1 0 0 1 1-1z" fill={on ? 'currentColor' : 'none'} />
  </LineIcon>
)
