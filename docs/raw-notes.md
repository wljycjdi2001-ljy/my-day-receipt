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
