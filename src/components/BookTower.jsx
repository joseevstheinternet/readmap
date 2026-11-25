// 책탑: 읽은 책을 가지런히 눕혀 쌓음
// 두께 = 쪽수, 너비 = 책마다 조금씩 다르게, 색 = 나의 팔레트 세트 색 (배경·글자색 그대로). 아무리 얇아도 제목은 보이게
import { forwardRef } from 'react'
import { hash } from '../lib/utils.js'
import { PALETTES, bookColor } from '../lib/palettes.js'
import { useCoverColors } from '../lib/coverColor.js'

const W = 320
const MIN_H = 15 // 제목이 들어가는 최소 두께
const MAX_H = 26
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

export const BookTower = forwardRef(function BookTower({ books, palette = PALETTES[0], exclude, dark, baseColor, bg, muted }, ref) {
  const coverColors = useCoverColors(books) // 실제 표지에서 뽑은 대표 색
  const items = books.map((b) => {
    const r = hash(b.id)
    const h = Math.max(MIN_H, Math.min(MAX_H, Math.round((b.pages || 300) / 22)))
    const w = 200 + (r % 16) // 200~215px: 살짝만 달라서 가지런해 보이게
    const x = (W - w) / 2
    // 세트 색 (나의 색 제외, 표지 색과 가장 가까운 색 또는 id로 고정)
    const c = bookColor(b.id, coverColors[b.id], palette, exclude, hash)
    const fill = c.bg
    const textColor = c.text
    return { ...b, h, w, x, fill, textColor }
  })

  const towerHeight = items.reduce((sum, it) => sum + it.h, 0)
  const H = Math.max(240, towerHeight + 110)
  const baseY = H - 44
  // 그림자는 늘 검정 계열 (다크 모드에서 글자색을 쓰면 빛나 보임), 다크에선 더 진하게
  const shadow = dark ? { fill: '#000', opacity: 0.6 } : { fill: baseColor || '#333', opacity: 0.22 }
  let y = baseY // 받침대 위에서부터 쌓아 올림

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} width="100%" className="tower">
      <rect width={W} height={H} fill={bg || '#f6f1e7'} />
      {/* 바닥 그림자 (가장자리 흐리게) */}
      <defs>
        <filter id="tower-shadow-blur" x="-20%" y="-200%" width="140%" height="500%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
      </defs>
      <ellipse cx={W / 2} cy={baseY + 2} rx={118} ry={5} fill={shadow.fill} opacity={shadow.opacity} filter="url(#tower-shadow-blur)" />
      {items.map((it) => {
        y -= it.h
        const size = Math.min(12, it.h - 5)
        const title = fitTitle(it.title || '', it.w - 34, size)
        return (
          <g key={it.id}>
            <rect x={it.x} y={y} width={it.w} height={it.h} rx={1.5} fill={it.fill} />
            {/* 오른쪽 끝 책등 띠(글자색), 위 하이라이트·아래 그림자로 한 권씩 구분 */}
            <rect x={it.x + it.w - 9} y={y} width={3} height={it.h} fill={it.textColor} opacity="0.5" />
            <rect x={it.x} y={y} width={it.w} height={1} fill="rgba(255,255,255,.45)" />
            <rect x={it.x} y={y + it.h - 1} width={it.w} height={1} fill="rgba(0,0,0,.12)" />
            <text x={it.x + 12} y={y + it.h / 2 + size * 0.36} fontSize={size} fill={it.textColor} fontFamily={FONT} fontWeight="400">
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
