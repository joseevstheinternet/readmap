// 팔레트 세트 고르기: 세트마다 한 줄, 칸을 누르면 그 세트 + 그 색이 나의 색이 됨
import { PALETTES } from '../lib/palettes.js'

export function PalettePicker({ palette, color, onPick }) {
  const cur = (color || '').toLowerCase()
  return (
    <div className="palettes">
      {PALETTES.map((p) => (
        <div key={p.id} className={`palette ${palette === p.id ? 'on' : ''}`}>
          <span className="palette-name">{p.name}</span>
          <div className="palette-chips">
            {p.colors.map((c) => (
              <button
                key={c.bg}
                type="button"
                className={`palette-chip ${palette === p.id && cur === c.bg.toLowerCase() ? 'on' : ''}`}
                style={{ background: c.bg, color: c.text }}
                onClick={(e) => onPick(c.bg, p.id, e)}
                title={c.name}
                aria-label={`${p.name} ${c.name}`}
              >
                Aa
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}
