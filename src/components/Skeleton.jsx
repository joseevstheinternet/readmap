// 불러오는 중 회색 뼈대: 실제 화면과 같은 자리·크기로 깔아서 다 불러왔을 때 덜 튀게
// 은은하게 깜빡임 (애니메이션 줄이기 설정이면 멈춤)
const Bar = ({ w, h = 12 }) => <span className="sk" style={{ width: w, height: h }} />

// 검색 결과 같은 책 목록
export function RowSkeleton({ count = 4 }) {
  return (
    <div className="list" aria-busy="true" aria-label="불러오는 중">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="book-row">
          <span className="sk cover-sm" />
          <div className="book-row-body sk-body">
            <Bar w="60%" h={15} />
            <Bar w="40%" />
            <Bar w={34} h={16} />
          </div>
        </div>
      ))}
    </div>
  )
}

// 홈 인기 대출 같은 가로 선반
export function ShelfSkeleton({ count = 4 }) {
  return (
    <div className="shelf sk-shelf" aria-busy="true" aria-label="불러오는 중">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="shelf-item">
          <span className="sk cover-md" />
          <Bar w="80%" h={13} />
          <Bar w="50%" h={11} />
        </div>
      ))}
    </div>
  )
}

// 책 상세 위쪽 (표지 + 제목 + 소개)
export function DetailSkeleton() {
  return (
    <div className="sk-detail" aria-busy="true" aria-label="불러오는 중">
      <span className="sk sk-back" />
      <div className="detail-hero">
        <span className="sk cover-lg" />
        <div className="sk-body">
          <Bar w={150} h={20} />
          <Bar w={100} />
        </div>
      </div>
      <div className="sk-body">
        <Bar w="100%" />
        <Bar w="100%" />
        <Bar w="70%" />
      </div>
    </div>
  )
}

// 작은 카드 안 몇 줄 (지역 장르 등)
export function LinesSkeleton({ lines = 3 }) {
  return (
    <div className="sk-body" aria-busy="true" aria-label="불러오는 중">
      {Array.from({ length: lines }, (_, i) => <Bar key={i} w={i === lines - 1 ? '60%' : '100%'} />)}
    </div>
  )
}
