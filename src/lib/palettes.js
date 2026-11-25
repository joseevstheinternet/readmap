// 컬러 팔레트 세트. 각 색은 배경(bg)과 그 위에 쓰는 글자색(text) 한 쌍
// 나의 색 = 세트 하나 + 그 안의 대표 색 하나. 책탑의 책은 세트 색으로만 칠함
export const PALETTES = [
  {
    id: 'bordeaux',
    name: '보르도',
    colors: [
      { name: 'Bordeaux', bg: '#5D0703', text: '#F6EDE1' },
      { name: 'Vert pastel', bg: '#BAD797', text: '#3E2723' },
      { name: 'Jaune crème', bg: '#FFEDAC', text: '#3E2723' },
      { name: 'Marron foncé', bg: '#3E2723', text: '#F6EDE1' },
      { name: 'Rose poudré', bg: '#F4C9D6', text: '#3E2723' },
      { name: 'Midnight Indigo', bg: '#282B4A', text: '#F6EDE1' },
    ],
  },
  {
    id: 'ember',
    name: '브릭 엠버',
    colors: [
      { name: 'Brick Ember', bg: '#BA1200', text: '#F3F6F9' },
      { name: 'Ink Black', bg: '#031927', text: '#BA1200' },
      { name: 'Air Force Blue', bg: '#508AA8', text: '#E6F1FA' },
      { name: 'Baby Blue', bg: '#9DD1F1', text: '#031927' },
      { name: 'Pale Sky', bg: '#C8E0F4', text: '#508AA8' },
    ],
  },
  {
    id: 'lily',
    name: '수련 연못',
    colors: [
      { name: 'Dark green', bg: '#0A3323', text: '#839958' },
      { name: 'Moss green', bg: '#839958', text: '#105666' },
      { name: 'Beige', bg: '#F7F4D5', text: '#839958' },
      { name: 'Rosy brown', bg: '#D3968C', text: '#F7F4D5' },
      { name: 'Midnight green', bg: '#105666', text: '#D3968C' },
    ],
  },
  {
    id: 'coral',
    name: '코랄 글로우',
    colors: [
      { name: 'Honeydew', bg: '#F6FFEA', text: '#62C4DA' },
      { name: 'Soft Peach', bg: '#FFDE96', text: '#FA855A' },
      { name: 'Coral Glow', bg: '#FA855A', text: '#C93638' },
      { name: 'Tomato Jam', bg: '#C93638', text: '#F6FFEA' },
      { name: 'Sky Blue', bg: '#62C4DA', text: '#FFDE96' },
    ],
  },
  {
    id: 'snowy',
    name: '눈 오는 날',
    colors: [
      { name: 'Soft Dove', bg: '#C0BAB3', text: '#52423D' },
      { name: 'Spiced Hot Chocolate', bg: '#52423D', text: '#887D77' },
      { name: 'Moon Rock', bg: '#887D77', text: '#52423D' },
      { name: 'Dark Sienna', bg: '#391214', text: '#9C6B6B' },
      { name: 'Black Raspberry', bg: '#160F0C', text: '#B07A7A' },
    ],
  },
  {
    id: 'aqua',
    name: '아쿠아마린',
    colors: [
      { name: 'Aquamarine', bg: '#8BE8CB', text: '#7EA2AA' },
      { name: 'Cool Steel', bg: '#7EA2AA', text: '#9C7A97' },
      { name: 'Lavender Grey', bg: '#888DA7', text: '#8BE8CB' },
      { name: 'Dusty Mauve', bg: '#9C7A97', text: '#303633' },
      { name: 'Gunmetal', bg: '#303633', text: '#888DA7' },
    ],
  },
]

// 세트 찾기: 저장된 세트 → 대표 색이 들어 있는 세트 → 첫 세트
export function findPalette(paletteId, color) {
  return (
    PALETTES.find((p) => p.id === paletteId) ||
    PALETTES.find((p) => p.colors.some((c) => c.bg.toLowerCase() === (color || '').toLowerCase())) ||
    PALETTES[0]
  )
}

const rgb = (hex) => {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

// 표지에서 뽑은 색과 가장 가까운 세트 색 (사람 눈 기준으로 가중치 준 RGB 거리)
export function nearestColor(palette, hex) {
  const [r, g, b] = rgb(hex)
  let best = palette.colors[0]
  let bestD = Infinity
  for (const c of palette.colors) {
    const [r2, g2, b2] = rgb(c.bg)
    const rm = (r + r2) / 2
    const d = (2 + rm / 256) * (r - r2) ** 2 + 4 * (g - g2) ** 2 + (2 + (255 - rm) / 256) * (b - b2) ** 2
    if (d < bestD) {
      bestD = d
      best = c
    }
  }
  return best
}

// 책 한 권의 세트 색. 책탑과 목록이 같은 색을 쓰도록 여기서만 정함
// 나의 색(exclude)은 배경과 겹치니 빼고, 표지 색이 있으면 가장 가까운 색, 없으면 id로 고정
export function bookColor(id, cover, palette, exclude, hashFn) {
  const ex = (exclude || '').toLowerCase()
  const colors = palette.colors.filter((c) => c.bg.toLowerCase() !== ex)
  const usable = colors.length ? { ...palette, colors } : palette
  return cover ? nearestColor(usable, cover) : usable.colors[hashFn(id) % usable.colors.length]
}
