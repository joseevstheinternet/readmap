// 밑줄 탭 (나의 독서 책장/캘린더, 검색 책/도서관)
// 밑줄이 고른 탭 아래로 미끄러져 이동함. 탭 너비가 글자마다 달라서 실제 버튼 위치를 재서 맞춤
import { useLayoutEffect, useRef, useState } from 'react'

export function ViewTabs({ tabs, value, onChange }) {
  const refs = useRef({})
  const [bar, setBar] = useState(null)

  useLayoutEffect(() => {
    const el = refs.current[value]
    if (el) setBar({ left: el.offsetLeft, width: el.offsetWidth })
  }, [value])

  return (
    <div className="view-tabs" role="tablist">
      {tabs.map(([key, label]) => (
        <button
          key={key}
          ref={(el) => (refs.current[key] = el)}
          role="tab"
          aria-selected={value === key}
          className={value === key ? 'on' : ''}
          onClick={() => onChange(key)}
        >
          {label}
        </button>
      ))}
      {bar && <span className="view-tabs-bar" style={{ transform: `translateX(${bar.left}px)`, width: bar.width }} />}
    </div>
  )
}

// 탭 내용이 들어올 때 방향: 첫 탭은 왼쪽에서, 나머지는 오른쪽에서 슉
// 화면에 처음 들어왔을 땐 움직이지 않음 (탭을 바꿨을 때만)
export function usePaneClass(tabs, value) {
  const first = useRef(value)
  const changed = useRef(false)
  if (value !== first.current) changed.current = true
  if (!changed.current) return 'view-pane'
  return `view-pane ${tabs[0][0] === value ? 'from-left' : 'from-right'}`
}
