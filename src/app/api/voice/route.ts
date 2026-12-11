import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

const VoiceRequestSchema = z.object({
  text: z.string().min(1).max(240),
  locale: z.enum(["ko", "en"]).default("ko"),
});

/**
 * High-quality Voice Note API (ElevenLabs Multilingual v2 when configured).
 * Per our blind-audit guardrails: NEVER falls back to robotic browser SpeechSynthesis.
 * If TTS credentials are absent or upstream fails, returns { available: false }
 * so the UI stays graceful and interruption-free.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = VoiceRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ available: false, reason: "INVALID_TEXT" }, { status: 400 });
    }

    const apiKey = process.env.ELEVENLABS_API_KEY;
    const voiceId = process.env.ELEVENLABS_VOICE_ID || "EXAVITQu4vr4xnSDxMaL"; // Sarah (warm natural female)

    if (!apiKey) {
      return NextResponse.json({
        available: false,
        reason: "TTS_NOT_CONFIGURED",
      });
    }

    const upstream = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: parsed.data.text,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.48,
            similarity_boost: 0.78,
            style: 0.25,
            use_speaker_boost: true,
          },
        }),
      }
    );

    if (!upstream.ok) {
      return NextResponse.json({
        available: false,
        reason: "UPSTREAM_TTS_ERROR",
      });
    }

    const arrayBuffer = await upstream.arrayBuffer();
    const audioBase64 = Buffer.from(arrayBuffer).toString("base64");

    return NextResponse.json({
      available: true,
      audioDataUrl: `data:audio/mpeg;base64,${audioBase64}`,
    });
  } catch {
    return NextResponse.json({
      available: false,
      reason: "VOICE_FALLBACK",
    });
  }
}
