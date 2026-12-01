// 고르기 버튼 묶음. 흰 바탕(thumb)이 고른 칸으로 미끄러짐
export function Seg({ options, value, onChange, className = '', label }) {
  const i = Math.max(0, options.findIndex(([key]) => key === value))
  return (
    <div className={`seg slide ${className}`} role="tablist" aria-label={label} style={{ '--n': options.length }}>
      <span className="seg-thumb" style={{ transform: `translateX(${i * 100}%)` }} aria-hidden="true" />
      {options.map(([key, text]) => (
        <button key={key} type="button" role="tab" aria-selected={key === value} className={key === value ? 'on' : ''} onClick={(e) => onChange(key, e)}>
          {text}
        </button>
      ))}
    </div>
  )
}
