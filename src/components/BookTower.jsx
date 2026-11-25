// 책탑: 읽은 책을 가지런히 눕혀 쌓음 (북타워 선반처럼 가운데 기둥에 꽂힌 모습)
// 두께 = 쪽수, 너비 = 책마다 조금씩 다르게, 색 = 책 색. 아무리 얇아도 제목은 보이게
import { forwardRef } from 'react'
import { hash } from '../lib/utils.js'

const W = 320
const MIN_H = 16 // 제목이 들어가는 최소 두께
const MAX_H = 30
const FONT = 'Pretendard Variable, Pretendard, sans-serif'

// 글자 너비 어림: 한글·전각은 글자 크기만큼, 나머지는 절반 남짓
const textWidth = (str, size) => [...str].reduce((w, c) => w + (/[ㄱ-힝　-ヿ＀-￯]/.test(c) ? size : size * 0.55), 0)

// 책 너비에 안 들어가면 말줄임
function fitTitle(title, maxWidth, size) {
  if (textWidth(title, size) <= maxWidth) return title
  let out = ''
  for (const c of title) {
    if (textWidth(out + c + '…', size) > maxWidth) break
    out += c
  }
  return out + '…'
}

export const BookTower = forwardRef(function BookTower({ books, baseColor, bg, muted }, ref) {
  const items = books.map((b) => {
    const r = hash(b.id)
    const h = Math.max(MIN_H, Math.min(MAX_H, Math.round((b.pages || 300) / 22)))
    const w = 188 + (r % 28) // 188~215px: 살짝만 달라서 가지런해 보이게
    const x = (W - w) / 2 + ((r >>> 4) % 5) - 2 // 좌우로 ±2px만 어긋남
    return { ...b, h, w, x }
  })

  const towerHeight = items.reduce((sum, it) => sum + it.h, 0)
  const H = Math.max(240, towerHeight + 110)
  const baseY = H - 44
  const poleTop = baseY - towerHeight - 22
  const ink = baseColor || '#333'
  let y = baseY // 받침대 위에서부터 쌓아 올림

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} width="100%" className="tower">
      <rect width={W} height={H} fill={bg || '#f6f1e7'} />
      {/* 기둥 + 받침 */}
      <rect x={W / 2 - 3} y={poleTop} width={6} height={baseY - poleTop} rx={3} fill={ink} opacity="0.35" />
      <rect x={W / 2 - 70} y={baseY} width={140} height={7} rx={3.5} fill={ink} />
      {items.map((it) => {
        y -= it.h
        const size = Math.min(12, it.h - 5)
        const title = fitTitle(it.title || '', it.w - 30, size)
        return (
          <g key={it.id}>
            <rect x={it.x} y={y + 0.5} width={it.w} height={it.h - 1} rx={1.5} fill={it.coverColor} />
            {/* 책등 띠 + 아래 그림자로 한 권씩 구분 */}
            <rect x={it.x + 7} y={y + 0.5} width={3} height={it.h - 1} fill="rgba(255,255,255,.3)" />
            <rect x={it.x} y={y + it.h - 1.5} width={it.w} height={1} fill="rgba(0,0,0,.18)" />
            <text x={it.x + 17} y={y + it.h / 2 + size * 0.36} fontSize={size} fill="#fff" fontFamily={FONT} fontWeight="600">
              {title}
            </text>
          </g>
        )
      })}
      <text x={W / 2} y={H - 14} textAnchor="middle" fontSize="11" fill={muted || '#7a7266'} fontFamily={FONT}>
        READMAP · {books.length}권
      </text>
    </svg>
  )
})
