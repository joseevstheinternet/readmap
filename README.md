# READMAP

정보나루 도서관 대출 데이터 기반 책 발견 웹앱. 읽은 책은 책장에 꽂아서 기록.

React + Vite / React Router / Cloudflare Pages + D1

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
- `functions/api/cover.js` 표지 이미지 대리 요청 (CORS 허용, 책 대표 색 추출용)
- `functions/api/me/[[path]].js` 나의 독서 기록 저장 (D1)
- 응답은 Cloudflare 캐시에 저장 (대출 가능 여부 제외)

## 기록 저장 (Cloudflare D1)

- 계정은 익명: 처음 켤 때 서버가 id + 토큰 발급, 기기 localStorage에 보관. 서버엔 토큰 해시만 저장
- 기록은 기기에 먼저 저장하고, 바뀐 것만 0.8초 모아서 `POST /api/me/sync`로 올림. 실패하면 15초 뒤 다시
- 켤 때, 앱으로 다시 돌아올 때 서버 기록을 받아옴. 못 올린 변경이 남아 있으면 기기 기록이 우선
- 기기 연결: 나의 독서 > 기기 연결에서 6자리 코드(10분, 1회용) 만들고 다른 기기에서 입력. 기기마다 토큰 따로(devices), 이 기기에만 있던 기록은 합침
- 테이블은 `functions/_schema.js` (users, devices, link_codes, finished, reading, reading_logs, libraries, loans). 첫 요청 때 없으면 만듦
- Pages 설정 > 바인딩에 D1 데이터베이스를 변수 이름 `DB`로 연결
- 예시 기록(샘플)은 올리지 않음

## 대출 기록

- 정보나루엔 개인 대출 내역이 없어서 직접 입력 (책 상세 > 대출)
- 도서관은 자주 가는 도서관 + 이 책 소장 도서관 중 선택, 없으면 직접 입력
- 반납 예정일 기본 +14일 (+21일, 직접 선택 가능), 연장 +7일
- 대출 기록하면 읽는 중에도 추가. 한 책을 여러 번 빌릴 수 있어서 대출 건마다 id
- 나의 독서 빌린 책(D-day, 연체), 캘린더 반납 예정일, 홈에 반납 3일 전부터 한 줄
- `npm run dev`(Vite)에는 함수 서버가 없어서 동기화 꺼짐 (기록은 기기에만 저장)
- 서버 저장까지 로컬에서 확인: `npm run dev:api` → http://localhost:8788
  - 처음 한 번 `npm i -D wrangler`, 인증키는 `.dev.vars`에 (`.env`의 LIBRARY_AUTH_KEY, NL_CERT_KEY 두 줄 복사)
  - 로컬 D1은 `.wrangler/` 폴더에 저장 (실제 DB와 별개)
  - 코드 고치면 다시 실행 (빌드 결과로 돌아가서 화면 자동 새로고침 없음)

## 구조

```
src/
  App.jsx              라우터, 하단 탭, 첫 방문 색 선택
  api/library.js       데이터 접근 레이어 (목업 / 실제 API 분기)
  data/mock.js         목업 데이터
  api/me.js            기록 서버 저장 (계정, 바뀐 것 찾기)
  store/reading.jsx    나의 독서 상태 (localStorage + 서버 동기화)
  components/
    Book.jsx           표지, 선반 아이템, 리스트 행
    BookShelf.jsx      책장, 이미지 저장용 바코드
    Receipt.jsx        완독 영수증
    DeviceLink.jsx     기기 연결 코드
    Loan.jsx           대출 기록 입력, 대출 한 줄 (D-day, 반납·연장)
  pages/
    Home.jsx           인기 대출, 개인화 추천, 지역별 강세 장르
    Search.jsx         책 검색, 도서관 검색
    BookDetail.jsx     책 상세, 읽는 방법, 페이지 로그
    MyReading.jsx      책장/캘린더, 나의 색, 완독 목록, 자주 가는 도서관
```

## TODO

- [x] 기록 서버 저장 (D1, 익명 계정)
- [x] 다른 기기로 기록 옮기기 (연결 코드)
- [x] 대출 기록, 반납일
- [ ] 반납일 알림 (앱 출시 때)
- [ ] 타 사용자 기록은 아직 목업
- [ ] 지역별 강세 장르 실데이터
- [ ] 정보나루 응답 필드 매핑(`toBook`) 실제 응답으로 검증
