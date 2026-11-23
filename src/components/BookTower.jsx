// 책탑: 읽은 책을 눕혀서 쌓음. 두께 = 쪽수, 색 = 책 색
import { forwardRef } from 'react'
import { hash } from '../lib/utils.js'

const W = 320

export const BookTower = forwardRef(function BookTower({ books, baseColor, bg, muted }, ref) {
  const items = books.map((b) => {
    const r = hash(b.id)
    const h = Math.max(10, Math.min(30, Math.round((b.pages || 300) / 25)))
    const w = 150 + (r % 80)
    const x = (W - w) / 2 + (((r >> 3) % 21) - 10)
    const rot = (((r >> 5) % 5) - 2) * 0.8
    return { ...b, h, w, x, rot }
  })

  const towerHeight = items.reduce((sum, it) => sum + it.h, 0)
  const H = Math.max(220, towerHeight + 90)
  let y = H - 40 // 받침대 위에서부터 쌓아 올림

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} width="100%" className="tower">
      <rect width={W} height={H} fill={bg || '#f6f1e7'} />
      <rect x={40} y={H - 40} width={W - 80} height={10} rx={3} fill={baseColor || '#333'} />
      {items.map((it) => {
        y -= it.h
        return (
          <g key={it.id} transform={`rotate(${it.rot} ${W / 2} ${y + it.h / 2})`}>
            <rect x={it.x} y={y} width={it.w} height={it.h - 1} rx={2} fill={it.coverColor} />
            <rect x={it.x + 6} y={y} width={3} height={it.h - 1} fill="rgba(255,255,255,.35)" />
            {it.h >= 13 && (
              <text x={it.x + 15} y={y + it.h / 2 + 3.5} fontSize={Math.min(11, it.h - 4)} fill="#fff" fontFamily="Pretendard Variable, Pretendard, sans-serif">
                {it.title}
              </text>
            )}
          </g>
        )
      })}
      <text x={W / 2} y={H - 12} textAnchor="middle" fontSize="11" fill={muted || '#7a7266'} fontFamily="Pretendard Variable, Pretendard, sans-serif">
        READMAP · {books.length}권
      </text>
    </svg>
  )
})
