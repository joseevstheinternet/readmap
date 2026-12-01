// 이 책을 빌린 사람들: 연령·성별 분포(나비 그래프), 대출 순위 배지, 키워드, 월별 대출 추이
import { useState } from 'react'
import { Link } from 'react-router-dom'

const AGE_LABEL = { '60대이상': '60대~' }
const ageLabel = (age) => AGE_LABEL[age] || age

export function BookStats({ stats }) {
  const { rows, top, bestRanks, keywords, history } = stats
  return (
    <div className="stats-block">
      {rows.length > 0 && <GenderAge rows={rows} top={top} />}
      {bestRanks.length > 0 && (
        <div className="rank-chips">
          {bestRanks.map((g) => (
            <span key={g.age + g.gender} className="rank-chip">
              {ageLabel(g.age)} {g.gender} 대출 <b>{g.ranking}위</b>
            </span>
          ))}
        </div>
      )}
      {keywords.length > 0 && <Keywords keywords={keywords} />}
      {history.length > 0 && <LoanTrend history={history} />}
    </div>
  )
}

// 가운데 연령, 왼쪽 남성·오른쪽 여성 막대. 막대 길이는 가장 큰 비율 기준
// 성별은 색이 아니라 위치(열 제목)로 구분하고, 색은 순위에만 씀: 1·2위 칸만 포인트 색 + 순위 배지
function GenderAge({ rows, top }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.male, r.female]))
  const rankOf = (age, gender) => {
    const i = top.findIndex((t) => t.age === age && t.gender === gender)
    return i < 0 ? 0 : i + 1
  }
  const bar = (age, gender, value) => {
    const rank = rankOf(age, gender)
    return (
      <div className={`ga-bar ${gender === '남성' ? 'left' : ''}`}>
        <i className={rank ? 'top' : ''} style={{ width: `${(value / max) * 100}%` }}>
          {rank > 0 && <em className="ga-rank">{rank}</em>}
        </i>
      </div>
    )
  }
  return (
    <div className="card gender-age">
      {top.length > 0 && (
        <div className="ga-top">
          {top.slice(0, 2).map((t, i) => (
            <p key={i} className={i === 0 ? 'first' : ''}>
              <em className="ga-rank">{i + 1}</em>
              {ageLabel(t.age)} {t.gender}
              <span className="ga-top-pct">{t.pct}%</span>
            </p>
          ))}
        </div>
      )}
      <div className="ga-row ga-head">
        <span />
        <span className="ga-side left">남성</span>
        <span />
        <span className="ga-side">여성</span>
        <span />
      </div>
      {rows.map((r) => (
        <div key={r.age} className="ga-row">
          <span className="ga-pct">{r.male}</span>
          {bar(r.age, '남성', r.male)}
          <span className="ga-age">{ageLabel(r.age)}</span>
          {bar(r.age, '여성', r.female)}
          <span className="ga-pct">{r.female}</span>
        </div>
      ))}
      <p className="ga-unit muted">단위: %</p>
    </div>
  )
}

// 키워드 알약: 가중치가 클수록 포인트 색을 진하게 (20~100%)
// 진한 칸은 포인트 위 글자색, 연한 칸은 포인트 색 글자. 누르면 그 키워드로 책 찾기
function Keywords({ keywords }) {
  const weights = keywords.map((k) => k.weight)
  const [min, max] = [Math.min(...weights), Math.max(...weights)]
  const level = (w) => (max === min ? 1 : (w - min) / (max - min))
  return (
    <div className="stats-sub">
      <h3>키워드</h3>
      <div className="keywords">
        {keywords.map((k) => {
          const t = level(k.weight)
          return (
            <Link
              key={k.word}
              to={`/search?q=${encodeURIComponent(k.word)}&by=keyword`}
              className="keyword"
              style={{
                background: `color-mix(in srgb, var(--point) ${Math.round(20 + t * 80)}%, transparent)`,
                color: t > 0.45 ? 'var(--on-point)' : 'var(--point)',
              }}
            >
              {k.word}
            </Link>
          )
        })}
      </div>
    </div>
  )
}

// 월별 대출 막대. 고른 달(처음엔 이번 달) 막대 안에 횟수를 한 글자씩 세로로
// 막대를 누르면 그 달로 바뀜: 막대 색·높이가 바뀌고 숫자가 한 글자씩 올라옴
function LoanTrend({ history }) {
  const [picked, setPicked] = useState(history.length - 1)
  const max = Math.max(1, ...history.map((h) => h.loanCnt))
  return (
    <div className="stats-sub">
      <h3>최근 {history.length}개월 대출</h3>
      <div className="trend">
        {history.map((h, i) => {
          const on = i === picked
          const chars = [...String(h.loanCnt), '회']
          return (
            <button
              key={h.month}
              type="button"
              className={`trend-col ${on ? 'on' : ''}`}
              onClick={() => setPicked(i)}
              aria-label={`${h.month} ${h.loanCnt.toLocaleString()}회`}
              aria-pressed={on}
            >
              {/* 고른 막대는 글자가 다 들어가게 최소 높이 확보 */}
              <i style={{ height: `${Math.max(4, (h.loanCnt / max) * 100)}%`, minHeight: on ? chars.length * 12 + 14 : 4 }}>
                {on && (
                  <span className="trend-count" key={h.month}>
                    {chars.map((c, j) => (
                      <b key={j} style={{ animationDelay: `${j * 45}ms` }}>{c}</b>
                    ))}
                  </span>
                )}
              </i>
              <span>{h.label}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
