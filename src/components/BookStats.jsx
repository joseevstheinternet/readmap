// 이 책을 빌린 사람들: 연령·성별 분포(나비 그래프), 대출 순위 배지, 키워드, 월별 대출 추이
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
function GenderAge({ rows, top }) {
  const max = Math.max(1, ...rows.flatMap((r) => [r.male, r.female]))
  return (
    <div className="card gender-age">
      {top.length > 0 && (
        <div className="ga-top">
          {top.map((t, i) => (
            <p key={i}>
              <b>{i + 1}위</b> {ageLabel(t.age)} {t.gender}
            </p>
          ))}
        </div>
      )}
      {rows.map((r) => (
        <div key={r.age} className="ga-row">
          <span className="ga-pct">{r.male}</span>
          <div className="ga-bar male"><i style={{ width: `${(r.male / max) * 100}%` }} /></div>
          <span className="ga-age">{ageLabel(r.age)}</span>
          <div className="ga-bar female"><i style={{ width: `${(r.female / max) * 100}%` }} /></div>
          <span className="ga-pct">{r.female}</span>
        </div>
      ))}
      <div className="ga-legend">
        <span><i className="dot male" /> 남성</span>
        <span><i className="dot female" /> 여성</span>
        <span className="muted">(단위: %)</span>
      </div>
    </div>
  )
}

// 가중치에 따라 글자 크기를 12~20px로
function Keywords({ keywords }) {
  const weights = keywords.map((k) => k.weight)
  const [min, max] = [Math.min(...weights), Math.max(...weights)]
  const size = (w) => (max === min ? 14 : 12 + ((w - min) / (max - min)) * 8)
  return (
    <div className="stats-sub">
      <h3>키워드</h3>
      <div className="keywords">
        {keywords.map((k) => (
          <span key={k.word} className="keyword" style={{ fontSize: `${size(k.weight)}px`, fontWeight: k.weight === max ? 700 : 500 }}>
            {k.word}
          </span>
        ))}
      </div>
    </div>
  )
}

function LoanTrend({ history }) {
  const max = Math.max(1, ...history.map((h) => h.loanCnt))
  return (
    <div className="stats-sub">
      <h3>최근 {history.length}개월 대출</h3>
      <div className="trend">
        {history.map((h, i) => (
          <div key={h.month} className={`trend-col ${i === history.length - 1 ? 'last' : ''}`} title={`${h.month} ${h.loanCnt.toLocaleString()}회`}>
            <i style={{ height: `${Math.max(4, (h.loanCnt / max) * 100)}%` }} />
            <span>{h.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
