import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { HARU_PERSONA } from "@/lib/artists/haru";
import { generateReceiptWithGemini } from "@/lib/gemini";
import { mergeMemoryFact } from "@/lib/memory";
import {
  attachGuestCookie,
  checkAndConsumeRateLimit,
  getOrCreateGuestSession,
} from "@/lib/session";
import type { MemoryFact, ReceiptRecord } from "@/lib/types";

export const maxDuration = 30;

const RequestSchema = z.object({
  locale: z.enum(["ko", "en"]).default("ko"),
  sampleId: z.enum(["sample_coffee", "sample_ticket"]).optional(),
  imageBase64: z.string().max(4_500_000).optional(),
  imageMimeType: z
    .enum(["image/jpeg", "image/png", "image/webp"])
    .optional(),
  userNote: z.string().max(120).optional(),
  clientTimeLabel: z.string().max(32).optional(),
  serialNo: z.number().int().min(1).max(9999).default(1),
  memories: z
    .array(
      z.object({
        id: z.string(),
        motif: z.string(),
        summary: z.string(),
        mood: z.string(),
        updatedAt: z.string(),
        count: z.number(),
      })
    )
    .max(12)
    .default([]),
});

function formatTimeLabel(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh24 = date.getHours();
  const ampm = hh24 >= 12 ? "PM" : "AM";
  const hh12 = String(hh24 % 12 || 12).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${yyyy}.${mm}.${dd} ${hh12}:${min} ${ampm}`;
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();

  try {
    const body = await req.json();
    const parsed = RequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "INVALID_REQUEST", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const {
      locale,
      sampleId,
      imageBase64,
      imageMimeType,
      userNote,
      clientTimeLabel,
      serialNo,
      memories,
    } = parsed.data;
    const resolvedTimeLabel = clientTimeLabel?.trim() || formatTimeLabel();

    if (!sampleId && !imageBase64 && !userNote?.trim()) {
      return NextResponse.json(
        { error: "PHOTO_OR_NOTE_REQUIRED" },
        { status: 400 }
      );
    }

    const { sessionId, cookieValue } = await getOrCreateGuestSession();
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    const limit = checkAndConsumeRateLimit(sessionId, ip, Boolean(sampleId));

    if (!limit.allowed) {
      return NextResponse.json(
        {
          error: "RATE_LIMITED",
          message:
            locale === "ko"
              ? "오늘은 영수증 용지를 다 썼어! 내일 다시 인쇄하자."
              : "We ran out of receipt paper for today! Let's print again tomorrow.",
        },
        { status: 429 }
      );
    }

    let receipt: ReceiptRecord;
    let updatedMemories: MemoryFact[];
    let haruDropPs: string;
    let haruDropPsByLocale: { ko: string; en: string } | undefined;

    if (sampleId) {
      const sample = HARU_PERSONA.samples.find((s) => s.id === sampleId);
      if (!sample) {
        return NextResponse.json({ error: "UNKNOWN_SAMPLE" }, { status: 400 });
      }

      const hasCoffeeMemory = memories.some(
        (m) => m.motif === "late_coffee_overtime"
      );
      const noteText =
        sample.id === "sample_ticket" && hasCoffeeMemory
          ? sample.haruNoteWithMemory[locale]
          : sample.haruNote[locale];

      receipt = {
        id: `rcpt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        serialNo,
        kind: sample.kind,
        locale,
        artistId: HARU_PERSONA.id,
        createdAt: new Date().toISOString(),
        timeLabel: resolvedTimeLabel,
        locationTag: sample.locationTag[locale],
        moodTag: sample.moodTag[locale],
        items: sample.items[locale],
        haruNote: noteText,
        userNote: sample.userMemo[locale],
        sampleId: sample.id,
        voiceUrl: sample.cachedVoiceUrl?.[locale] || null,
        voiceDurationSec: sample.voiceDurationSec,
        replies: [],
        latencyMs: Date.now() - startedAt,
        source: "sample",
      };

      updatedMemories = mergeMemoryFact(memories, {
        motif: sample.memoryMotif,
        summary: sample.memorySummary[locale],
        mood: sample.moodTag[locale],
      });
      haruDropPs = sample.haruDropPs[locale];
      haruDropPsByLocale = sample.haruDropPs;
    } else {
      // Zero-Retention: imageBase64 lives strictly in function scope and is never persisted
      const { output, source } = await generateReceiptWithGemini({
        locale,
        imageBase64,
        imageMimeType,
        userNote,
        memories,
      });

      receipt = {
        id: `rcpt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        serialNo,
        kind: "daily",
        locale,
        artistId: HARU_PERSONA.id,
        createdAt: new Date().toISOString(),
        timeLabel: resolvedTimeLabel,
        locationTag: output.locationTag,
        moodTag: output.moodTag,
        items: output.items,
        haruNote: output.haruNote,
        userNote: userNote?.trim() || undefined,
        voiceDurationSec: 6,
        replies: [],
        latencyMs: Date.now() - startedAt,
        source,
      };

      updatedMemories = mergeMemoryFact(memories, {
        motif: output.memoryMotif,
        summary: output.memorySummary,
        mood: output.moodTag,
      });
      haruDropPs = output.haruDropPs;
    }

    const res = NextResponse.json({
      receipt,
      memories: updatedMemories,
      haruDropPs,
      haruDropPsByLocale,
      remainingQuota: limit.remaining,
    });
    attachGuestCookie(res.headers, cookieValue);
    return res;
  } catch (err) {
    console.error("[api/receipt] error:", err);
    return NextResponse.json(
      { error: "INTERNAL_ERROR" },
      { status: 500 }
    );
  }
}
