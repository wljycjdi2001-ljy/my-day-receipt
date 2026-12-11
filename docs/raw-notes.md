# Raw Working Notes (`MY DAY RECEIPT`)

> 작업 중 발생하는 에러 로그, 실험 결과, 아이디어, "왜 안 되지?"를 형식 없이 날것 그대로 기록하는 1차 트랙.
> 유의미한 항목만 선별해 `docs/engineering-log.md`의 4단 템플릿으로 승격한다.

## 2026-12-11 (Day 1)
- 환경 점검: macOS arm64. `git`, `gh`, `python3`, `micromamba`, `uv`는 `/Users/maseeun/.local/bin`에 존재하나 `node`/`npm`/`brew` 미설치 확인.
- 원격 레포 확정: `https://github.com/wljycjdi2001-ljy/my-day-receipt.git`
- IP 확정: `HARU` (22세 여성 싱어송라이터, `[FIRST TAKE]` 데뷔 준비, JYP형 진정성/성장/건강한 유대감, KR/EN).
- Day 1 2시간 PoC 목표:
  1. HARU 보이스 자연스러움 귀 검증 (동적 TTS vs 사전 큐레이션 보이스 풀 Go/Kill 결정)
  2. iOS Safari / 모바일 기준 60fps 감열지 프린팅 애니메이션 + HTML5 2D Canvas `1080×1920` 한글/영문 공유 카드 렌더링 검증
- Node.js v22.14.0 로컬(`/Users/maseeun/.local/bin`) 설치 완료, `gh` CLI 로그인(`wljycjdi2001-ljy`) 확인.
- Day 1 코어 구현 완료 (`tsc --noEmit` + `next build` 통과, First Load JS 158 kB).
- 390×844 모바일 브라우저 QA 결과 (34개 요청 중 HTTP 오류 0건, 콘솔 에러 0건):
  - 2클릭(`샘플 1` → `샘플 2`)으로 `1/3 → 2/3 → 3/3` 기념품 해금·미니 답장·한영 전환 통과.
  - 발견 후 즉시 수정한 소소한 UI 이슈 3건(기록 승격 대상 제외): `HARU-FIRST3` 390px 줄바꿈(`whitespace-nowrap`), EN placeholder 잘림 단축, 한영 전환 시 샘플 `P.S.` 미번역(`haruDropPsByLocale` 추가).
- 미해결 / 다음 검증 과제:
  - `.env.local`에 `GEMINI_API_KEY` 미연결 상태 → 실제 사진 Vision 지연시간 실측 및 15-Case Eval 미실행.
  - TTS(`ELEVENLABS_API_KEY`) 귀 검증 미완료 → 동적 TTS vs 사전 큐레이션 보이스 풀 최종 Go/Kill 결정 필요.
  - 실제 iPhone Safari / Android 실기기에서 `9:16` Canvas 한글 폰트 렌더링 및 `Web Share API` 테스트 필요.
  - Git 커밋 작성자 이메일이 `.local` 자동값으로 설정되어 있어 GitHub 푸시 전 `user.name`/`user.email` 정리 필요.
