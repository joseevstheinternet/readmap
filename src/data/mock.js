// 목업 데이터. 대출 횟수, 쪽수, 소장 여부 전부 임의값
import { hash, PALETTE } from '../lib/utils.js'

export const mockBooks = [
  { id: 'b01', title: '소년이 온다', author: '한강', publisher: '창비', year: '2014', genre: '소설', pages: 216, loanCount: 9120, coverColor: '#3d4a5c',
    tags: ['역사', '슬픔', '광주', '묵직한'], description: '1980년 5월 광주를 겪은 사람들의 이야기를 여러 인물의 시선으로 따라가는 장편소설.' },
  { id: 'b02', title: '작별하지 않는다', author: '한강', publisher: '문학동네', year: '2021', genre: '소설', pages: 332, loanCount: 7640, coverColor: '#6b7f8e',
    tags: ['제주', '역사', '겨울', '묵직한'], description: '눈 내리는 제주로 향한 한 사람이 오래 묻혀 있던 가족의 역사와 마주하는 이야기.' },
  { id: 'b03', title: '아몬드', author: '손원평', publisher: '창비', year: '2017', genre: '소설', pages: 264, loanCount: 8350, coverColor: '#c8553d',
    tags: ['성장', '감정', '청소년', '따뜻한'], description: '감정을 잘 느끼지 못하는 소년이 사람들과 부딪히며 조금씩 달라지는 성장소설.' },
  { id: 'b04', title: '불편한 편의점', author: '김호연', publisher: '나무옆의자', year: '2021', genre: '소설', pages: 268, loanCount: 8810, coverColor: '#3a7d44',
    tags: ['위로', '따뜻한', '잔잔한', '일상'], description: '동네 편의점의 야간 알바와 손님들이 서로에게 작은 위로가 되어 가는 이야기.' },
  { id: 'b05', title: '달러구트 꿈 백화점', author: '이미예', publisher: '팩토리나인', year: '2020', genre: '소설', pages: 300, loanCount: 6920, coverColor: '#5b5f97',
    tags: ['꿈', '판타지', '따뜻한', '힐링'], description: '잠든 사람들에게 꿈을 파는 백화점에서 일하게 된 신입 직원의 하루하루.' },
  { id: 'b06', title: '사피엔스', author: '유발 하라리', publisher: '김영사', year: '2015', genre: '역사', pages: 636, loanCount: 5410, coverColor: '#d4a017',
    tags: ['인류', '역사', '교양', '입문'], description: '인류가 어떻게 지구의 지배종이 되었는지 큰 흐름으로 짚어 보는 교양서.' },
  { id: 'b07', title: '코스모스', author: '칼 세이건', publisher: '사이언스북스', year: '2006', genre: '과학', pages: 719, loanCount: 3980, coverColor: '#264653',
    tags: ['우주', '과학', '교양', '입문'], description: '우주의 탄생부터 인간의 자리까지, 과학의 시선으로 풀어낸 고전 교양서.' },
  { id: 'b08', title: '총, 균, 쇠', author: '재레드 다이아몬드', publisher: '김영사', year: '2005', genre: '역사', pages: 752, loanCount: 4120, coverColor: '#8e5572',
    tags: ['문명', '역사', '교양'], description: '대륙마다 문명의 발전 속도가 달랐던 이유를 환경과 지리에서 찾는 책.' },
  { id: 'b09', title: '물고기는 존재하지 않는다', author: '룰루 밀러', publisher: '곰출판', year: '2021', genre: '과학', pages: 300, loanCount: 4870, coverColor: '#2f6690',
    tags: ['과학', '삶', '질서', '에세이'], description: '한 분류학자의 삶을 따라가며 세상을 분류하고 이해한다는 것의 의미를 묻는 논픽션.' },
  { id: 'b10', title: '지구 끝의 온실', author: '김초엽', publisher: '자이언트북스', year: '2021', genre: '소설', pages: 392, loanCount: 5260, coverColor: '#4f7c6b',
    tags: ['SF', '기후', '식물', '재난'], description: '멸망 이후의 세계에서 식물과 공동체를 지켜 낸 사람들의 흔적을 쫓는 SF 장편.' },
  { id: 'b11', title: '언어의 온도', author: '이기주', publisher: '말글터', year: '2016', genre: '에세이', pages: 312, loanCount: 3560, coverColor: '#e07a5f',
    tags: ['위로', '말', '잔잔한', '에세이'], description: '일상에서 듣고 쓴 말과 글에 담긴 온기를 짧은 글로 모은 에세이.' },
  { id: 'b12', title: '역행자', author: '자청', publisher: '웅진지식하우스', year: '2022', genre: '자기계발', pages: 300, loanCount: 4430, coverColor: '#a44a3f',
    tags: ['성공', '돈', '습관', '동기부여'], description: '정해진 경로를 거슬러 자유를 얻는 방법을 단계별로 정리한 자기계발서.' },
]

// 정보나루 지역 코드 + 타일맵 위치(col,row) + 강세 장르(임의 비율)
export const mockRegions = [
  { name: '경기', code: '31', col: 1, row: 0, genres: [['소설', 32], ['아동', 24], ['자기계발', 11]] },
  { name: '강원', code: '32', col: 2, row: 0, genres: [['소설', 36], ['에세이', 17], ['역사', 10]] },
  { name: '인천', code: '23', col: 0, row: 1, genres: [['소설', 30], ['아동', 26], ['과학', 9]] },
  { name: '서울', code: '11', col: 1, row: 1, genres: [['소설', 34], ['인문', 18], ['과학', 12]] },
  { name: '충북', code: '33', col: 2, row: 1, genres: [['소설', 33], ['아동', 21], ['역사', 12]] },
  { name: '충남', code: '34', col: 0, row: 2, genres: [['아동', 31], ['소설', 29], ['자기계발', 10]] },
  { name: '세종', code: '29', col: 1, row: 2, genres: [['아동', 38], ['소설', 22], ['과학', 13]] },
  { name: '대전', code: '25', col: 2, row: 2, genres: [['소설', 31], ['과학', 19], ['인문', 12]] },
  { name: '경북', code: '37', col: 3, row: 2, genres: [['소설', 35], ['역사', 15], ['에세이', 11]] },
  { name: '전북', code: '35', col: 0, row: 3, genres: [['소설', 37], ['에세이', 16], ['아동', 14]] },
  { name: '대구', code: '22', col: 2, row: 3, genres: [['소설', 33], ['자기계발', 16], ['아동', 15]] },
  { name: '울산', code: '26', col: 3, row: 3, genres: [['아동', 30], ['소설', 28], ['과학', 11]] },
  { name: '광주', code: '24', col: 0, row: 4, genres: [['소설', 36], ['인문', 17], ['역사', 13]] },
  { name: '전남', code: '36', col: 1, row: 4, genres: [['소설', 38], ['아동', 18], ['에세이', 12]] },
  { name: '경남', code: '38', col: 2, row: 4, genres: [['소설', 32], ['아동', 23], ['자기계발', 10]] },
  { name: '부산', code: '21', col: 3, row: 4, genres: [['소설', 35], ['에세이', 15], ['역사', 12]] },
  { name: '제주', code: '39', col: 0, row: 5, genres: [['소설', 39], ['에세이', 19], ['여행', 14]] },
]

export const mockLibraries = [
  { code: 'L01', name: '서울도서관', address: '서울 중구', hours: '평일 09:00~21:00, 주말 09:00~18:00', closed: '매주 월요일, 법정공휴일' },
  { code: 'L02', name: '마포중앙도서관', address: '서울 마포구', hours: '자료실 09:00~22:00 / 열람실 07:00~23:00', closed: '둘째·넷째 월요일' },
  { code: 'L03', name: '정독도서관', address: '서울 종로구', hours: '09:00~18:00', closed: '첫째·셋째 수요일' },
  { code: 'L04', name: '남산도서관', address: '서울 용산구', hours: '평일 09:00~22:00, 주말 09:00~17:00', closed: '매주 금요일' },
]

// 다른 사용자 기록 (색으로만 표시되는 익명 기록). 한줄평만, 인상 깊은 문장은 지어내지 않음
const MOCK_REVIEWS = [
  '천천히 다시 읽고 싶은 책',
  '마지막 장 덮고 한참 앉아 있었다',
  '생각보다 술술 읽힘',
  '중반이 조금 길었지만 끝이 좋았다',
  '밑줄 긋느라 바빴던 책',
  '추천받아 읽었는데 기대 이상',
  '호불호 갈릴 듯. 나는 호',
  '출퇴근길에 나눠 읽기 좋았다',
]
export function mockReviews(bookId) {
  const n = 2 + (hash(bookId) % 3)
  return Array.from({ length: n }, (_, i) => {
    const h = hash(bookId + i)
    return {
      color: PALETTE[h % PALETTE.length],
      review: MOCK_REVIEWS[(h >>> 4) % MOCK_REVIEWS.length], // >>> : 음수 안 나오게
      date: new Date(Date.now() - ((h % 60) + 1) * 86400000).toISOString(),
    }
  }).sort((a, b) => b.date.localeCompare(a.date))
}

// 나의 독서 미리보기용 샘플. books를 주면 그 책들로(실제 모드에선 진짜 인기 대출 책), 없으면 목업 책으로
export function sampleFinished(books = mockBooks) {
  return books.slice(0, 9).map((b, i) => ({
    id: b.id, title: b.title, author: b.author, genre: b.genre, pages: b.pages || 200 + (hash(b.id) % 300),
    cover: b.cover || null, coverColor: b.coverColor || PALETTE[hash(b.id) % PALETTE.length],
    sample: true,
    // 최근 책일수록 촘촘하게: 캘린더 미리보기에 이번 달·지난달 기록이 보이게
    startDate: new Date(Date.now() - (i * 9 + 6 + (hash(b.id) % 5)) * 86400000).toISOString().slice(0, 10),
    date: new Date(Date.now() - i * 9 * 86400000).toISOString(),
  }))
}

// 이 책을 빌린 사람들 (정보나루 usageAnalysisList 응답과 같은 모양의 예시)
export function mockUsage(bookId) {
  const book = mockBooks.find((b) => b.id === bookId)
  const ages = ['청소년', '20대', '30대', '40대', '50대', '60대이상']
  const loanGrps = []
  ages.forEach((age, i) => {
    for (const gender of ['남성', '여성']) {
      const h = hash(bookId + age + gender)
      const base = [40, 90, 130, 120, 70, 35][i] * (gender === '여성' ? 1.6 : 1)
      loanGrps.push({ loanGrp: { age, gender, loanCnt: Math.round(base * (0.6 + (h % 80) / 100)), ranking: 1 + (h % 40) } })
    }
  })
  const words = [...(book?.tags || []), book?.genre, book?.author].filter(Boolean)
  const keywords = words.map((word, i) => ({ keyword: { word, weight: String(12 - i * 2) } }))
  const now = new Date()
  const loanHistory = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - 12 + i, 1)
    const h = hash(bookId + i)
    return { loan: { month: `${d.getFullYear()}년 ${String(d.getMonth() + 1).padStart(2, '0')}월`, loanCnt: 200 + (h % 300), ranking: 1 + (h % 20) } }
  })
  return { loanGrps, keywords, loanHistory }
}
