// 책장: 읽은 책을 세워 꽂고 옆으로 넘겨 봄
// 가운데 온 책은 표지가 보이게 펼쳐지고, 펼쳐진 책을 한 번 더 누르면 책 상세로
// 책등 두께 = 쪽수, 키 = 책마다 조금씩 다르게, 색 = 나의 팔레트 세트 색
import { forwardRef, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { hash, secureUrl } from '../lib/utils.js'
import { PALETTES, bookColor } from '../lib/palettes.js'
import { useCoverColors } from '../lib/coverColor.js'
import { withCover } from '../lib/transition.js'

const JUST_KEY = 'readmap:just-shelved'
const COVER_W = 112 // 펼친 표지 너비
const spineW = (b) => Math.max(16, Math.min(34, Math.round((b.pages || 300) / 14)))
const bookH = (b) => 150 + (hash(b.id) % 5) * 7 // 150~178px
const barH = (b) => 10 + (hash(b.id + 'bar') % 6) * 5 // 책등 바코드 길이 10~35px, 책마다 들쭉날쭉

export function BookShelf({ books, palette = PALETTES[0], exclude, exportRef, bg, ink, muted }) {
  const navigate = useNavigate()
  const coverColors = useCoverColors(books)
  const [broken, setBroken] = useState(() => new Set()) // 표지 못 불러온 책
  const listRef = useRef(null)
  const itemRefs = useRef([])
  const [active, setActive] = useState(books.length - 1) // 처음엔 가장 최근에 읽은 책
  const settleTimer = useRef(0)
  // 방금 완독한 책은 책장에 위에서 툭 떨어지듯 꽂힘 (한 번만)
  const [justId] = useState(() => { try { return sessionStorage.getItem(JUST_KEY) } catch { return null } })
  useEffect(() => { try { sessionStorage.removeItem(JUST_KEY) } catch { /* 무시 */ } }, [])

  const colorOf = (b) => bookColor(b.id, coverColors[b.id], palette, exclude, hash)

  // 책이 적어서 한 화면에 다 들어가면 넘기지 않고 제자리에 둠 (펼쳐도 위치 그대로)
  const [boxW, setBoxW] = useState(0)
  useLayoutEffect(() => {
    const list = listRef.current
    if (!list) return
    const ro = new ResizeObserver(() => setBoxW(list.parentElement.clientWidth))
    ro.observe(list.parentElement)
    return () => ro.disconnect()
  }, [])
  const maxSpine = Math.max(0, ...books.map(spineW))
  const fits = boxW > 0 && books.reduce((w, b) => w + spineW(b) + 3, 0) - maxSpine + COVER_W + 28 <= boxW

  // 가운데로 데려오기
  const center = (i, smooth = true) => {
    const list = listRef.current
    const el = itemRefs.current[i]
    if (fits || !list || !el) return
    const target = el.offsetLeft + el.offsetWidth / 2 - list.clientWidth / 2
    list.scrollTo({ left: target, behavior: smooth ? 'smooth' : 'auto' })
  }

  // 책 목록이 바뀌면 (필터 등) 가장 최근 책부터
  useEffect(() => {
    setActive(books.length - 1)
    requestAnimationFrame(() => center(books.length - 1, false))
  }, [books.length]) // eslint-disable-line react-hooks/exhaustive-deps

  // 스크롤이 멈추면 가운데에 가장 가까운 책을 펼침 (스크롤 도중에 펼치면 덜컹거려서)
  const onScroll = () => {
    if (fits) return
    clearTimeout(settleTimer.current)
    settleTimer.current = setTimeout(() => {
      const list = listRef.current
      if (!list) return
      const mid = list.scrollLeft + list.clientWidth / 2
      let best = 0
      let bestD = Infinity
      itemRefs.current.forEach((el, i) => {
        if (!el) return
        const d = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid)
        if (d < bestD) {
          bestD = d
          best = i
        }
      })
      if (best !== active) {
        setActive(best)
        setTimeout(() => center(best), 320) // 펼쳐지며 너비가 바뀐 뒤 다시 가운데로
      }
    }, 120)
  }

  const onPick = (i, b) => {
    if (i === active) {
      // 펼친 표지가 책 상세 표지 자리로 날아감
      const book = { id: b.id, title: b.title, author: b.author, publisher: b.publisher, cover: b.cover, pages: b.pages }
      return withCover(itemRefs.current[i]?.querySelector('.shelf-cover'), () => navigate(`/book/${b.id}`, { state: { book } }))
    }
    setActive(i)
    setTimeout(() => center(i), 20)
  }

  // 넘기는 모드로 바뀌면 (책이 늘거나 화면이 좁아지면) 펼친 책을 가운데로
  useEffect(() => {
    if (!fits) requestAnimationFrame(() => center(active, false))
  }, [fits]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className="shelf-view" style={{ '--shelf-bg': bg }}>
        <div className={`shelf-scroll ${fits ? 'fits' : ''}`} ref={listRef} onScroll={onScroll}>
          {books.map((b, i) => {
            const c = colorOf(b)
            const open = i === active
            return (
              <button
                key={b.id}
                ref={(el) => (itemRefs.current[i] = el)}
                type="button"
                className={`shelf-book ${open ? 'open' : ''} ${b.id === justId ? 'just-shelved' : ''}`}
                style={{
                  width: open ? COVER_W : spineW(b),
                  height: open ? 168 : bookH(b),
                  '--book-bg': c.bg,
                  '--book-text': c.text,
                  animationDelay: b.id === justId ? '350ms' : `${Math.min(i, 20) * 40}ms`,
                }}
                onClick={() => onPick(i, b)}
                aria-label={open ? `${b.title} 상세 보기` : `${b.title} 펼치기`}
              >
                {open ? (
                  <span className="shelf-cover">
                    {/* 표지를 못 불러오면 엑박 대신 제목 표지로 */}
                    {b.cover && !broken.has(b.id) ? (
                      <img src={secureUrl(b.cover)} alt="" referrerPolicy="no-referrer" onError={() => setBroken((s) => new Set(s).add(b.id))} />
                    ) : (
                      <span className="shelf-cover-text">{b.title}</span>
                    )}
                  </span>
                ) : (
                  <>
                    {/* 바코드 길이는 책마다 다르게, 제목은 바코드 위까지만 */}
                    <span className="shelf-spine" style={{ bottom: barH(b) + 14 }}>{b.title}</span>
                    <SpineBarcode id={b.id} width={spineW(b) - 8} height={barH(b)} />
                  </>
                )}
              </button>
            )
          })}
        </div>
        <div className="shelf-plank" />
      </div>
      <ShelfSvg ref={exportRef} books={books} bg={bg} ink={ink} muted={muted} />
    </>
  )
}

// 책등 아래 작은 바코드: 책 id로 막대 굵기·간격을 정해서 책마다 다르고 늘 같은 무늬
export function SpineBarcode({ id, width, height = 18 }) {
  let seed = hash(id) || 1
  const rand = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
  const bars = []
  for (let x = 0; x < width; ) {
    const w = rand() < 0.65 ? 1 : 2
    if (x + w > width) break
    bars.push([x, w])
    x += w + (rand() < 0.6 ? 1 : 2)
  }
  return (
    <svg className="spine-barcode" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {bars.map(([x, w]) => <rect key={x} x={x} y="0" width={w} height={height} fill="currentColor" />)}
    </svg>
  )
}

// 이미지로 저장용: 읽은 책을 바코드처럼 (화면에는 안 보임)
// 책 한 권 = 막대 하나. 막대 굵기 = 쪽수, 길이 = 책 키. 한 줄에 다 안 들어가면 여러 줄
// 아래에 READMAP을 줄 너비만큼 글자 사이를 벌려 씀
const BAR_ROW = 48 // 한 줄에 넣는 최대 권수
const ShelfSvg = forwardRef(function ShelfSvg({ books, bg, ink, muted }, ref) {
  const W = 360
  const pad = 28
  const inner = W - pad * 2
  const rows = []
  for (let i = 0; i < books.length; i += BAR_ROW) rows.push(books.slice(i, i + BAR_ROW))
  const rowH = 72
  const rowGap = 18
  const top = 36
  const H = top + rows.length * (rowH + rowGap) - rowGap + 92
  const pages = books.reduce((sum, b) => sum + (b.pages || 0), 0)
  // 막대 굵기는 모든 줄에 같은 배율: 가장 꽉 찬 줄이 너비에 딱 맞게, 책이 적으면 최대 14px
  const gap = 3
  const scale = Math.min(
    ...rows.map((row) => (inner - gap * (row.length - 1)) / row.reduce((a, b) => a + spineW(b), 0)),
    14 / Math.max(1, ...books.map(spineW))
  )
  const font = 'Pretendard Variable, Pretendard, sans-serif'

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${W} ${H}`} style={{ display: 'none' }}>
      <rect width={W} height={H} fill={bg || '#f6f1e7'} />
      {rows.map((row, r) => {
        const weights = row.map((b) => spineW(b))
        const total = weights.reduce((a, w) => a + w, 0)
        const used = total * scale + gap * (row.length - 1)
        // 한 줄이면 가운데, 여러 줄이면 왼쪽부터 (마지막 줄이 짧아도 막대 굵기는 같게)
        let x = rows.length === 1 ? pad + (inner - used) / 2 : pad
        const baseY = top + r * (rowH + rowGap) + rowH
        return row.map((b, i) => {
          const w = weights[i] * scale
          const h = rowH - (hash(b.id) % 5) * 6 // 길이를 조금씩 다르게
          const bx = x
          x += w + gap
          return <rect key={b.id} x={bx} y={baseY - h} width={w} height={h} fill={ink || '#1d1b19'} />
        })
      })}
      <text x={pad} y={H - 44} fontSize="20" fontWeight="800" fill={ink || '#1d1b19'} fontFamily={font} textLength={inner} lengthAdjust="spacing">
        READMAP
      </text>
      <text x={pad} y={H - 22} fontSize="11" fill={muted || '#7a7266'} fontFamily={font}>
        {books.length}권 · {pages.toLocaleString()}p
      </text>
    </svg>
  )
})
