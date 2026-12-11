"use client";

import React, { useRef, useState } from "react";
import {
  Check,
  Copy,
  Gift,
  Loader2,
  Lock,
  Play,
  Sparkles,
  Square,
  Ticket,
} from "lucide-react";
import { HARU_PERSONA } from "@/lib/artists/haru";
import { unlockAudioOnGesture } from "@/lib/sound";
import type { KeepsakeState, Locale, ReceiptRecord } from "@/lib/types";
import { ThermalReceiptCard } from "./ThermalReceiptCard";

interface ShoeboxViewProps {
  locale: Locale;
  receipts: ReceiptRecord[];
  keepsake: KeepsakeState;
  onToggleHoloSkin: () => void;
  onShareSuccess: (receiptId: string) => void;
}

export function ShoeboxView({
  locale,
  receipts,
  keepsake,
  onToggleHoloSkin,
  onShareSuccess,
}: ShoeboxViewProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [voiceState, setVoiceState] = useState<
    "idle" | "loading" | "playing" | "unavailable"
  >("idle");
  const [cachedVoiceUrl, setCachedVoiceUrl] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  function playKeepsakeUrl(url: string) {
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => setVoiceState("idle");
    audio.onerror = () => setVoiceState("unavailable");
    setVoiceState("playing");
    void audio.play().catch(() => setVoiceState("unavailable"));
  }

  async function handlePlayKeepsakeVoice() {
    unlockAudioOnGesture();
    if (voiceState === "playing" && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setVoiceState("idle");
      return;
    }
    const staticUrl =
      HARU_PERSONA.keepsake.cachedVoiceUrl?.[locale] || cachedVoiceUrl;
    if (staticUrl) {
      playKeepsakeUrl(staticUrl);
      return;
    }
    setVoiceState("loading");
    try {
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: HARU_PERSONA.keepsake.message[locale],
          locale,
        }),
      });
      const data = await res.json();
      if (data.available && data.audioDataUrl) {
        setCachedVoiceUrl(data.audioDataUrl);
        playKeepsakeUrl(data.audioDataUrl);
      } else {
        setVoiceState("unavailable");
      }
    } catch {
      setVoiceState("unavailable");
    }
  }

  function handleCopyCode() {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(keepsake.perkCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    }
  }

  return (
    <div className="space-y-5 pb-8">
      {/* Top 3-Receipt Keepsake Bar */}
      <section
        className={`rounded-2xl border p-4 transition ${
          keepsake.unlocked
            ? "border-purple-400/40 bg-gradient-to-br from-purple-950/60 via-studio-900 to-amber-950/40 shadow-holo"
            : "border-white/10 bg-studio-900"
        }`}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            {keepsake.unlocked ? (
              <Sparkles className="h-4 w-4 text-purple-300" />
            ) : (
              <Gift className="h-4 w-4 text-accent-amber" />
            )}
            <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-paper-50">
              {locale === "ko"
                ? "3-RECEIPT KEEPSAKE · 기념품"
                : "3-RECEIPT KEEPSAKE"}
            </h2>
          </div>
          <span className="rounded-full border border-white/15 bg-studio-950 px-2.5 py-0.5 font-mono text-xs font-bold text-paper-50">
            {Math.min(keepsake.slotsFilled, 3)} / 3
          </span>
        </div>

        {/* 3 Minimal Slots */}
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[1, 2, 3].map((slot) => {
            const filled = keepsake.slotsFilled >= slot;
            return (
              <div
                key={slot}
                className={`flex h-11 items-center justify-center rounded-xl border font-mono text-xs transition ${
                  filled
                    ? "border-accent-amber/50 bg-accent-amber/20 font-semibold text-paper-50"
                    : "border-dashed border-white/15 bg-studio-950/60 text-ink-500"
                }`}
              >
                {filled ? `✓ #0${slot}` : `#0${slot}`}
              </div>
            );
          })}
        </div>

        {!keepsake.unlocked ? (
          <p className="mt-3 text-xs leading-relaxed text-ink-300">
            {locale === "ko"
              ? "감성 영수증을 모으거나 9:16 인스타 스토리 카드를 공유(+1 보너스)해 3칸을 채우면, HARU의 첫 번째 한정 기념품과 팬 혜택이 열려요."
              : "Collect 3 receipts—or share a 9:16 story card for a +1 bonus—to unlock HARU's first limited keepsake and fan perk."}
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {/* Unlocked Digital Keepsake Ticket */}
            <div className="holo-paper rounded-xl p-4 text-ink-900">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-purple-700">
                    UNLOCKED KEEPSAKE · NO.001
                  </span>
                  <h3 className="mt-0.5 text-sm font-bold text-ink-900">
                    {HARU_PERSONA.keepsake.title[locale]}
                  </h3>
                  <p className="text-[11px] text-ink-500">
                    {HARU_PERSONA.keepsake.subtitle[locale]}
                  </p>
                </div>
                <Ticket className="h-5 w-5 shrink-0 text-purple-700" />
              </div>

              <p className="mt-2.5 border-t border-dashed border-purple-300/60 pt-2.5 font-hand text-[13.5px] leading-relaxed text-ink-900">
                &ldquo;{HARU_PERSONA.keepsake.message[locale]}&rdquo;
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePlayKeepsakeVoice}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-mono text-[11px] font-semibold transition active:scale-95 ${
                      voiceState === "playing"
                        ? "bg-ink-900 text-paper-50"
                        : "border border-purple-400/70 bg-white/90 text-purple-900"
                    }`}
                  >
                    {voiceState === "loading" ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : voiceState === "playing" ? (
                      <Square className="h-3 w-3 fill-current" />
                    ) : (
                      <Play className="h-3 w-3 fill-current" />
                    )}
                    <span>
                      {voiceState === "playing"
                        ? locale === "ko"
                          ? "시크릿 보이스 재생 중"
                          : "Playing Secret Voice"
                        : locale === "ko"
                          ? "시크릿 감사 보이스"
                          : "Secret Thank-You Voice"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={onToggleHoloSkin}
                    className={`rounded-full px-3 py-1.5 font-mono text-[11px] font-semibold transition active:scale-95 ${
                      keepsake.holoSkinEnabled
                        ? "bg-purple-700 text-white"
                        : "border border-purple-400 bg-white/80 text-purple-800"
                    }`}
                  >
                    {keepsake.holoSkinEnabled
                      ? locale === "ko"
                        ? "홀로그램 스킨 적용 중 ✓"
                        : "Holo Skin Active ✓"
                      : locale === "ko"
                        ? "홀로그램 스킨 켜기"
                        : "Enable Holo Skin"}
                  </button>
                </div>
                <span className="font-hand text-xs italic text-purple-800">
                  — HARU
                </span>
              </div>
            </div>

            {/* Commerce / POD Physical Merch Preview */}
            <div className="rounded-xl border border-white/10 bg-studio-950/80 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-accent-amber">
                  FANS SHOP · POD MERCH PERK PREVIEW
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-accent-amber/40 bg-accent-amber/15 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-paper-50 transition hover:bg-accent-amber/25"
                >
                  {copiedCode ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {keepsake.perkCode}
                </button>
              </div>
              <p className="mt-1.5 text-xs font-semibold text-paper-100">
                {HARU_PERSONA.keepsake.perkTitle[locale]}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-ink-300">
                {HARU_PERSONA.keepsake.perkDescription[locale]}
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Receipt Archive List */}
      <section>
        <div className="mb-3 flex items-center justify-between px-1">
          <h3 className="font-mono text-xs uppercase tracking-[0.14em] text-ink-300">
            {locale === "ko"
              ? `SHOEBOX 보관함 (${receipts.length})`
              : `SHOEBOX ARCHIVE (${receipts.length})`}
          </h3>
          {!keepsake.unlocked && (
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-ink-500">
              <Lock className="h-3 w-3" />
              {locale === "ko" ? "3장 모으면 스킨 해금" : "Unlock skin at 3"}
            </span>
          )}
        </div>

        {receipts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 bg-studio-900/50 px-5 py-10 text-center">
            <p className="font-hand text-sm text-paper-200">
              {locale === "ko"
                ? "아직 신발상자가 비어 있어. Today에서 첫 번째 영수증을 인쇄해 볼래?"
                : "Your shoebox is empty. Print your first receipt on the Today tab."}
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {receipts.map((item) => (
              <ThermalReceiptCard
                key={item.id}
                receipt={item}
                locale={locale}
                holoSkin={keepsake.holoSkinEnabled}
                onShareSuccess={onShareSuccess}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
