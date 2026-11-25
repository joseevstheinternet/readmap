# READMAP

정보나루 도서관 대출 데이터 기반 책 발견 웹앱. 읽은 책은 책탑으로 쌓아서 기록.

React + Vite / React Router / (예정) Firebase / Cloudflare Pages

## 실행

```bash
npm install
npm run dev
```

기본은 목업 데이터로 동작 (상단 검은 띠 표시).

## 실제 API 연결

1. `.env.example` 복사해서 `.env` 생성
2. `VITE_USE_MOCK=false`, `LIBRARY_AUTH_KEY=<정보나루 인증키>`, `NL_CERT_KEY=<국립중앙도서관 인증키>` 입력
3. `npm run dev` 재시작

인증키는 클라이언트에 노출하지 않음. dev에서는 Vite 프록시(`vite.config.js`), prod에서는 Cloudflare Pages Functions(`functions/`)가 키를 붙여서 대신 요청.

## 배포 (Cloudflare Pages)

- Build command `npm run build`, output `dist`
- 환경변수: `VITE_USE_MOCK=false`, `LIBRARY_AUTH_KEY`, `NL_CERT_KEY`
- `functions/api/library/[endpoint].js` 정보나루 프록시, `functions/api/seoji.js` 국립중앙도서관 쪽수
- `functions/api/cover.js` 표지 이미지 대리 요청 (CORS 허용, 책탑 대표 색 추출용)
- 응답은 Cloudflare 캐시에 저장 (대출 가능 여부 제외)

## 구조

```
src/
  App.jsx              라우터, 하단 탭, 첫 방문 색 선택
  api/library.js       데이터 접근 레이어 (목업 / 실제 API 분기)
  data/mock.js         목업 데이터
  store/reading.jsx    나의 독서 상태 (localStorage)
  components/
    Book.jsx           표지, 선반 아이템, 리스트 행
    BookTower.jsx      책탑 SVG
  pages/
    Home.jsx           인기 대출, 개인화 추천, 지역별 강세 장르
    Search.jsx         책 검색, 도서관 검색
    BookDetail.jsx     책 상세, 읽는 방법, 페이지 로그
    MyReading.jsx      책탑, 나의 색, 완독 목록, 자주 가는 도서관
```

## TODO

- [ ] Firebase Auth/Firestore 연결 (현재 기록은 브라우저에만 저장, 타 사용자 페이지 로그는 목업)
- [ ] 지역별 강세 장르 실데이터
- [ ] 정보나루 응답 필드 매핑(`toBook`) 실제 응답으로 검증
