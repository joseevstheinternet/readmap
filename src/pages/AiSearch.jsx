import { useState } from 'react'
import { aiSearch } from '../api/library.js'
import { BookRow } from '../components/Book.jsx'

const examples = ['잔잔하고 따뜻한 소설', '우주 과학 입문서', '기후 재난을 다룬 SF', '위로가 필요한 날']

export default function AiSearch() {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)

  async function run(q) {
    if (!q.trim()) return
    setQuery(q)
    setLoading(true)
    setResult(await aiSearch(q))
    setLoading(false)
  }

  return (
    <>
      <h1 className="page-title">AI 검색</h1>
      <p className="muted small">읽고 싶은 책을 문장으로 말해 보세요.</p>

      <form
        className="ai-form"
        onSubmit={(e) => {
          e.preventDefault()
          run(query)
        }}
      >
        <textarea value={query} onChange={(e) => setQuery(e.target.value)} rows={3} placeholder="예: 퇴근길에 읽기 좋은 잔잔한 소설" />
        <button className="btn primary full" disabled={loading}>{loading ? '찾는 중…' : '찾아 줘'}</button>
      </form>

      <div className="chips">
        {examples.map((ex) => (
          <button key={ex} className="chip" onClick={() => run(ex)}>{ex}</button>
        ))}
      </div>

      {result && (
        <div className="list">
          {result.length === 0 && <p className="empty">딱 맞는 책을 못 찾았어요. 분위기나 주제를 넣어 다시 말해 보세요.</p>}
          {result.map(({ book, matched }) => (
            <BookRow key={book.id} book={book}>
              <p className="reason">{matched.map((m) => `‘${m}’`).join(', ')}과(와) 어울려요</p>
            </BookRow>
          ))}
        </div>
      )}

      <p className="note">지금은 키워드 매칭으로 흉내만 내요. 다음 단계에서 Claude API + 정보나루 MCP로 연결할 자리예요.</p>
    </>
  )
}
