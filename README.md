# GSEOG LAB — 통합 포털 허브 (`j41945732-a11y.github.io`)

무료 실용 웹앱·게임 16종을 한곳에 모은 모바일 우선 런처 허브입니다.
GitHub Pages User site(`main` 브랜치 루트)로 `https://j41945732-a11y.github.io/` 에 서빙됩니다.

## 구성

| 파일 | 역할 |
| --- | --- |
| `index.html` | 단일 파일 허브 (외부 의존성 0, CSS/JS 인라인) |
| `robots.txt` | 크롤링 허용 + sitemap 위치 |
| `sitemap.xml` | 허브 + 하위 앱 16개 URL |
| `monetization-config.json` | 수익화 설정 기본 템플릿(빈 값) |
| `og-image.png` | OpenGraph/Twitter 1200×630 카드 이미지 |
| `manifest.webmanifest`, `icon.svg` | PWA 메타 |
| `version.json` | 빌드 태그(`2026-12-20b`) |

## 기능

- **런처 UX**: 카테고리 필터(전체/★즐겨찾기/실용 앱/게임/크리에이티브) + 검색 + 즐겨찾기(★) + 최근 실행 기록 — 모두 `localStorage`(`gseog-hub.v1`)에 저장
- **테마 3종**: 낮(day) / 노을(sunset) / 밤(night) — 헤더 버튼으로 전환, 새로고침 후 유지
- **SEO**: title·description·canonical·OpenGraph·Twitter 카드·JSON-LD(WebSite + ItemList 16종)·`robots.txt`·`sitemap.xml`·`?q=` 검색어 프리필
- **수익화 슬롯 & 설정 패널**: 우측 상단 톱니(⚙) 또는 `?admin=1`
  - Google AdSense Publisher ID(`ca-pub-…`) → 상·하단 슬롯에 `<ins class="adsbygoogle">` + 로더 삽입
  - Kakao AdFit Unit ID(상단/하단) → `<ins class="kakao_ad_area">` + `ba.min.js` 로더
  - 쿠팡 파트너스 배너 링크 + 상품 카드 3종 → 상·하단 배너 / 추천 카드 자리에 반영
  - 후원 링크(카카오페이·토스·Buy Me a Coffee) → 하단 후원 버튼 표시
  - **저장 · 즉시 적용** → 브라우저 `localStorage`에 저장되고 슬롯이 바로 바뀜. 비워 둔 슬롯은 기본 추천 카드/CTA로 깔끔하게 유지
  - **내보내기**: `monetization-config.json` 복사·다운로드, `<script>window.HUB_MONETIZATION = {…};</script>` 스니펫 복사
- **영구 적용 방법**: 설정 모달 → 스니펫 복사 → `index.html` 하단의 `window.HUB_MONETIZATION = …` 기본값 블록을 스니펫으로 교체 → 커밋·푸시
- **포트폴리오 공유**: 히어로/하단 버튼 → 외주·앱인토스 문의용 포트폴리오 문구+링크 원터치 복사

## 로컬 확인

```bash
cd repo && python3 -m http.server 8766
# http://127.0.0.1:8766/index.html  (관리자 모드: ?admin=1)
```
