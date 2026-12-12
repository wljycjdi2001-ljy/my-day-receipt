"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Archive,
  Camera,
  Globe,
  Loader2,
  Printer,
  ShieldCheck,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { getTimeOfDayDrop, HARU_PERSONA } from "@/lib/artists/haru";
import { trackFunnelEvent } from "@/lib/analytics";
import { compressImageForUpload } from "@/lib/image-client";
import {
  playKeepsakeUnlockSfx,
  playThermalPrintSfx,
  unlockAudioOnGesture,
} from "@/lib/sound";
import type {
  KeepsakeState,
  Locale,
  MemoryFact,
  ReceiptRecord,
} from "@/lib/types";
import { HaruDropBanner } from "./HaruDropBanner";
import { ShoeboxView } from "./ShoeboxView";
import { ThermalReceiptCard } from "./ThermalReceiptCard";

const STORAGE_KEY = "mdr_state_v1";

type LocalizedPs = { ko?: string; en?: string };

interface PersistedState {
  locale: Locale;
  receipts: ReceiptRecord[];
  memories: MemoryFact[];
  haruDropPs: LocalizedPs | null;
  keepsake: KeepsakeState;
  nextSerial: number;
}

const DEFAULT_KEEPSAKE: KeepsakeState = {
  slotsFilled: 1, // HARU'S DROP auto-fills slot 1/3 so 2 clicks = 3/3 full unlock!
  instaBonusClaimed: false,
  unlocked: false,
  holoSkinEnabled: false,
  perkCode: HARU_PERSONA.keepsake.perkCode,
};

function formatLocalTimeLabel(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh24 = date.getHours();
  const ampm = hh24 >= 12 ? "PM" : "AM";
  const hh12 = String(hh24 % 12 || 12).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${yyyy}.${mm}.${dd} ${hh12}:${min} ${ampm}`;
}

export function MyDayReceiptApp() {
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<"today" | "shoebox">("today");
  const [locale, setLocale] = useState<Locale>("ko");
  const [muted, setMuted] = useState(false);

  const [receipts, setReceipts] = useState<ReceiptRecord[]>([]);
  const [memories, setMemories] = useState<MemoryFact[]>([]);
  const [haruDropPs, setHaruDropPs] = useState<LocalizedPs | null>(null);
  const [keepsake, setKeepsake] = useState<KeepsakeState>(DEFAULT_KEEPSAKE);
  const [nextSerial, setNextSerial] = useState(1);

  // Print input states
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [userNote, setUserNote] = useState("");
  const [printing, setPrinting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latestReceiptId, setLatestReceiptId] = useState<string | null>(null);
  const [unlockToast, setUnlockToast] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // Deterministic initial drop avoids SSR (UTC on Vercel) vs client (KST/local) React #418 hydration mismatch
  const [drop, setDrop] = useState(HARU_PERSONA.drops[1]);

  // Load saved guest state cleanly on mount (supports ?reset=1 for fresh demo replay)
  useEffect(() => {
    setDrop(getTimeOfDayDrop());
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("reset") === "1") {
        localStorage.removeItem(STORAGE_KEY);
        window.history.replaceState({}, "", window.location.pathname);
        setHydrated(true);
        return;
      }
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        if (parsed.locale) setLocale(parsed.locale);
        if (Array.isArray(parsed.receipts)) setReceipts(parsed.receipts);
        if (Array.isArray(parsed.memories)) setMemories(parsed.memories);
        if (parsed.haruDropPs && typeof parsed.haruDropPs === "object") {
          setHaruDropPs(parsed.haruDropPs);
        }
        if (parsed.keepsake) setKeepsake(parsed.keepsake);
        if (typeof parsed.nextSerial === "number") setNextSerial(parsed.nextSerial);
      }
    } catch {
      // Ignore corrupt storage
    }
    setHydrated(true);
    trackFunnelEvent("visit", "ko");
  }, []);

  // Persist guest state
  useEffect(() => {
    if (!hydrated) return;
    try {
      const payload: PersistedState = {
        locale,
        receipts,
        memories,
        haruDropPs,
        keepsake,
        nextSerial,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota issues
    }
  }, [hydrated, locale, receipts, memories, haruDropPs, keepsake, nextSerial]);

  function advanceKeepsakeSlot(extraBonus = false) {
    setKeepsake((prev) => {
      if (extraBonus && prev.instaBonusClaimed) return prev;
      const nextSlots = Math.min(3, prev.slotsFilled + 1);
      const justUnlocked = !prev.unlocked && nextSlots >= 3;
      if (justUnlocked) {
        playKeepsakeUnlockSfx(muted);
        setUnlockToast(true);
        setTimeout(() => setUnlockToast(false), 4500);
        trackFunnelEvent("keepsake_unlocked", locale, {
          viaInstaBonus: extraBonus,
        });
      }
      return {
        ...prev,
        slotsFilled: nextSlots,
        instaBonusClaimed: extraBonus ? true : prev.instaBonusClaimed,
        unlocked: prev.unlocked || nextSlots >= 3,
        unlockedAt: justUnlocked ? new Date().toISOString() : prev.unlockedAt,
        holoSkinEnabled: justUnlocked ? true : prev.holoSkinEnabled,
      };
    });
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg(null);
    setSelectedFile(file);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(URL.createObjectURL(file));
  }

  function clearSelectedPhoto() {
    setSelectedFile(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  async function executePrint(sampleId?: "sample_coffee" | "sample_ticket") {
    unlockAudioOnGesture();
    setErrorMsg(null);

    if (!sampleId && !selectedFile && !userNote.trim()) {
      setErrorMsg(
        locale === "ko"
          ? "오늘의 일상 사진 1장이나 짧은 한 줄을 남겨줘!"
          : "Add an everyday photo or a short 1-line note first!"
      );
      return;
    }

    setPrinting(true);
    try {
      let imageBase64: string | undefined;
      let imageMimeType: string | undefined;

      if (!sampleId && selectedFile) {
        trackFunnelEvent("photo_upload", locale);
        const compressed = await compressImageForUpload(selectedFile);
        imageBase64 = compressed.base64;
        imageMimeType = compressed.mimeType;
      } else if (sampleId) {
        trackFunnelEvent("sample_click", locale, { sampleId });
      }

      const res = await fetch("/api/receipt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          locale,
          sampleId,
          imageBase64,
          imageMimeType,
          userNote: sampleId ? undefined : userNote.trim() || undefined,
          clientTimeLabel: formatLocalTimeLabel(),
          serialNo: nextSerial,
          memories,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(
          data.message ||
            (locale === "ko"
              ? "영수증 인쇄 중 잠깐 막혔어. 다시 한 번 눌러볼래?"
              : "Printer jammed for a second. Mind trying again?")
        );
        return;
      }

      const newReceipt: ReceiptRecord = data.receipt;
      playThermalPrintSfx(muted);
      trackFunnelEvent("receipt_printed", locale, {
        kind: newReceipt.kind,
        source: newReceipt.source || "unknown",
        latencyMs: newReceipt.latencyMs || 0,
      });
      setReceipts((prev) => [newReceipt, ...prev]);
      setMemories(data.memories || memories);
      if (data.haruDropPsByLocale) {
        setHaruDropPs(data.haruDropPsByLocale);
      } else if (data.haruDropPs) {
        setHaruDropPs({ [locale]: data.haruDropPs });
      }
      setNextSerial((n) => n + 1);
      setLatestReceiptId(newReceipt.id);
      advanceKeepsakeSlot(false);

      if (!sampleId) {
        clearSelectedPhoto();
        setUserNote("");
      }
    } catch {
      setErrorMsg(
        locale === "ko"
          ? "사진 처리 중 오류가 났어. 다른 일상 사진으로 시도해 줘."
          : "Couldn't process that photo. Try another everyday snap."
      );
    } finally {
      setPrinting(false);
    }
  }

  async function handleSendReply(receiptId: string, message: string) {
    const target = receipts.find((r) => r.id === receiptId);
    if (!target) return;

    const userMsg = {
      id: `u_${Date.now()}`,
      sender: "user" as const,
      text: message,
      createdAt: new Date().toISOString(),
    };

    // Optimistic append
    setReceipts((prev) =>
      prev.map((r) =>
        r.id === receiptId ? { ...r, replies: [...r.replies, userMsg] } : r
      )
    );

    const res = await fetch("/api/reply", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        locale,
        userMessage: message,
        receipt: target,
        history: target.replies,
        memories,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      trackFunnelEvent("reply_sent", locale, { source: data.source || "unknown" });
      setReceipts((prev) =>
        prev.map((r) =>
          r.id === receiptId
            ? { ...r, replies: [...r.replies, data.reply] }
            : r
        )
      );
    }
  }

  function handleShareSuccess() {
    trackFunnelEvent("share_card_exported", locale);
    advanceKeepsakeSlot(true);
  }

  const latestReceipt = receipts.find((r) => r.id === latestReceiptId) || receipts[0] || null;

  const resolvedHaruDropPs = haruDropPs?.[locale] || null;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[440px] flex-col bg-studio-950 shadow-2xl">
      {/* Sticky Minimal Top Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/10 bg-studio-950/90 px-4 py-3 backdrop-blur-md">
        <div>
          <h1 className="font-mono text-xs font-bold tracking-[0.18em] text-paper-50">
            MY DAY RECEIPT
          </h1>
          <p className="font-mono text-[10px] text-ink-300">
            with HARU · {HARU_PERSONA.albumTitle}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-studio-900 text-paper-200 transition hover:border-white/25"
            aria-label={muted ? "Unmute SFX" : "Mute SFX"}
            title={muted ? "Sound Off" : "Printer SFX On"}
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5 text-ink-300" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-accent-amber" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setLocale((l) => (l === "ko" ? "en" : "ko"))}
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-studio-900 px-2.5 py-1 font-mono text-[11px] font-semibold text-paper-50 transition hover:border-accent-amber/50"
          >
            <Globe className="h-3 w-3 text-accent-amber" />
            {locale === "ko" ? "KR" : "EN"}
          </button>
        </div>
      </header>

      {/* Keepsake Unlock Toast Banner */}
      <AnimatePresence>
        {unlockToast && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            onClick={() => {
              setActiveTab("shoebox");
              setUnlockToast(false);
            }}
            className="mx-4 mt-3 flex items-center justify-between gap-2 rounded-2xl border border-purple-400/50 bg-gradient-to-r from-purple-900/90 to-amber-900/80 px-4 py-3 text-left shadow-holo"
          >
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 shrink-0 text-purple-200" />
              <div>
                <p className="font-mono text-[11px] font-bold text-white">
                  {locale === "ko"
                    ? "3/3 달성! HARU 첫 번째 기념품 해금"
                    : "3/3 COMPLETE! HARU'S KEEPSAKE UNLOCKED"}
                </p>
                <p className="text-[11px] text-purple-100/90">
                  {locale === "ko"
                    ? "탭해서 리허설 패스 & 팬 혜택 코드 확인하기 →"
                    : "Tap to open your Rehearsal Pass & Fan Perk →"}
                </p>
              </div>
            </div>
          </motion.button>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 px-4 pb-24 pt-4">
        {activeTab === "today" ? (
          <div className="space-y-5">
            {/* 1. HARU'S DROP (Proactive Daily Artist Receipt — 1/3 auto-filled) */}
            <HaruDropBanner
              drop={drop}
              locale={locale}
              personalizedPs={resolvedHaruDropPs}
            />

            {/* 2. PRINT MY DAY (Everyday Photo + 1-Line Memo + 2-Click Reviewer Samples) */}
            <section className="rounded-2xl border border-white/10 bg-studio-900 p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-paper-50">
                  {locale === "ko" ? "PRINT MY DAY" : "PRINT MY DAY"}
                </h2>
                <span className="font-mono text-[10px] text-ink-300">
                  {locale === "ko" ? "일상 사진 1장 · 2초 인쇄" : "1 daily photo · ~2s print"}
                </span>
              </div>

              {/* Photo Dropzone */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic"
                onChange={handleFileChange}
                className="hidden"
              />

              {previewUrl ? (
                <div className="relative mb-3 overflow-hidden rounded-xl border border-white/15 bg-studio-950">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Selected daily snap"
                    className="h-44 w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={clearSelectedPhoto}
                    className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5 text-white backdrop-blur-sm"
                    aria-label="Remove photo"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mb-3 flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-white/20 bg-studio-950/70 px-4 py-6 text-center transition hover:border-accent-amber/60 hover:bg-studio-950 active:scale-[0.99]"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-amber/15 text-accent-amber">
                    <Camera className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-paper-100">
                      {locale === "ko"
                        ? "오늘의 일상 사진 1장 올리기"
                        : "Upload 1 everyday photo"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-300">
                      {locale === "ko"
                        ? "커피 · 음식 · 하늘 · 책상 · 풍경 무엇이든"
                        : "Coffee, meal, sky, desk, or street view"}
                    </p>
                  </div>
                </button>
              )}

              {/* Optional 1-line memo */}
              <input
                type="text"
                value={userNote}
                onChange={(e) => setUserNote(e.target.value)}
                maxLength={100}
                placeholder={
                  locale === "ko"
                    ? "선택: 오늘 하루 한 줄 (사진만 올려도 OK)"
                    : "Optional: 1 line about today (or photo only)"
                }
                className="mb-2.5 w-full rounded-xl border border-white/10 bg-studio-950 px-3.5 py-2.5 text-sm text-paper-50 placeholder:text-ink-500 focus:border-accent-amber/60 focus:outline-none"
              />

              {/* Zero-Retention Privacy Notice */}
              <div className="mb-3 flex items-center gap-1.5 text-[10.5px] text-ink-300">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400/80" />
                <span>
                  {locale === "ko"
                    ? "결제내역·개인정보 없는 일상 사진만 올려주세요. 사진은 분석 직후 파기됩니다."
                    : "Everyday photos only (no payment/personal info). Photos are discarded right after analysis."}
                </span>
              </div>

              {errorMsg && (
                <p className="mb-3 rounded-xl border border-accent-rose/40 bg-accent-rose/10 px-3 py-2 text-xs text-red-200">
                  {errorMsg}
                </p>
              )}

              {/* Primary Print Button */}
              <button
                type="button"
                onClick={() => void executePrint()}
                disabled={printing}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-paper-50 py-3 font-mono text-xs font-bold tracking-wider text-ink-900 transition hover:bg-paper-200 active:scale-[0.98] disabled:opacity-50"
              >
                {printing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>
                      {locale === "ko"
                        ? "HARU가 오늘의 영수증을 적는 중..."
                        : "HARU IS WRITING YOUR RECEIPT..."}
                    </span>
                  </>
                ) : (
                  <>
                    <Printer className="h-4 w-4" />
                    <span>
                      {locale === "ko"
                        ? "영수증 인쇄하기"
                        : "PRINT MY RECEIPT"}
                    </span>
                  </>
                )}
              </button>

              {/* 2-Click Instant Demo Samples (Reviewer Funnel: 1/3 -> 2/3 -> 3/3) */}
              <div className="mt-4 border-t border-white/10 pt-3.5">
                <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-300">
                  {locale === "ko"
                    ? "사진 없이 30초 바로 체험 (2클릭 = 3/3 기념품 해금)"
                    : "INSTANT 30S DEMO (2 CLICKS = 3/3 KEEPSAKE UNLOCK)"}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {HARU_PERSONA.samples.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      disabled={printing}
                      onClick={() => void executePrint(sample.id)}
                      className={`rounded-xl border px-3 py-2.5 text-left transition active:scale-[0.98] disabled:opacity-50 ${
                        sample.kind === "special_holo"
                          ? "border-purple-400/35 bg-purple-950/35 hover:border-purple-300/60"
                          : "border-white/10 bg-studio-950/80 hover:border-accent-amber/50"
                      }`}
                    >
                      <p className="text-xs font-semibold text-paper-50">
                        {sample.buttonTitle[locale]}
                      </p>
                      <p className="mt-0.5 text-[10px] text-ink-300">
                        {sample.buttonSub[locale]}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* 3. Printed Receipt Output */}
            {latestReceipt && (
              <section aria-live="polite" className="pt-1">
                <ThermalReceiptCard
                  key={latestReceipt.id}
                  receipt={latestReceipt}
                  locale={locale}
                  holoSkin={keepsake.holoSkinEnabled}
                  animatePrint={latestReceipt.id === latestReceiptId}
                  onSendReply={handleSendReply}
                  onShareSuccess={handleShareSuccess}
                />
              </section>
            )}
          </div>
        ) : (
          <ShoeboxView
            locale={locale}
            receipts={receipts}
            keepsake={keepsake}
            onToggleHoloSkin={() =>
              setKeepsake((prev) => ({
                ...prev,
                holoSkinEnabled: !prev.holoSkinEnabled,
              }))
            }
            onShareSuccess={handleShareSuccess}
          />
        )}
      </main>

      {/* Fixed Minimal 2-Tab Bottom Navigation */}
      <nav className="fixed bottom-0 left-1/2 z-30 flex w-full max-w-[440px] -translate-x-1/2 border-t border-white/10 bg-studio-950/95 px-6 py-2.5 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setActiveTab("today")}
          className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-1 transition ${
            activeTab === "today" ? "text-paper-50" : "text-ink-500"
          }`}
        >
          <Printer className="h-5 w-5" />
          <span className="font-mono text-[10px] font-semibold tracking-wider">
            TODAY
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("shoebox")}
          className={`relative flex flex-1 flex-col items-center gap-1 rounded-xl py-1 transition ${
            activeTab === "shoebox" ? "text-paper-50" : "text-ink-500"
          }`}
        >
          <div className="relative">
            <Archive className="h-5 w-5" />
            <span
              className={`absolute -right-5 -top-1 rounded-full px-1.5 py-0.2 font-mono text-[9px] font-bold ${
                keepsake.unlocked
                  ? "bg-purple-500 text-white"
                  : "bg-accent-amber/25 text-accent-amber"
              }`}
            >
              {Math.min(keepsake.slotsFilled, 3)}/3
            </span>
          </div>
          <span className="font-mono text-[10px] font-semibold tracking-wider">
            SHOEBOX
          </span>
        </button>
      </nav>
    </div>
  );
}
