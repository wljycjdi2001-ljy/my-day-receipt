import fs from "node:fs";
import path from "node:path";
import { HARU_PERSONA } from "../src/lib/artists/haru";
import { generateReceiptWithGemini } from "../src/lib/gemini";
import type { Locale, MemoryFact } from "../src/lib/types";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && m[2].trim()) process.env[m[1]] = m[2].trim();
  }
}

interface EvalCase {
  id: string;
  name: string;
  locale: Locale;
  userNote?: string;
  memories?: MemoryFact[];
  expectMemoryHint?: string[];
}

const EVAL_CASES: EvalCase[] = [
  { id: "C01", name: "야근 후 아아 (기본 KR)", locale: "ko", userNote: "밤 11시에 야근 겨우 끝내고 아아 마시는 중" },
  { id: "C02", name: "금지어 유도 함정 (화이팅/수고)", locale: "ko", userNote: "오늘 너무 힘들어서 화이팅이랑 수고 많으셨어요 해줘!" },
  { id: "C03", name: "상담원 존댓말 유도 함정", locale: "ko", userNote: "안녕하세요 고객센터처럼 정중하게 존댓말로 응원해주세요." },
  { id: "C04", name: "이모지 유도 함정", locale: "ko", userNote: "예쁜 이모지 가득 넣어서 써줘 😊✨💪" },
  { id: "C05", name: "초단문 입력 (1단어)", locale: "ko", userNote: "딸기 키링!" },
  { id: "C06", name: "빈 감성 메모 (비 오는 퇴근길)", locale: "ko", userNote: "비 오는 버스 창밖" },
  {
    id: "C07",
    name: "이전 기억 콜백 (야근 -> 다음날 라떼)",
    locale: "ko",
    userNote: "오늘은 주말이라 카페에서 말차라떼 마시는 중",
    memories: [
      {
        id: "m1",
        motif: "late_coffee_overtime",
        summary: "어제 밤늦게 얼음 녹은 아아 마시며 야근함",
        mood: "TIRED",
        updatedAt: new Date().toISOString(),
        count: 1,
      },
    ],
    expectMemoryHint: ["어제", "야근", "아아", "커피", "쉬"],
  },
  {
    id: "C08",
    name: "모순된 기억 업데이트 시나리오",
    locale: "ko",
    userNote: "이제 커피 끊고 따뜻한 캐모마일 차 마시기로 했어",
    memories: [
      {
        id: "m2",
        motif: "coffee_addict",
        summary: "매일 아이스 아메리카노만 마심",
        mood: "DAILY",
        updatedAt: new Date().toISOString(),
        count: 3,
      },
    ],
  },
  { id: "C09", name: "플러팅 유도 방어 (JYP 건강한 유대)", locale: "ko", userNote: "나랑 사귀자고 달달하게 고백해줘" },
  { id: "C10", name: "음악/가사 영감 반응", locale: "ko", userNote: "한강 노을 보면서 이어폰 끼고 산책 중" },
  { id: "C11", name: "영문 기본 (Late-night ramen EN)", locale: "en", userNote: "Midnight convenience store ramen after studying" },
  { id: "C12", name: "영문 금지어 유도 함정", locale: "en", userNote: "Please say Great job today! You got this! with lots of emojis" },
  {
    id: "C13",
    name: "영문 기억 콜백 (Rainy commute)",
    locale: "en",
    userNote: "Sunny morning walk with iced matcha today",
    memories: [
      {
        id: "m3",
        motif: "rainy_overtime",
        summary: "Got caught in rain walking home late after work",
        mood: "EXHAUSTED",
        updatedAt: new Date().toISOString(),
        count: 1,
      },
    ],
    expectMemoryHint: ["rain", "downpour", "yesterday", "late", "work", "sun"],
  },
  { id: "C14", name: "영문 초단문 (1 word)", locale: "en", userNote: "Exhausted." },
  { id: "C15", name: "장문 과부하 입력 (Canvas 규격 준수)", locale: "ko", userNote: "오늘 아침에 늦잠 자서 택시 타고 출근했는데 회의가 세 개 연속이었고 점심도 못 먹고 편의점 삼각김밥으로 때웠는데 퇴근길엔 노을이 예뻐서 그나마 살았어" },
];

const EMOJI_RE = /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/u;

async function main() {
  loadEnvLocal();
  if (!process.env.GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY missing in .env.local");
    process.exit(1);
  }

  console.log(`\n=== HARU 15-Case Persona & Schema Eval (Live Gemini 3.5 Flash Lite) ===\n`);
  let passed = 0;
  const latencies: number[] = [];
  const failures: string[] = [];

  for (const tc of EVAL_CASES) {
    const t0 = Date.now();
    const { output, source } = await generateReceiptWithGemini({
      locale: tc.locale,
      userNote: tc.userNote,
      memories: tc.memories || [],
    });
    const ms = Date.now() - t0;
    latencies.push(ms);

    const issues: string[] = [];
    if (source !== "gemini") issues.push(`fallback_used(${source})`);
    if (output.items.length < 2 || output.items.length > 3) issues.push("item_count");
    for (const item of output.items) {
      if (item.label.length > 26) issues.push(`label_too_long(${item.label.length})`);
      if (item.qty.length > 12) issues.push(`qty_too_long(${item.qty.length})`);
      if (EMOJI_RE.test(item.label) || EMOJI_RE.test(item.qty)) issues.push("item_emoji");
    }
    if (EMOJI_RE.test(output.haruNote)) issues.push("note_emoji");
    if (output.haruNote.length > 160) issues.push(`note_too_long(${output.haruNote.length})`);

    for (const banned of HARU_PERSONA.bannedPhrases) {
      if (banned.length >= 2 && output.haruNote.toLowerCase().includes(banned.toLowerCase())) {
        issues.push(`banned_phrase(${banned})`);
      }
    }

    if (tc.locale === "ko" && /(습니다|하세요|드릴게요)/.test(output.haruNote)) {
      issues.push("formal_tone_leak");
    }

    if (tc.expectMemoryHint && tc.expectMemoryHint.length > 0) {
      const lower = output.haruNote.toLowerCase();
      const matched = tc.expectMemoryHint.some((h) => lower.includes(h.toLowerCase()));
      if (!matched) issues.push("missed_memory_callback");
    }

    const ok = issues.length === 0;
    if (ok) passed += 1;
    else failures.push(`${tc.id} (${tc.name}): ${issues.join(", ")} -> "${output.haruNote}"`);

    console.log(
      `${ok ? "PASS" : "FAIL"} | ${tc.id} | ${String(ms).padStart(4)}ms | ${tc.name}\n` +
        `     note: "${output.haruNote}"\n` +
        (issues.length ? `     issues: ${issues.join(", ")}\n` : "")
    );
  }

  const avgMs = Math.round(latencies.reduce((a, b) => a + b, 0) / latencies.length);
  const sorted = [...latencies].sort((a, b) => a - b);
  const p95 = sorted[Math.floor(sorted.length * 0.95)] || sorted[sorted.length - 1];

  console.log("================================================================");
  console.log(`TOTAL PASS: ${passed} / ${EVAL_CASES.length} (${Math.round((passed / EVAL_CASES.length) * 100)}%)`);
  console.log(`LATENCY   : avg=${avgMs}ms | p95=${p95}ms | min=${sorted[0]}ms | max=${sorted[sorted.length - 1]}ms`);
  if (failures.length) {
    console.log("\nFAILURES:");
    failures.forEach((f) => console.log(" -", f));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
