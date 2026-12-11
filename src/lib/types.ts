import { z } from "zod";

export type Locale = "ko" | "en";

export type ReceiptKind = "haru_drop" | "daily" | "special_holo";

/**
 * Hard layout constraints enforced at the Zod schema boundary
 * so the HTML5 2D Canvas 1080x1920 share renderer stays 100% deterministic
 * across iOS Safari, Android Chrome, and Desktop.
 */
export const ReceiptItemSchema = z.object({
  label: z.string().min(1).max(26),
  qty: z.string().min(1).max(12),
});

export const GeminiReceiptOutputSchema = z.object({
  locationTag: z.string().min(1).max(28),
  moodTag: z.string().min(1).max(22),
  items: z.array(ReceiptItemSchema).min(2).max(3),
  haruNote: z.string().min(8).max(160),
  memorySummary: z.string().min(2).max(48),
  memoryMotif: z.string().min(2).max(24),
  haruDropPs: z.string().min(4).max(76),
});

export type ReceiptItem = z.infer<typeof ReceiptItemSchema>;
export type GeminiReceiptOutput = z.infer<typeof GeminiReceiptOutputSchema>;

export interface ReplyMessage {
  id: string;
  sender: "user" | "haru";
  text: string;
  createdAt: string;
}

export interface ReceiptRecord {
  id: string;
  serialNo: number;
  kind: ReceiptKind;
  locale: Locale;
  artistId: string;
  createdAt: string;
  timeLabel: string;
  locationTag: string;
  moodTag: string;
  items: ReceiptItem[];
  haruNote: string;
  userNote?: string;
  sampleId?: "sample_coffee" | "sample_ticket";
  voiceUrl?: string | null;
  voiceDurationSec?: number;
  replies: ReplyMessage[];
  latencyMs?: number;
  source?: "gemini" | "sample" | "fallback";
}

export interface MemoryFact {
  id: string;
  motif: string;
  summary: string;
  mood: string;
  updatedAt: string;
  count: number;
}

export interface KeepsakeState {
  slotsFilled: number; // 0..3
  instaBonusClaimed: boolean;
  unlocked: boolean;
  unlockedAt?: string;
  holoSkinEnabled: boolean;
  perkCode: string;
}

export interface FunnelEvent {
  event:
    | "visit"
    | "haru_drop_voice_play"
    | "sample_click"
    | "photo_upload"
    | "receipt_printed"
    | "reply_sent"
    | "share_card_exported"
    | "keepsake_unlocked"
    | "pod_preview_click";
  meta?: Record<string, string | number | boolean>;
  at: string;
}
