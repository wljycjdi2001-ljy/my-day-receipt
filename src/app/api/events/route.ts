import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getOrCreateGuestSession } from "@/lib/session";

const EventSchema = z.object({
  event: z.enum([
    "visit",
    "haru_drop_voice_play",
    "sample_click",
    "photo_upload",
    "receipt_printed",
    "reply_sent",
    "share_card_exported",
    "keepsake_unlocked",
    "pod_preview_click",
  ]),
  locale: z.enum(["ko", "en"]).optional(),
  meta: z.record(z.union([z.string(), z.number(), z.boolean()])).optional(),
});

/**
 * Lightweight funnel telemetry endpoint.
 * Persists to Supabase `user_events` table when configured, and always emits
 * structured JSON logs readable in Vercel Function Logs for Day 5-6 real-user analysis.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = EventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const { sessionId } = await getOrCreateGuestSession();
    const record = {
      session_id: sessionId,
      event_name: parsed.data.event,
      locale: parsed.data.locale || "ko",
      meta: parsed.data.meta || {},
      created_at: new Date().toISOString(),
    };

    // Always emit structured log for Vercel Runtime Logs (zero external dependency fallback)
    console.info("[funnel_event]", JSON.stringify(record));

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (supabaseUrl && serviceKey) {
      await fetch(`${supabaseUrl}/rest/v1/user_events`, {
        method: "POST",
        headers: {
          apikey: serviceKey,
          Authorization: `Bearer ${serviceKey}`,
          "Content-Type": "application/json",
          Prefer: "return=minimal",
        },
        body: JSON.stringify(record),
      }).catch((err) => {
        console.warn("[api/events] supabase insert skipped:", err);
      });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
