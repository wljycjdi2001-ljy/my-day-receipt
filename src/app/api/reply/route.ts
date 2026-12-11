import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { generateMiniReplyWithGemini } from "@/lib/gemini";
import type { MemoryFact, ReceiptRecord, ReplyMessage } from "@/lib/types";

const ReplyRequestSchema = z.object({
  locale: z.enum(["ko", "en"]).default("ko"),
  userMessage: z.string().min(1).max(160),
  receipt: z.any(),
  history: z
    .array(
      z.object({
        id: z.string(),
        sender: z.enum(["user", "haru"]),
        text: z.string(),
        createdAt: z.string(),
      })
    )
    .max(6)
    .default([]),
  memories: z.array(z.any()).max(12).default([]),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = ReplyRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "INVALID_REQUEST" }, { status: 400 });
    }

    const { locale, userMessage, receipt, history, memories } = parsed.data;
    const { reply, source } = await generateMiniReplyWithGemini({
      locale,
      receipt: receipt as ReceiptRecord,
      history: history as ReplyMessage[],
      userMessage,
      memories: memories as MemoryFact[],
    });

    return NextResponse.json({
      reply: {
        id: `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        sender: "haru" as const,
        text: reply,
        createdAt: new Date().toISOString(),
      },
      source,
    });
  } catch (err) {
    console.error("[api/reply] error:", err);
    return NextResponse.json({ error: "INTERNAL_ERROR" }, { status: 500 });
  }
}
