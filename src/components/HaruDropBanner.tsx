"use client";

import React, { useRef, useState } from "react";
import { ChevronDown, ChevronUp, Loader2, Play, Radio, Square } from "lucide-react";
import type { ArtistDropPreset } from "@/lib/artists/haru";
import { unlockAudioOnGesture } from "@/lib/sound";
import type { Locale } from "@/lib/types";

interface HaruDropBannerProps {
  drop: ArtistDropPreset;
  locale: Locale;
  personalizedPs: string | null;
}

export function HaruDropBanner({
  drop,
  locale,
  personalizedPs,
}: HaruDropBannerProps) {
  const [expanded, setExpanded] = useState(true);
  const [voiceState, setVoiceState] = useState<
    "idle" | "loading" | "playing" | "unavailable"
  >("idle");
  const [cachedUrl, setCachedUrl] = useState<string | null>(
    drop.cachedVoiceUrl?.[locale] || null
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);

  async function handleVoiceToggle() {
    unlockAudioOnGesture();
    if (voiceState === "playing" && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setVoiceState("idle");
      return;
    }

    const staticUrl = drop.cachedVoiceUrl?.[locale] || cachedUrl;
    if (staticUrl) {
      playUrl(staticUrl);
      return;
    }

    setVoiceState("loading");
    try {
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: drop.voiceScript[locale], locale }),
      });
      const data = await res.json();
      if (data.available && data.audioDataUrl) {
        setCachedUrl(data.audioDataUrl);
        playUrl(data.audioDataUrl);
      } else {
        setVoiceState("unavailable");
      }
    } catch {
      setVoiceState("unavailable");
    }
  }

  function playUrl(url: string) {
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => setVoiceState("idle");
    audio.onerror = () => setVoiceState("unavailable");
    setVoiceState("playing");
    void audio.play().catch(() => setVoiceState("unavailable"));
  }

  const psText = personalizedPs || drop.defaultPs[locale];

  return (
    <section className="rounded-2xl border border-white/10 bg-gradient-to-b from-studio-800/95 to-studio-900 p-4 shadow-lg">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-full border border-accent-amber/40 bg-studio-950 font-mono text-xs font-bold text-paper-50">
            H
            <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-studio-900 bg-emerald-400" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-semibold tracking-wider text-paper-50">
                HARU&apos;S DROP
              </span>
              <span className="rounded-full bg-accent-amber/20 px-1.5 py-0.5 font-mono text-[9px] text-accent-amber">
                1/3 AUTO
              </span>
            </div>
            <p className="font-mono text-[10px] text-ink-300">
              {drop.timeRangeLabel[locale]}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="rounded-lg p-1.5 text-ink-300 transition hover:bg-white/5 hover:text-paper-50"
          aria-label="Toggle HARU drop"
        >
          {expanded ? (
            <ChevronUp className="h-4 w-4" />
          ) : (
            <ChevronDown className="h-4 w-4" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="mt-3.5">
          {/* Mini Thermal Slip Preview */}
          <div className="rounded-xl border border-paper-300/20 bg-paper-50/95 px-3.5 py-3 text-ink-900">
            <div className="mb-2 flex items-center justify-between border-b border-dashed border-paper-300 pb-1.5 font-mono text-[10px] text-ink-500">
              <span>{drop.locationTag[locale]}</span>
              <span>{drop.moodTag[locale]}</span>
            </div>

            <ul className="space-y-1 text-xs">
              {drop.items[locale].map((item, i) => (
                <li key={i} className="flex items-center justify-between gap-2">
                  <span className="font-medium text-ink-900">{item.label}</span>
                  <span className="font-mono text-[11px] font-semibold text-accent-amber">
                    {item.qty}
                  </span>
                </li>
              ))}
            </ul>

            <p className="mt-2.5 border-t border-dashed border-paper-300 pt-2 font-hand text-[13.5px] leading-relaxed text-ink-900">
              &ldquo;{drop.note[locale]}&rdquo;
            </p>
          </div>

          {/* Personalized Memory P.S. + Voice Button */}
          <div className="mt-3 flex flex-col gap-2.5">
            <div className="flex items-start gap-2 rounded-xl border border-accent-amber/20 bg-accent-amber/10 px-3 py-2">
              <Radio className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent-amber" />
              <p className="text-xs leading-relaxed text-paper-100">{psText}</p>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={handleVoiceToggle}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] transition active:scale-95 ${
                  voiceState === "playing"
                    ? "border-paper-50 bg-paper-50 text-ink-900"
                    : "border-white/15 bg-studio-950 text-paper-100 hover:border-accent-amber/50"
                }`}
              >
                {voiceState === "loading" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : voiceState === "playing" ? (
                  <Square className="h-3 w-3 fill-current" />
                ) : (
                  <Play className="h-3 w-3 fill-current" />
                )}
                <span>
                  {voiceState === "playing"
                    ? locale === "ko"
                      ? "HARU 보이스 재생 중..."
                      : "Playing HARU voice..."
                    : voiceState === "unavailable"
                      ? locale === "ko"
                        ? "보이스 대기 (ElevenLabs 키 연결 시 활성화)"
                        : "Voice ready w/ ElevenLabs key"
                      : locale === "ko"
                        ? `HARU 데일리 보이스 · 0:${String(drop.voiceDurationSec).padStart(2, "0")}`
                        : `HARU Daily Voice · 0:${String(drop.voiceDurationSec).padStart(2, "0")}`}
                </span>
              </button>

              <span className="font-mono text-[10px] text-ink-300">
                [FIRST TAKE]
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
