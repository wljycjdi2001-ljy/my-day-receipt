"use client";

import React, { useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Check,
  Download,
  Loader2,
  Play,
  Send,
  Share2,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import { renderInstagramStoryCard } from "@/lib/canvas-share";
import { unlockAudioOnGesture } from "@/lib/sound";
import type { Locale, ReceiptRecord } from "@/lib/types";

interface ThermalReceiptCardProps {
  receipt: ReceiptRecord;
  locale: Locale;
  holoSkin?: boolean;
  animatePrint?: boolean;
  onSendReply?: (receiptId: string, message: string) => Promise<void>;
  onShareSuccess?: (receiptId: string) => void;
  compact?: boolean;
}

export function ThermalReceiptCard({
  receipt,
  locale,
  holoSkin = false,
  animatePrint = false,
  onSendReply,
  onShareSuccess,
  compact = false,
}: ThermalReceiptCardProps) {
  const isHolo = receipt.kind === "special_holo" || holoSkin;
  const [replyInput, setReplyInput] = useState("");
  const [sendingReply, setSendingReply] = useState(false);

  // Voice playback state (explicit tap only — iOS Safari safe)
  const [voiceState, setVoiceState] = useState<
    "idle" | "loading" | "playing" | "unavailable"
  >("idle");
  const [cachedAudioUrl, setCachedAudioUrl] = useState<string | null>(
    receipt.voiceUrl || null
  );
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // 9:16 Instagram Story export state
  const [exporting, setExporting] = useState(false);
  const [exportedDone, setExportedDone] = useState(false);

  const userTurnsCount = receipt.replies.filter((r) => r.sender === "user").length;
  const maxTurns = 3;
  const canReply = Boolean(onSendReply) && userTurnsCount < maxTurns && !compact;

  const barcodeBars = useMemo(() => {
    const bars: number[] = [];
    let seed = receipt.serialNo * 97 + 19;
    for (let i = 0; i < 42; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      bars.push(1 + (seed % 3));
    }
    return bars;
  }, [receipt.serialNo]);

  async function handlePlayVoice() {
    unlockAudioOnGesture();
    if (voiceState === "playing" && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setVoiceState("idle");
      return;
    }

    if (cachedAudioUrl) {
      playAudioUrl(cachedAudioUrl);
      return;
    }

    setVoiceState("loading");
    try {
      const res = await fetch("/api/voice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: receipt.haruNote, locale }),
      });
      const data = await res.json();
      if (data.available && data.audioDataUrl) {
        setCachedAudioUrl(data.audioDataUrl);
        playAudioUrl(data.audioDataUrl);
      } else {
        setVoiceState("unavailable");
      }
    } catch {
      setVoiceState("unavailable");
    }
  }

  function playAudioUrl(url: string) {
    const audio = new Audio(url);
    audioRef.current = audio;
    audio.onended = () => setVoiceState("idle");
    audio.onerror = () => setVoiceState("unavailable");
    setVoiceState("playing");
    void audio.play().catch(() => setVoiceState("unavailable"));
  }

  async function handleReplySubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = replyInput.trim();
    if (!trimmed || !onSendReply || sendingReply) return;
    setSendingReply(true);
    setReplyInput("");
    try {
      await onSendReply(receipt.id, trimmed);
    } finally {
      setSendingReply(false);
    }
  }

  async function handleExportStoryCard() {
    if (exporting) return;
    setExporting(true);
    try {
      const blob = await renderInstagramStoryCard(receipt, { holoSkin: isHolo });
      const fileName = `my-day-receipt-${String(receipt.serialNo).padStart(3, "0")}.png`;
      const file = new File([blob], fileName, { type: "image/png" });

      // Prefer native mobile share sheet (2-tap Instagram Story flow)
      if (
        typeof navigator !== "undefined" &&
        "share" in navigator &&
        "canShare" in navigator &&
        navigator.canShare({ files: [file] })
      ) {
        try {
          await navigator.share({
            files: [file],
            title: "MY DAY RECEIPT with HARU",
            text:
              locale === "ko"
                ? "HARU와 함께 인쇄한 오늘의 영수증"
                : "Today's memory receipt printed with HARU",
          });
        } catch (shareErr) {
          // User canceled share sheet — do not trigger forced download
          if ((shareErr as Error)?.name === "AbortError") {
            setExporting(false);
            return;
          }
          triggerBlobDownload(blob, fileName);
        }
      } else {
        triggerBlobDownload(blob, fileName);
      }

      setExportedDone(true);
      onShareSuccess?.(receipt.id);
      setTimeout(() => setExportedDone(false), 3000);
    } finally {
      setExporting(false);
    }
  }

  function triggerBlobDownload(blob: Blob, fileName: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const serialStr = String(receipt.serialNo).padStart(3, "0");

  return (
    <div className="w-full">
      {/* Printer feed slot rim when animating */}
      {animatePrint && (
        <div className="mx-auto mb-1 h-2.5 w-[92%] rounded-full printer-slot" />
      )}

      <motion.article
        initial={
          animatePrint
            ? { y: -42, opacity: 0.25, clipPath: "inset(0 0 88% 0)" }
            : false
        }
        animate={{ y: 0, opacity: 1, clipPath: "inset(0 0 0% 0)" }}
        transition={{
          duration: animatePrint ? 1.05 : 0.2,
          ease: [0.22, 1, 0.36, 1],
        }}
        className={`receipt-serrated paper-grain mx-auto my-2.5 w-full px-5 py-6 text-ink-900 ${
          isHolo
            ? "holo-paper shadow-holo"
            : "bg-paper-50 shadow-receipt"
        }`}
      >
        {isHolo && (
          <div className="holo-shimmer pointer-events-none absolute inset-0 opacity-75" />
        )}

        <div className="relative z-10">
          {/* Receipt Header */}
          <header className="text-center">
            <div className="flex items-center justify-center gap-1.5">
              {isHolo && (
                <Sparkles className="h-3.5 w-3.5 text-purple-600" />
              )}
              <h3 className="font-mono text-base font-bold tracking-[0.18em] text-ink-900">
                MY DAY RECEIPT
              </h3>
              {isHolo && (
                <Sparkles className="h-3.5 w-3.5 text-purple-600" />
              )}
            </div>
            <p className="mt-1 font-mono text-[11px] tracking-wider text-ink-500">
              NO.{serialStr} · {receipt.timeLabel}
            </p>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-500">
              {receipt.locationTag} / {receipt.moodTag}
            </p>
          </header>

          <hr className="my-4 border-0 border-t border-dashed border-paper-300" />

          {/* Receipt Items (Hard-capped 2-3 lines) */}
          <ul className="space-y-2">
            {receipt.items.map((item, idx) => (
              <li
                key={`${item.label}-${idx}`}
                className="flex items-baseline justify-between gap-3 text-[13px]"
              >
                <span className="font-medium tracking-tight text-ink-900">
                  {item.label}
                </span>
                <span
                  className={`shrink-0 font-mono text-xs font-semibold ${
                    isHolo ? "text-purple-700" : "text-accent-amber"
                  }`}
                >
                  {item.qty}
                </span>
              </li>
            ))}
          </ul>

          <hr className="my-4 border-0 border-t border-dashed border-paper-300" />

          {/* HARU Handwritten Note */}
          <div>
            <div className="flex items-center justify-between">
              <span
                className={`font-mono text-[10px] font-semibold uppercase tracking-[0.16em] ${
                  isHolo ? "text-purple-700" : "text-accent-amber"
                }`}
              >
                {isHolo ? "FROM HARU · HOLOGRAM EDITION" : "FROM HARU'S NOTE"}
              </span>
              {receipt.latencyMs !== undefined && !compact && (
                <span className="font-mono text-[9px] text-ink-300">
                  {(receipt.latencyMs / 1000).toFixed(1)}s
                </span>
              )}
            </div>

            <p className="mt-2.5 font-hand text-[15px] leading-[1.68] text-ink-900">
              &ldquo;{receipt.haruNote}&rdquo;
            </p>

            {receipt.userNote && (
              <p className="mt-2 font-mono text-[11px] text-ink-500">
                MY MEMO: {receipt.userNote}
              </p>
            )}

            {/* Explicit Tap Voice Note Button (iOS Safari Safe) */}
            <div className="mt-3.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={handlePlayVoice}
                className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 font-mono text-[11px] transition active:scale-95 ${
                  voiceState === "playing"
                    ? "border-ink-900 bg-ink-900 text-paper-50"
                    : "border-paper-300 bg-paper-100/80 text-ink-700 hover:border-ink-500"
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
                      ? "재생 중..."
                      : "Playing..."
                    : voiceState === "unavailable"
                      ? locale === "ko"
                        ? "보이스 준비 중 (TTS 키 연동)"
                        : "Voice ready w/ TTS key"
                      : locale === "ko"
                        ? `HARU 보이스 · 0:${String(receipt.voiceDurationSec || 6).padStart(2, "0")}`
                        : `HARU Voice · 0:${String(receipt.voiceDurationSec || 6).padStart(2, "0")}`}
                </span>
                <Volume2 className="h-3 w-3 opacity-60" />
              </button>

              {!compact && (
                <button
                  type="button"
                  onClick={handleExportStoryCard}
                  disabled={exporting}
                  className="inline-flex items-center gap-1.5 rounded-full bg-ink-900 px-3 py-1.5 font-mono text-[11px] font-medium text-paper-50 transition hover:bg-ink-700 active:scale-95 disabled:opacity-50"
                >
                  {exporting ? (
                    <Loader2 className="h-3 w-3 animate-spin" />
                  ) : exportedDone ? (
                    <Check className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Share2 className="h-3 w-3" />
                  )}
                  <span>
                    {exportedDone
                      ? locale === "ko"
                        ? "저장됨 (+1 보너스)"
                        : "Saved (+1 Bonus)"
                      : locale === "ko"
                        ? "9:16 인스타 공유"
                        : "9:16 Story Share"}
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Barcode Footer */}
          <hr className="my-4 border-0 border-t border-dashed border-paper-300" />
          <div className="flex flex-col items-center">
            <div
              className="flex h-8 w-full max-w-[230px] items-stretch justify-between opacity-85"
              aria-hidden="true"
            >
              {barcodeBars.map((w, idx) => (
                <span
                  key={idx}
                  className="inline-block bg-ink-900"
                  style={{ width: `${w}px` }}
                />
              ))}
            </div>
            <p className="mt-1.5 font-mono text-[9px] tracking-[0.2em] text-ink-500">
              {isHolo
                ? "VERIFIED WITH HARU · [FIRST TAKE] SPECIAL"
                : "KEPT IN SHOEBOX · WITH HARU"}
            </p>
          </div>
        </div>
      </motion.article>

      {/* Mini Back-and-Forth Reply Thread (2-3 turns) */}
      {!compact && (receipt.replies.length > 0 || canReply) && (
        <div className="mt-3 rounded-2xl border border-white/10 bg-studio-900/90 p-3.5">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-paper-300/70">
              {locale === "ko"
                ? `영수증 미니 답장 (${userTurnsCount}/${maxTurns}턴)`
                : `RECEIPT REPLY (${userTurnsCount}/${maxTurns})`}
            </span>
            {compact && (
              <button
                type="button"
                onClick={handleExportStoryCard}
                className="text-xs text-paper-300"
              >
                <Download className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {receipt.replies.length > 0 && (
            <div className="mb-3 space-y-2">
              {receipt.replies.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex ${
                    msg.sender === "user" ? "justify-end" : "justify-start"
                  }`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-[13px] leading-relaxed ${
                      msg.sender === "user"
                        ? "rounded-br-sm bg-accent-amber/20 text-paper-50"
                        : "rounded-bl-sm border border-white/10 bg-studio-800 font-hand text-paper-100"
                    }`}
                  >
                    {msg.sender === "haru" && (
                      <span className="mb-0.5 block font-mono text-[9px] tracking-widest text-accent-amber">
                        HARU
                      </span>
                    )}
                    {msg.text}
                  </div>
                </div>
              ))}
            </div>
          )}

          {canReply ? (
            <form onSubmit={handleReplySubmit} className="flex items-center gap-2">
              <input
                type="text"
                value={replyInput}
                onChange={(e) => setReplyInput(e.target.value)}
                maxLength={140}
                placeholder={
                  locale === "ko"
                    ? "HARU에게 짧게 한 마디 남기기..."
                    : "Drop a quick reply to HARU..."
                }
                className="flex-1 rounded-xl border border-white/10 bg-studio-950 px-3 py-2 text-sm text-paper-50 placeholder:text-ink-500 focus:border-accent-amber/60 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sendingReply || !replyInput.trim()}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-paper-50 text-ink-900 transition hover:bg-paper-200 active:scale-95 disabled:opacity-40"
                aria-label="Send reply"
              >
                {sendingReply ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </button>
            </form>
          ) : (
            <p className="text-center font-mono text-[11px] text-ink-300">
              {locale === "ko"
                ? "오늘의 미니 티키타카가 Shoebox에 접어졌어. 내일 또 보자."
                : "Today's mini chat is tucked into your Shoebox. See you tomorrow."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
