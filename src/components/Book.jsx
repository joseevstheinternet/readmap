import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { colorFromId } from '../lib/utils.js'

// 표지 이미지가 없거나 불러오기에 실패하면 색 + 제목으로 대체
// - http 주소는 https로 (배포 사이트가 https라 http 이미지는 브라우저가 막음)
// - referrer 안 보냄 (다른 사이트에서 이미지 가져가는 걸 막는 서버 대비)
export function BookCover({ book, size = 'md' }) {
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [book.cover])

  const src = book.cover?.replace(/^http:\/\//, 'https://')
  if (src && !failed) {
    return (
      <img
        className={`cover cover-${size}`}
        src={src}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    )
  }
  return (
    <div className={`cover cover-${size}`} style={{ background: book.coverColor || colorFromId(book.id) }}>
      <span>{book.title}</span>
    </div>
  )
}

// 가로 스크롤 선반. PC에서는 세로 휠을 가로 스크롤로 바꾸고, hover 시 좌우 화살표 표시
export function Shelf({ children }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    function onWheel(e) {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      const atStart = el.scrollLeft <= 0 && e.deltaY < 0
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 && e.deltaY > 0
      if (atStart || atEnd) return // 끝에 닿으면 페이지 스크롤로 넘김
      e.preventDefault()
      el.scrollLeft += e.deltaY
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [])

  const scroll = (dir) => ref.current.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' })

  return (
    <div className="shelf-wrap">
      <button className="shelf-arrow left" onClick={() => scroll(-1)} aria-label="이전">‹</button>
      <div className="shelf" ref={ref}>{children}</div>
      <button className="shelf-arrow right" onClick={() => scroll(1)} aria-label="다음">›</button>
    </div>
  )
}

// 가로 스크롤 선반 아이템
export function ShelfItem({ book, rank }) {
  return (
    <Link to={`/book/${book.id}`} className="shelf-item">
      <BookCover book={book} />
      {rank && <span className="rank"><span>{rank}</span></span>}
      <p className="shelf-title">{book.title}</p>
      <p className="muted small">{book.author}</p>
    </Link>
  )
}

// 세로 목록 한 줄 (검색 결과 등)
export function BookRow({ book, children }) {
  return (
    <Link to={`/book/${book.id}`} className="book-row">
      <BookCover book={book} size="sm" />
      <div className="book-row-body">
        <p className="book-title">{book.title}</p>
        <p className="muted small">
          {book.author}
          {book.publisher && ` · ${book.publisher}`}
        </p>
        {book.genre && <span className="tag">{book.genre}</span>}
        {children}
      </div>
    </Link>
  )
}
