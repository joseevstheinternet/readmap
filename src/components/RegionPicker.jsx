import { ArrowIcon } from './Icons.jsx'
// 지역 고르기: 시도 > 시군구 (시군구는 '전체'도 가능)
import { SIDO, DTL } from '../data/regions.js'
import { Select } from './Select.jsx'

export function RegionPicker({ value, onChange }) {
  const sido = value?.sido || '11'
  const dtl = value?.dtl || ''
  return (
    <div className="region-picker">
      <Select label="시도" value={sido} onChange={(v) => onChange({ sido: v, dtl: '' })} options={SIDO.map(([code, name]) => ({ value: code, label: name }))} />
      <span className="muted"><ArrowIcon size={14} /></span>
      <Select
        label="시군구"
        value={dtl}
        onChange={(v) => onChange({ sido, dtl: v })}
        options={[{ value: '', label: '전체' }, ...(DTL[sido] || []).map(([code, name]) => ({ value: code, label: name }))]}
      />
    </div>
  )
}
