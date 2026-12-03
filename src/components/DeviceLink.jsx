// 기기 연결: 한 기기에서 코드를 만들고, 다른 기기에서 입력하면 같은 기록을 함께 씀
import { useEffect, useState } from 'react'
import { useReading } from '../store/reading.jsx'
import { ArrowIcon } from './Icons.jsx'

const pretty = (code) => `${code.slice(0, 3)} ${code.slice(3)}`

export function DeviceLink() {
  const { sync } = useReading()
  const [mode, setMode] = useState(null) // null | 'make' | 'enter'
  const [made, setMade] = useState(null) // { code, expiresAt }
  const [left, setLeft] = useState(0) // 남은 초
  const [input, setInput] = useState('')
  const [msg, setMsg] = useState(null) // { ok, text }
  const [busy, setBusy] = useState(false)

  // 코드 남은 시간
  useEffect(() => {
    if (!made) return
    const tick = () => setLeft(Math.max(0, Math.round((new Date(made.expiresAt) - Date.now()) / 1000)))
    tick()
    const t = setInterval(tick, 1000)
    return () => clearInterval(t)
  }, [made])

  if (!sync?.available) return <p className="muted small">지금 환경에서는 기기 연결을 쓸 수 없습니다.</p>

  const make = async () => {
    setMode('make')
    setMsg(null)
    setBusy(true)
    try {
      setMade(await sync.createCode())
    } catch {
      setMsg({ ok: false, text: '코드를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.' })
    } finally {
      setBusy(false)
    }
  }

  const enter = async (e) => {
    e.preventDefault()
    setBusy(true)
    setMsg(null)
    try {
      const count = await sync.claimCode(input)
      setMsg({ ok: true, text: `연결했습니다. 다 읽은 책 ${count}권을 함께 봅니다.` })
      setInput('')
      setMode(null)
    } catch (err) {
      setMsg({
        ok: false,
        text:
          err.status === 429 // 서버가 막음: 10분에 10번 넘게 틀림
            ? '코드를 여러 번 잘못 입력했습니다. 10분 뒤 다시 시도해 주세요.'
            : err.status === 400
              ? '코드가 맞지 않거나 시간이 지났습니다.'
              : '연결하지 못했습니다. 잠시 후 다시 시도해 주세요.',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card device-link">
      <div className="device-link-btns">
        <button className={`btn ${mode === 'make' ? 'primary' : ''}`} onClick={make} disabled={busy && mode === 'make'}>
          코드 만들기
        </button>
        <button className={`btn ${mode === 'enter' ? 'primary' : ''}`} onClick={() => (setMode('enter'), setMsg(null))}>
          코드 입력
        </button>
      </div>

      {mode === 'make' && made && (
        <div className="link-code">
          {left > 0 ? (
            <>
              <p className="link-code-value" aria-label={made.code.split('').join(' ')}>{pretty(made.code)}</p>
              <p className="muted small">
                다른 기기의 나의 독서 <ArrowIcon size={11} /> 설정 <ArrowIcon size={11} /> 기기 연결 <ArrowIcon size={11} /> 코드 입력에 넣어 주세요.
                <br />
                {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} 동안 한 번만 쓸 수 있습니다.
              </p>
            </>
          ) : (
            <p className="muted small">
              코드 시간이 지났습니다. <button className="text-btn" onClick={make}>다시 만들기</button>
            </p>
          )}
        </div>
      )}

      {mode === 'enter' && (
        <form className="link-enter" onSubmit={enter}>
          <input
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))}
            placeholder="ABC123"
            inputMode="text"
            autoCapitalize="characters"
            autoComplete="off"
            aria-label="연결 코드 6자리"
          />
          <button className="btn primary" disabled={input.length !== 6 || busy}>
            연결
          </button>
          <p className="muted small">이 기기에만 있던 기록은 합쳐집니다.</p>
        </form>
      )}

      {msg && <p className={`small ${msg.ok ? 'link-ok' : 'error'}`}>{msg.text}</p>}
    </div>
  )
}
