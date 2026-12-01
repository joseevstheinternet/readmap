// 완독 영수증: 책을 다 읽고 기록하면 영수증 프린터처럼 위에서부터 출력됨
// 테마와 상관없이 흰 종이 + 먹색 고정폭 글씨
import { SpineBarcode } from './BookShelf.jsx'
import { useRef, useState } from 'react'
import { toBlob } from 'html-to-image'
import { Capacitor } from '@capacitor/core'
import { Filesystem, Directory } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'
import { Media } from '@capacitor-community/media'
import { formatDate } from '../lib/utils.js'
import { SaveIcon, ShareIcon } from './Icons.jsx'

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
  const paperRef = useRef(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const toast = (text) => {
    setMsg(text)
    setTimeout(() => setMsg(''), 1800)
  }

  // 영수증을 그림(PNG)으로. 그림자는 빼고 종이만
  const makeImage = () => toBlob(paperRef.current, { pixelRatio: 3, cacheBust: true, style: { filter: 'none' } })
  const fileName = `readmap-${book.title}`

  // 버튼 공통: 중복 클릭 막고, 그냥 닫은 경우(AbortError·cancel) 말고는 실패 안내
  const run = (job, failText) => async () => {
    if (busy || !paperRef.current) return
    setBusy(true)
    try {
      await job()
    } catch (e) {
      if (e?.name !== 'AbortError' && !/cancel/i.test(e?.message || '')) toast(failText)
    } finally {
      setBusy(false)
    }
  }

  // 저장: 앱은 사진첩(안드로이드는 READMAP 앨범), 웹은 파일 다운로드
  const save = run(async () => {
    const blob = await makeImage()
    if (Capacitor.isNativePlatform()) {
      const path = `data:image/png;base64,${await toBase64(blob)}`
      if (Capacitor.getPlatform() === 'android') {
        await Media.savePhoto({ path, albumIdentifier: await androidAlbum(), fileName: `${fileName}-${Date.now()}` })
      } else {
        await Media.savePhoto({ path })
      }
      toast('사진첩에 저장했습니다.')
    } else {
      download(blob, `${fileName}.png`)
      toast('영수증을 이미지로 저장했습니다.')
    }
  }, '이미지를 저장하지 못했습니다.')

  // 공유: 기기 공유 창. 그림 공유가 안 되는 곳(PC 등)은 파일로 저장
  const share = run(async () => {
    const blob = await makeImage()
    const file = new File([blob], `${fileName}.png`, { type: 'image/png' })
    if (Capacitor.isNativePlatform()) {
      // 앱 WebView에는 웹 공유가 없어서 임시 폴더에 그림을 저장하고 기기 공유 창으로 보냄
      const saved = await Filesystem.writeFile({ path: 'readmap-receipt.png', data: await toBase64(blob), directory: Directory.Cache })
      await Share.share({ title: `${book.title} 완독`, files: [saved.uri] })
    } else if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: `${book.title} 완독` })
    } else {
      download(blob, file.name)
      toast('영수증을 이미지로 저장했습니다.')
    }
  }, '이미지를 만들지 못했습니다.')

  const stamp = `${printed.getFullYear()}.${two(printed.getMonth() + 1)}.${two(printed.getDate())} ${two(printed.getHours())}:${two(printed.getMinutes())}`
  return (
    <div className="receipt-bg" onClick={onClose}>
      <div className="receipt-slot" ref={paperRef} onClick={(e) => e.stopPropagation()}>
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
          {book.pages && <Row label="페이지" value={`${book.pages}p`} />}
          <Row label={`${end.getFullYear()}년`} value={`${nthYear}번째 책`} />
          <Row label="지금까지" value={`${total}권`} />
          {(record.review || record.quote) && <p className="rc-line" />}
          {record.review && <p className="rc-text rc-review">“{record.review}”</p>}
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
        <button className="btn rc-share" onClick={save} disabled={busy} aria-label="이미지로 저장하기" title="이미지로 저장하기">
          <SaveIcon size={20} />
        </button>
        <button className="btn rc-share" onClick={share} disabled={busy} aria-label="이미지로 공유하기" title="이미지로 공유하기">
          <ShareIcon size={20} />
        </button>
        {/* 버튼 아래에 겹쳐 띄움 (흐름에 넣으면 영수증 전체가 밀려 올라감) */}
        {msg && <p className="rc-toast">{msg}</p>}
      </div>
    </div>
  )
}

function download(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

// 안드로이드는 저장할 앨범을 꼭 지정해야 해서 READMAP 앨범을 찾고, 없으면 만듦
// 앨범은 앱 전용 미디어 폴더 안에 생겨서 저장 권한 없이 사진첩에 보임 (같은 이름 다른 앨범과 헷갈리지 않게 경로로 확인)
const ALBUM = 'READMAP'
async function androidAlbum() {
  const { path: base } = await Media.getAlbumsPath()
  const find = async () => (await Media.getAlbums()).albums.find((a) => a.name === ALBUM && a.identifier.startsWith(base))
  let album = await find()
  if (!album) {
    await Media.createAlbum({ name: ALBUM })
    album = await find()
  }
  return album.identifier
}

// Blob → base64 (data: 앞부분 뺀 것, Filesystem.writeFile용)
function toBase64(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result).split(',')[1])
    r.onerror = reject
    r.readAsDataURL(blob)
  })
}
