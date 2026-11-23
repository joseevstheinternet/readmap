import { Link } from 'react-router-dom'
import { colorFromId } from '../lib/utils.js'

// 표지 이미지 없으면 색 + 제목으로 대체
export function BookCover({ book, size = 'md' }) {
  if (book.cover) return <img className={`cover cover-${size}`} src={book.cover} alt="" loading="lazy" />
  return (
    <div className={`cover cover-${size}`} style={{ background: book.coverColor || colorFromId(book.id) }}>
      <span>{book.title}</span>
    </div>
  )
}

// 가로 스크롤 선반 아이템
export function ShelfItem({ book, rank }) {
  return (
    <Link to={`/book/${book.id}`} className="shelf-item">
      <BookCover book={book} />
      {rank && <span className="rank">{rank}</span>}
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
