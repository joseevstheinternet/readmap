// 완독 영수증: 책을 다 읽고 기록하면 영수증 프린터처럼 위에서부터 출력됨
// 테마와 상관없이 흰 종이 + 먹색 고정폭 글씨
import { SpineBarcode } from './BookShelf.jsx'
import { useState } from 'react'
import { formatDate } from '../lib/utils.js'
import { ShareIcon } from './Icons.jsx'

// 맨 위 그림: 책 세 권 쌓은 모양을 점선으로 (영수증 프린터 느낌)
// 글자로 그리면 글꼴마다 칸이 어긋나서 SVG로 그림
function StackArt() {
  const line = { fill: 'none', stroke: '#1d1b19', strokeWidth: 1.3, strokeDasharray: '2.5 1.5', strokeLinejoin: 'round' }
  return (
    <svg className="rc-art" width="150" height="80" viewBox="0 0 150 80" aria-hidden="true">
      {/* 맨 위 책: 윗면 + 앞면 + 옆면 */}
      <path d="M22 20 40 6h98l-18 14z" {...line} />
      <path d="M22 20h98v14H22zM120 20l18-14v14l-18 14" {...line} />
      <text x="71" y="30.5" textAnchor="middle" fontSize="8" letterSpacing="3.2" fill="#1d1b19" fontFamily="'Courier New', monospace" fontWeight="700">READMAP</text>
      {/* 가운데 책 (살짝 왼쪽으로) */}
      <path d="M16 34h104v15H16zM120 34l14-10v15l-14 10" {...line} />
      {/* 맨 아래 책 */}
      <path d="M24 49h100v16H24zM124 49l12-9v16l-12 9" {...line} />
      {/* 바닥 */}
      <path d="M8 72h134" {...line} />
    </svg>
  )
}

const Row = ({ label, value }) => (
  <p className="rc-row">
    <span>{label}</span>
    <span>{value}</span>
  </p>
)

const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000) + 1
const two = (n) => String(n).padStart(2, '0')

export function Receipt({ book, record, nthYear, total, onClose }) {
  const end = new Date(record.date)
  const printed = new Date()
  const [copied, setCopied] = useState(false)

  // 공유: 휴대폰은 공유 시트, 안 되는 곳(PC 등)은 글로 복사
  const share = async () => {
    const text = [
      `📚 ${book.title}${book.author ? ` · ${book.author}` : ''}`,
      `${formatDate(record.startDate)} ~ ${formatDate(end)} (${days(record.startDate, end)}일)`,
      record.review && `“${record.review}”`,
      `READMAP ${end.getFullYear()}년 ${nthYear}번째 책`,
    ]
      .filter(Boolean)
      .join('\n')
    try {
      if (navigator.share) return await navigator.share({ title: `${book.title} 완독`, text, url: location.origin })
      await navigator.clipboard.writeText(`${text}\n${location.origin}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {
      /* 공유 창을 닫은 경우 등은 무시 */
    }
  }

  const stamp = `${printed.getFullYear()}.${two(printed.getMonth() + 1)}.${two(printed.getDate())} ${two(printed.getHours())}:${two(printed.getMinutes())}`
  return (
    <div className="receipt-bg" onClick={onClose}>
      <div className="receipt-slot" onClick={(e) => e.stopPropagation()}>
        <div className="receipt">
          <div className="rc-art-wrap">
            <StackArt />
          </div>
          <p className="rc-line" />
          <p className="rc-title">{book.title}</p>
          {book.author && <p className="rc-sub">{book.author}</p>}
          <p className="rc-line" />
          <Row label="읽은 기간" value={`${formatDate(record.startDate)} ~ ${formatDate(end).slice(5)}`} />
          <Row label="걸린 날" value={`${days(record.startDate, end)}일`} />
          {book.pages && <Row label="쪽수" value={`${book.pages}쪽`} />}
          <Row label={`${end.getFullYear()}년`} value={`${nthYear}번째 책`} />
          <Row label="지금까지" value={`${total}권`} />
          {(record.review || record.quote) && <p className="rc-line" />}
          {record.review && <p className="rc-text">“{record.review}”</p>}
          {record.quote && <p className="rc-text rc-quote">{record.quote}</p>}
          <p className="rc-line" />
          <div className="rc-barcode">
            <SpineBarcode id={book.id + record.date} width={220} height={36} />
          </div>
          <p className="rc-sub center">
            {stamp} · No.{String(total).padStart(4, '0')}
          </p>
        </div>
      </div>
      <div className="rc-actions" onClick={(e) => e.stopPropagation()}>
        <button className="btn rc-close" onClick={onClose}>닫기</button>
        <button className="btn rc-share" onClick={share} aria-label="공유하기" title="공유하기">
          <ShareIcon size={20} />
        </button>
      </div>
      {copied && <p className="rc-toast">기록을 복사했습니다.</p>}
    </div>
  )
}
