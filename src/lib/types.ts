import { z } from "zod";

export type Locale = "ko" | "en";

export type ReceiptKind = "haru_drop" | "daily" | "special_holo";

/**
 * Intake schema accepts raw LLM JSON without discarding good responses on slight
 * character overflow; hard Canvas 2D limits (<=26 / <=12 / <=160) are then enforced
 * deterministically by sanitizeReceiptOutput().
 */
export const ReceiptItemSchema = z.object({
  label: z.string().min(1),
  qty: z.string().min(1),
});

export const GeminiReceiptOutputSchema = z.object({
  locationTag: z.string().min(1),
  moodTag: z.string().min(1),
  items: z.array(ReceiptItemSchema).min(2).max(5),
  haruNote: z.string().min(8),
  memorySummary: z.string().min(2),
  memoryMotif: z.string().min(2),
  haruDropPs: z.string().min(4),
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
