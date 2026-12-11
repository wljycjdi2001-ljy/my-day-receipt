import { GoogleGenAI } from "@google/genai";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { pcmToWav } from "@/lib/audio-wav";

export const maxDuration = 30;

const VoiceRequestSchema = z.object({
  text: z.string().min(1).max(240),
  locale: z.enum(["ko", "en"]).default("ko"),
});

// In-memory LRU-style audio cache (avoids burning TTS RPM on repeat playback)
const voiceCache = new Map<string, string>();
const MAX_CACHE_ENTRIES = 40;

function rememberAudio(key: string, dataUrl: string) {
  if (voiceCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = voiceCache.keys().next().value;
    if (oldestKey) voiceCache.delete(oldestKey);
  }
  voiceCache.set(key, dataUrl);
}

async function synthesizeWithGemini(
  text: string,
  locale: "ko" | "en"
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const ai = new GoogleGenAI({ apiKey });
  const voiceName = process.env.GEMINI_VOICE_NAME || "Aoede";
  const stylePrefix =
    locale === "ko"
      ? "22세 쿨하고 따뜻한 여성 인디 싱어송라이터가 친한 친구에게 새벽 작업실에서 편하게 반말로 말하듯, 아나운서 톤 없이 자연스럽게 말해줘: "
      : "Speak naturally like a cool, warm 22-year-old female indie singer-songwriter leaving a late-night voice note for a close friend: ";

  const timeoutPromise = new Promise<null>((resolve) =>
    setTimeout(() => resolve(null), 15000)
  );

  const synthPromise = (async () => {
    const res = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: `${stylePrefix}${text}`,
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });
    const part = res.candidates?.[0]?.content?.parts?.[0];
    const data = part?.inlineData?.data;
    const mime = part?.inlineData?.mimeType || "";
    if (!data) return null;
    const raw = Buffer.from(data, "base64");
    const wav = mime.includes("wav") ? raw : pcmToWav(raw, 24000);
    return `data:audio/wav;base64,${wav.toString("base64")}`;
  })().catch((err) => {
    console.warn("[api/voice] Gemini TTS failed, trying failover:", err?.message || err);
    return null;
  });

  return Promise.race([synthPromise, timeoutPromise]);
}

async function synthesizeWithElevenLabs(text: string): Promise<string | null> {
  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) return null;

  // ElevenLabs voice IDs are ~20 alphanumeric chars; if user put "Aoede" in ELEVENLABS_VOICE_ID,
  // fall back safely to ElevenLabs premade female voice Sarah.
  const rawId = (process.env.ELEVENLABS_VOICE_ID || "").trim();
  const voiceId = rawId.length >= 15 ? rawId : "EXAVITQu4vr4xnSDxMaL";

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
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
          text,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.48,
            similarity_boost: 0.78,
            style: 0.25,
            use_speaker_boost: true,
          },
        }),
        signal: controller.signal,
      }
    );
    clearTimeout(timer);

    if (!upstream.ok) {
      console.warn("[api/voice] ElevenLabs returned HTTP", upstream.status);
      return null;
    }

    const arrayBuffer = await upstream.arrayBuffer();
    const audioBase64 = Buffer.from(arrayBuffer).toString("base64");
    return `data:audio/mpeg;base64,${audioBase64}`;
  } catch (err) {
    console.warn("[api/voice] ElevenLabs failover error:", err);
    return null;
  }
}

/**
 * Dual-provider Voice Note API:
 * 1) Cache hit -> 0ms
 * 2) Primary: Gemini 2.5 Flash TTS (Aoede) with HARU style steering + 44-byte WAV header
 * 3) Failover: ElevenLabs Multilingual v2 (guards against Gemini free-tier RPM)
 * 4) Graceful unavailable -> UI stays crisp text-only (NEVER robotic SpeechSynthesis)
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = VoiceRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { available: false, reason: "INVALID_TEXT" },
        { status: 400 }
      );
    }

    const { text, locale } = parsed.data;
    const cacheKey = `${locale}:${text.trim()}`;
    const cached = voiceCache.get(cacheKey);
    if (cached) {
      return NextResponse.json({
        available: true,
        provider: "cache",
        audioDataUrl: cached,
      });
    }

    const geminiAudio = await synthesizeWithGemini(text, locale);
    if (geminiAudio) {
      rememberAudio(cacheKey, geminiAudio);
      return NextResponse.json({
        available: true,
        provider: "gemini-aoede",
        audioDataUrl: geminiAudio,
      });
    }

    const elevenAudio = await synthesizeWithElevenLabs(text);
    if (elevenAudio) {
      rememberAudio(cacheKey, elevenAudio);
      return NextResponse.json({
        available: true,
        provider: "elevenlabs",
        audioDataUrl: elevenAudio,
      });
    }

    return NextResponse.json({
      available: false,
      reason: "VOICE_UNAVAILABLE_FALLBACK",
    });
  } catch {
    return NextResponse.json({
      available: false,
      reason: "VOICE_FALLBACK",
    });
  }
}
