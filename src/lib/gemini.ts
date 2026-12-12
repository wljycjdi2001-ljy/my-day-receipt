import { GoogleGenAI } from "@google/genai";
import { HARU_PERSONA } from "./artists/haru";
import { formatMemoriesForPrompt } from "./memory";
import {
  GeminiReceiptOutputSchema,
  type GeminiReceiptOutput,
  type Locale,
  type MemoryFact,
  type ReceiptRecord,
  type ReplyMessage,
} from "./types";

const EMOJI_REGEX =
  /[\p{Emoji_Presentation}\p{Extended_Pictographic}]/gu;

/**
 * Non-destructive sanitizer:
 * Strips emojis and standalone robotic customer-service closings ONLY.
 * Never blind-deletes single nouns like "화이팅" mid-sentence (which previously
 * chopped "화이팅 같은 뻔한 소리" into broken Korean "같은 뻔한 소리").
 */
const ROBOTIC_CLOSINGS = [
  "오늘도 수고 많으셨어요!",
  "오늘도 수고 많으셨어요.",
  "오늘도 수고 많으셨어요",
  "도움이 필요하시면 언제든 말씀해 주세요.",
  "도움이 필요하시면 언제든 말씀해 주세요",
  "언제든 말씀해 주세요.",
  "Let me know if you need anything!",
  "Let me know if you need anything.",
];

export function sanitizeHaruText(text: string): string {
  let clean = text.replace(EMOJI_REGEX, "").replace(/\s+/g, " ").trim();
  for (const phrase of ROBOTIC_CLOSINGS) {
    if (clean.includes(phrase)) {
      clean = clean.replaceAll(phrase, "").replace(/\s+/g, " ").trim();
    }
  }
  return clean;
}

export function sanitizeReceiptOutput(
  raw: GeminiReceiptOutput
): GeminiReceiptOutput {
  return {
    locationTag: sanitizeHaruText(raw.locationTag).toUpperCase().slice(0, 28) || "TODAY'S SCENE",
    moodTag: sanitizeHaruText(raw.moodTag).toUpperCase().slice(0, 22) || "DAILY MOMENT",
    items: raw.items.slice(0, 3).map((item) => ({
      label: sanitizeHaruText(item.label).slice(0, 26) || "TODAY'S MOMENT",
      qty: sanitizeHaruText(item.qty).slice(0, 12) || "x 1",
    })),
    haruNote: sanitizeHaruText(raw.haruNote).slice(0, 160),
    memorySummary: sanitizeHaruText(raw.memorySummary).slice(0, 48),
    memoryMotif: sanitizeHaruText(raw.memoryMotif).slice(0, 24) || "daily_moment",
    haruDropPs: sanitizeHaruText(raw.haruDropPs).slice(0, 76),
  };
}

const PRIMARY_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const BACKUP_MODEL = process.env.GEMINI_BACKUP_MODEL || "gemini-2.5-flash-lite";

function isRetryableStatus(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  const msg = err instanceof Error ? err.message : String(err);
  return (
    status === 503 ||
    status === 429 ||
    status === 500 ||
    msg.includes("503") ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("high demand")
  );
}

async function generateWithRetryAndFailover<T>(
  runner: (model: string) => Promise<T>
): Promise<{ result: T; modelUsed: string; attempts: number }> {
  const plan = [PRIMARY_MODEL, PRIMARY_MODEL, BACKUP_MODEL];
  let lastErr: unknown;

  for (let i = 0; i < plan.length; i++) {
    const model = plan[i];
    try {
      const result = await runner(model);
      return { result, modelUsed: model, attempts: i + 1 };
    } catch (err) {
      lastErr = err;
      const retryable = isRetryableStatus(err);
      console.warn(
        `[gemini] attempt ${i + 1}/${plan.length} (${model}) failed (retryable=${retryable}):`,
        err instanceof Error ? err.message : err
      );
      if (i < plan.length - 1) {
        // Brief backoff on transient 503/429 before retry or backup model failover
        await new Promise((r) => setTimeout(r, retryable ? 450 : 120));
      }
    }
  }

  throw lastErr;
}

/**
 * Single-pass Gemini Multimodal receipt generator.
 * Image bytes live strictly in memory during the request and are never persisted (Zero-Retention).
 */
export async function generateReceiptWithGemini(params: {
  locale: Locale;
  imageBase64?: string;
  imageMimeType?: string;
  userNote?: string;
  memories: MemoryFact[];
}): Promise<{ output: GeminiReceiptOutput; source: "gemini" | "fallback" }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      output: sanitizeReceiptOutput(
        buildSmartFallbackReceipt(params.locale, params.userNote, params.memories)
      ),
      source: "fallback",
    };
  }

  const ai = new GoogleGenAI({ apiKey });
  const memoryBlock = formatMemoriesForPrompt(params.memories);

  const userPrompt =
    params.locale === "ko"
      ? `사용자가 방금 보낸 일상 사진(또는 메모)을 보고 감열지 'MY DAY RECEIPT' JSON을 생성해 줘.
[사용자 한 줄 메모]: ${params.userNote?.trim() || "(메모 없음 — 사진 속 디테일에 집중)"}
[이전 기억 (자연스럽게 최대 1개만 슬쩍 이어줘, 없으면 무시)]:
${memoryBlock}

[중요 제약]
- locationTag는 반드시 '사용자의 장소/분위기'를 적어. HARU의 장소(SEONGSU STUDIO 등)를 절대 적지 마.
- 사진에 사람이 보이지 않는데 "바르게 앉아 있던"처럼 없는 사람의 모습이나 자세를 절대 지어내지 마. 실제로 보이는 사물과 사용자가 쓴 메모만 근거로 말해.
- 금지어("화이팅", "수고 많으셨어요" 등)를 직접 쓰거나 인용하지 마.

반드시 아래 JSON 스키마만 출력해:
{
  "locationTag": "사용자의 짧은 영문 장소/분위기 태그 (예: STUDY DESK, LATE CAFE, 20자 이내, SEONGSU STUDIO 금지)",
  "moodTag": "짧은 영문 무드 태그 (예: SOFT PAUSE, QUIET GRIND, 18자 이내)",
  "items": [
    { "label": "사진/순간을 위트 있게 표현한 항목 1 (22자 이내, 이모지 금지)", "qty": "x 1 또는 +80% 등 (10자 이내)" },
    { "label": "항목 2", "qty": "수치/상태" },
    { "label": "항목 3", "qty": "수치/상태" }
  ],
  "haruNote": "HARU의 쿨하고 다정한 2~3문장 코멘트 (130자 이내, 이모지/금지어 금지, 없는 인물·자세 환각 금지)",
  "memorySummary": "다음에 기억해 둘 사실 기반 에피소드 1줄 (실제 보인 사물·메모만 기록, 40자 이내)",
  "memoryMotif": "영문 스네이크케이스 주제 키워드 (예: cs_study, purple_hourglass)",
  "haruDropPs": "P.S. 로 시작하는 HARU의 짧은 한 줄 추신 (65자 이내)"
}`
      : `Look at the everyday photo (or memo) the fan just shared and generate a thermal 'MY DAY RECEIPT' JSON.
[Fan 1-line memo]: ${params.userNote?.trim() || "(No memo — focus closely on details inside the photo)"}
[Past episodic memories (weave at most ONE naturally if relevant, never list them)]:
${memoryBlock}

[Strict Rules]
- locationTag must describe the FAN'S place/vibe—NEVER put "SEONGSU STUDIO" (that is HARU's place).
- NEVER invent people, facial expressions, or postures that aren't visible in the photo. React strictly to visible objects and the fan's memo.
- Never use or quote banned clichés ("Great job today!", "You got this!").

Output STRICTLY valid JSON matching this exact shape:
{
  "locationTag": "Fan's short uppercase place/vibe tag (<= 22 chars, never SEONGSU STUDIO)",
  "moodTag": "Short uppercase mood tag (<= 18 chars)",
  "items": [
    { "label": "Witty receipt item 1 (<= 22 chars, no emojis)", "qty": "x 1 or +80% (<= 10 chars)" },
    { "label": "Item 2", "qty": "qty/status" },
    { "label": "Item 3", "qty": "qty/status" }
  ],
  "haruNote": "HARU's warm, witty 2-3 sentence note (<= 145 chars, zero emojis/banned phrases, zero hallucinated details)",
  "memorySummary": "Concise factual 1-line episode (only visible objects/memo, <= 44 chars)",
  "memoryMotif": "snake_case_topic (<= 22 chars)",
  "haruDropPs": "Short 1-line P.S. starting with 'P.S. ' (<= 70 chars)"
}`;

  const parts: Array<
    | { text: string }
    | { inlineData: { data: string; mimeType: string } }
  > = [];

  if (params.imageBase64 && params.imageMimeType) {
    parts.push({
      inlineData: {
        data: params.imageBase64,
        mimeType: params.imageMimeType,
      },
    });
  }
  parts.push({ text: userPrompt });

  try {
    const { result: validated } = await generateWithRetryAndFailover(async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts }],
        config: {
          systemInstruction: HARU_PERSONA.systemPrompt[params.locale],
          responseMimeType: "application/json",
          temperature: 0.85,
        },
      });
      const rawText = response.text?.trim() || "";
      const parsed = JSON.parse(rawText);
      return GeminiReceiptOutputSchema.parse(parsed);
    });

    return {
      output: sanitizeReceiptOutput(validated),
      source: "gemini",
    };
  } catch (err) {
    console.error("[gemini] receipt generation fallback:", err);
    return {
      output: sanitizeReceiptOutput(
        buildSmartFallbackReceipt(params.locale, params.userNote, params.memories)
      ),
      source: "fallback",
    };
  }
}

export async function generateMiniReplyWithGemini(params: {
  locale: Locale;
  receipt: ReceiptRecord;
  history: ReplyMessage[];
  userMessage: string;
  memories: MemoryFact[];
}): Promise<{ reply: string; source: "gemini" | "fallback" }> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      reply: buildSmartFallbackReply(params.locale, params.userMessage, params.receipt),
      source: "fallback",
    };
  }

  const ai = new GoogleGenAI({ apiKey });
  // Deduplicate if the caller already appended the latest userMessage into history
  const priorHistory =
    params.history.length > 0 &&
    params.history[params.history.length - 1].sender === "user" &&
    params.history[params.history.length - 1].text === params.userMessage
      ? params.history.slice(0, -1)
      : params.history;

  const historyLines = priorHistory
    .map((m) => `${m.sender === "user" ? "Fan" : "HARU"}: ${m.text}`)
    .join("\n");

  const prompt =
    params.locale === "ko"
      ? `방금 함께 인쇄한 영수증 밑에서 짧게 이어지는 찐친 티키타카 답장이야.
[영수증 항목]: ${params.receipt.items.map((i) => `${i.label} (${i.qty})`).join(", ")}
[내 영수증 코멘트]: ${params.receipt.haruNote}
[이전 대화]:
${historyLines || "(첫 답장)"}
[방금 팬이 보낸 말]: ${params.userMessage}

[중요 규칙]
- 방금 팬이 한 말에 자연스럽게 호응해서 1~2문장(80자 이내)으로만 답해.
- 매번 억지로 "작업실", "곡 쓸 때", "보러 갈게" 같은 뜬금없는 설정이나 약속을 끼워 넣지 마.
- 팬이 "화이팅" 같은 말을 써도 굳이 훈계하거나 단어를 인용해서 비꼬지 말고, 다정하고 쿨하게 받아쳐 줘.
- 금지어("화이팅", "수고 많으셨어요" 등)·이모지·존댓말 절대 금지. 완성된 자연스러운 문장만 출력.`
      : `Short natural reply right underneath the receipt you just printed together.
[Receipt items]: ${params.receipt.items.map((i) => `${i.label} (${i.qty})`).join(", ")}
[Your receipt note]: ${params.receipt.haruNote}
[Prior thread]:
${historyLines || "(First reply)"}
[Fan just said]: ${params.userMessage}

[Rules]
- Respond directly and naturally to what the fan just said in 1-2 short sentences (<= 100 chars).
- Do NOT force studio/songwriting clichés or awkward promises into every reply.
- Zero emojis, zero banned phrases, zero lecturing. Plain natural text only.`;

  try {
    const { result: rawText } = await generateWithRetryAndFailover(async (model) => {
      const response = await ai.models.generateContent({
        model,
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        config: {
          systemInstruction: HARU_PERSONA.systemPrompt[params.locale],
          temperature: 0.85,
        },
      });
      return response.text || "";
    });
    const text = sanitizeHaruText(rawText);
    if (!text) throw new Error("Empty reply");
    return { reply: text.slice(0, 140), source: "gemini" };
  } catch {
    return {
      reply: buildSmartFallbackReply(params.locale, params.userMessage, params.receipt),
      source: "fallback",
    };
  }
}

function buildSmartFallbackReceipt(
  locale: Locale,
  userNote?: string,
  memories: MemoryFact[] = []
): GeminiReceiptOutput {
  const memo = userNote?.trim() || "";
  const prevMem = memories[0];

  if (locale === "en") {
    const note = prevMem
      ? `Still remembering your last moment—and now this. ${memo ? `"${memo}"` : "This quiet frame"} feels like a song interlude. Save a breath for yourself tonight.`
      : `Caught this frame right as I stepped out of the booth. ${memo ? `"${memo}"` : "Today looked quietly intense."} Can I borrow this mood for track three?`;

    return {
      locationTag: "TODAY'S FRAME",
      moodTag: "QUIET PULSE",
      items: [
        { label: memo ? memo.slice(0, 22).toUpperCase() : "UNFILTERED DAILY FRAME", qty: "x 1" },
        { label: "TINY DETAIL CAUGHT", qty: "100%" },
        { label: "STUDIO INSPIRATION", qty: "+1 LINE" },
      ],
      haruNote: note.slice(0, 155),
      memorySummary: memo ? memo.slice(0, 44) : "Shared a quiet everyday photo with HARU",
      memoryMotif: memo ? "daily_memo_snap" : "daily_photo_frame",
      haruDropPs: "P.S. That scene you sent earlier is still stuck in my head.",
    };
  }

  const note = prevMem
    ? `아까 기억 아직 남아 있는데, 오늘 이 장면도 꽤 좋네. ${memo ? `"${memo}"라니` : "사진 속 분위기 보니까"} 내 다음 곡 브릿지 첫 줄로 써도 되겠다. 오늘은 좀 천천히 쉬어.`
    : `부스에서 잠깐 나오자마자 네 사진 봤어. ${memo ? `"${memo}"라니` : "사소한 장면인데 묘하게 분위기 있네."} 이 느낌 메모장에 적어둘게, 오늘 하루 버티느라 고생했어.`;

  return {
    locationTag: "TODAY'S SCENE",
    moodTag: "SOFT PAUSE",
    items: [
      { label: memo ? memo.slice(0, 20) : "오늘의 무보정 한 컷", qty: "x 1" },
      { label: "하루가 포착한 디테일", qty: "100%" },
      { label: "다음 가사 영감 적립", qty: "+1 LINE" },
    ],
    haruNote: note.slice(0, 155),
    memorySummary: memo ? memo.slice(0, 42) : "하루에게 오늘의 일상 사진 한 장을 공유함",
    memoryMotif: memo ? "daily_memo_snap" : "daily_photo_frame",
    haruDropPs: "P.S. 아까 네가 보낸 장면이 계속 떠올라서 기타 코드 하나 새로 잡았어.",
  };
}

function buildSmartFallbackReply(
  locale: Locale,
  userMessage: string,
  receipt: ReceiptRecord
): string {
  const lower = userMessage.toLowerCase();
  if (locale === "en") {
    if (lower.includes("rain") || lower.includes("비")) {
      return "Rain just started tapping on the studio window here too. Grab something warm before heading in.";
    }
    if (lower.includes("tired") || lower.includes("work") || lower.includes("sleep")) {
      return "Close every tab after this message. My studio lights are going off in ten minutes too—let's both call it a night.";
    }
    return `Heard you. Keeping this right next to receipt #${String(receipt.serialNo).padStart(3, "0")} in my head—tell me how tomorrow looks too.`;
  }

  if (lower.includes("비") || lower.includes("우산")) {
    return "어, 여기도 작업실 창문에 빗소리 나기 시작했어. 우산 없으면 편의점 들러서 따뜻한 거라도 하나 손에 쥐고 가.";
  }
  if (lower.includes("피곤") || lower.includes("야근") || lower.includes("힘들") || lower.includes("졸")) {
    return "이 답장만 읽고 진짜 핸드폰 내려놔. 나도 딱 십 분 뒤에 연습실 불 끌 거니까, 오늘은 같이 일찍 쉬자.";
  }
  if (lower.includes("노래") || lower.includes("무대") || lower.includes("앨범") || lower.includes("티켓")) {
    return "진짜 기대해 줘. 오늘 녹음한 2절 파트, 쇼케이스 때 네가 제일 먼저 알아채 줄 것 같아.";
  }
  return `알겠어, #${String(receipt.serialNo).padStart(3, "0")} 영수증 옆에 오늘 얘기 같이 접어둘게. 내일도 아무 장면이나 하나 던져줘.`;
}
