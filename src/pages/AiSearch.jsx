// 검색 탭 안의 AI 검색 패널
import { useState } from 'react'
import { aiSearch, USE_MOCK } from '../api/library.js'
import { BookRow } from '../components/Book.jsx'

const examples = ['잔잔하고 따뜻한 소설', '우주 과학 입문서', '기후 위기를 다룬 SF', '위로가 필요한 날 읽을 책']

export default function AiSearch() {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  async function run(q) {
    if (!q.trim() || loading) return
    setQuery(q)
    setLoading(true)
    setError(null)
    setResult(null)
    try {
      setResult(await aiSearch(q.trim()))
    } catch (e) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <p className="muted small">읽고 싶은 책을 문장으로 말해 보세요.</p>

      <form
        className="ai-form"
        onSubmit={(e) => {
          e.preventDefault()
          run(query)
        }}
      >
        <textarea value={query} onChange={(e) => setQuery(e.target.value)} rows={3} maxLength={300} placeholder="예: 퇴근길에 읽기 좋은 잔잔한 소설" />
        <button className="btn primary full" disabled={loading}>{loading ? '찾는 중…' : '찾아 줘'}</button>
      </form>

      <div className="chips">
        {examples.map((ex) => (
          <button key={ex} className="chip" onClick={() => run(ex)} disabled={loading}>{ex}</button>
        ))}
      </div>

      {loading && !USE_MOCK && <p className="muted small">도서관 데이터를 찾아보는 중이에요. 10~30초 정도 걸릴 수 있어요.</p>}
      {error && <p className="error">{error}</p>}

      {result && (
        <div className="list">
          {result.message && <p className="ai-message">{result.message}</p>}
          {result.items.length === 0 && !result.message && (
            <p className="empty">딱 맞는 책을 못 찾았어요. 분위기나 주제를 넣어 다시 말해 보세요.</p>
          )}
          {result.items.map(({ book, reason }) => (
            <BookRow key={book.id} book={book}>
              {reason && <p className="reason">{reason}</p>}
            </BookRow>
          ))}
        </div>
      )}

      {USE_MOCK && <p className="note">예시 데이터 모드에서는 키워드 매칭으로 흉내만 내요.</p>}
    </>
  )
}
