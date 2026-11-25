// 지역 고르기: 시도 > 시군구 (시군구는 '전체'도 가능)
import { SIDO, DTL } from '../data/regions.js'

export function RegionPicker({ value, onChange }) {
  const sido = value?.sido || '11'
  const dtl = value?.dtl || ''
  return (
    <div className="region-picker">
      <select value={sido} onChange={(e) => onChange({ sido: e.target.value, dtl: '' })} aria-label="시도">
        {SIDO.map(([code, name]) => (
          <option key={code} value={code}>{name}</option>
        ))}
      </select>
      <span className="muted">›</span>
      <select value={dtl} onChange={(e) => onChange({ sido, dtl: e.target.value })} aria-label="시군구">
        <option value="">전체</option>
        {(DTL[sido] || []).map(([code, name]) => (
          <option key={code} value={code}>{name}</option>
        ))}
      </select>
    </div>
  )
}
