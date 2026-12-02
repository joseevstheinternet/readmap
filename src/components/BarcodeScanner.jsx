import { useEffect, useRef, useState } from 'react'
import { toIsbn13 } from '../lib/isbn.js'
import { haptic } from '../lib/haptics.js'

const BLANK = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' // 1x1 투명

// 책 바코드 검색: 뒤 카메라로 EAN-13을 읽어 ISBN을 넘김. 못 읽으면 직접 입력
// 브라우저에 BarcodeDetector가 있으면 그걸(빠름), 없으면 zxing을 그때 불러와서 씀
// 화면을 닫으면 카메라도 바로 끔
export function BarcodeScanner({ onFound, onClose }) {
  const videoRef = useRef(null)
  const [status, setStatus] = useState('starting') // starting | scanning | denied | nocam
  const [manual, setManual] = useState(false)
  const [live, setLive] = useState(false) // 카메라 화면이 실제로 나오기 시작했는지

  useEffect(() => {
    let alive = true
    let stop = () => {}
    let done = false
    // 책 ISBN이면 한 번만 넘기고 true
    const found = (raw) => {
      const isbn = toIsbn13(raw)
      if (!isbn || done) return false
      done = true
      navigator.vibrate?.(40)
      haptic.success()
      onFound(isbn)
      return true
    }

    ;(async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera'), { name: 'NotFoundError' })
        const native = 'BarcodeDetector' in window && (await window.BarcodeDetector.getSupportedFormats()).includes('ean_13')
        if (native) {
          const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
          stop = () => stream.getTracks().forEach((t) => t.stop())
          if (!alive) return stop()
          const video = videoRef.current
          video.srcObject = stream
          await video.play()
          const detector = new window.BarcodeDetector({ formats: ['ean_13'] })
          let timer
          const tick = async () => {
            if (!alive) return
            try {
              const codes = await detector.detect(video)
              if (codes.some((code) => found(code.rawValue))) return
            } catch {
              // 화면이 아직 준비 안 됐을 때 등은 다음 번에
            }
            timer = setTimeout(tick, 150)
          }
          tick()
          const stopStream = stop
          stop = () => (clearTimeout(timer), stopStream())
        } else {
          const [{ BrowserMultiFormatReader }, { DecodeHintType, BarcodeFormat }] = await Promise.all([import('@zxing/browser'), import('@zxing/library')])
          // 아이폰(BarcodeDetector 없음)은 여기로. 해상도를 높이고 더 자주, 더 꼼꼼하게 읽음
          const hints = new Map([
            [DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13]],
            [DecodeHintType.TRY_HARDER, true],
          ])
          const reader = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 80 })
          const video = { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } }
          const controls = await reader.decodeFromConstraints({ video, audio: false }, videoRef.current, (result) => {
            if (result && found(result.getText())) stop()
          })
          stop = () => controls.stop()
          if (!alive) return stop()
        }
        if (alive) setStatus('scanning')
      } catch (e) {
        if (alive) setStatus(e?.name === 'NotAllowedError' || e?.name === 'SecurityError' ? 'denied' : 'nocam')
      }
    })()

    return () => {
      alive = false
      stop()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="scanner" role="dialog" aria-label="책 바코드 검색">
      <header className="scanner-head">
        <span />
        <h2>책 바코드 검색</h2>
        <button type="button" className="scanner-close" onClick={onClose}>닫기</button>
      </header>

      <div className="scanner-view">
        {/* 안드로이드 WebView는 영상이 나오기 전 회색 재생 버튼 그림을 띄워서 투명 poster로 가리고, 나오기 시작하면 서서히 보임 */}
        <video ref={videoRef} muted playsInline poster={BLANK} className={live ? 'live' : ''} onPlaying={() => setLive(true)} />
        <span className="scanner-corner tl" />
        <span className="scanner-corner tr" />
        <span className="scanner-corner bl" />
        <span className="scanner-corner br" />
        {status === 'denied' && <p className="scanner-msg">카메라 권한이 꺼져 있습니다.<br />기기 설정에서 켜거나 직접 입력해 주세요.</p>}
        {status === 'nocam' && <p className="scanner-msg">카메라를 쓸 수 없습니다.<br />ISBN을 직접 입력해 주세요.</p>}
      </div>

      <footer className="scanner-foot">
        <p>책 뒤표지의 바코드를 보여 주세요</p>
        <button type="button" className="scanner-manual" onClick={() => setManual(true)}>직접 입력</button>
      </footer>

      {manual && <ManualIsbn onCancel={() => setManual(false)} onSubmit={onFound} />}
    </div>
  )
}

// ISBN 직접 입력: 하이픈·공백은 무시, 10자리도 받음
function ManualIsbn({ onCancel, onSubmit }) {
  const [text, setText] = useState('')
  const [warn, setWarn] = useState('')
  const submit = (e) => {
    e.preventDefault()
    const isbn = toIsbn13(text)
    if (!isbn) return setWarn('ISBN을 다시 확인해 주세요.')
    onSubmit(isbn)
  }
  return (
    <div className="scanner-dim" onClick={onCancel}>
      <form className="scanner-dialog" onSubmit={submit} onClick={(e) => e.stopPropagation()}>
        <h3>ISBN 직접 입력</h3>
        <input
          value={text}
          onChange={(e) => (setText(e.target.value), setWarn(''))}
          inputMode="numeric"
          autoComplete="off"
          placeholder="10자리 또는 13자리 숫자"
          aria-label="ISBN"
          autoFocus
        />
        {warn && <p className="scanner-warn">{warn}</p>}
        <div className="form-actions">
          <button type="button" className="btn" onClick={onCancel}>취소</button>
          <button className="btn primary">확인</button>
        </div>
      </form>
    </div>
  )
}
