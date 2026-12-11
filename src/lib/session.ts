import crypto from "crypto";
import { cookies } from "next/headers";

const COOKIE_NAME = "mdr_guest_sid";
const DAILY_LIMIT = 15; // Tighter in prod (e.g., 5/day via Supabase DB on Day 5)

function getSecret(): string {
  return process.env.SESSION_SECRET || "dev-my-day-receipt-hmac-secret-change-in-prod";
}

function sign(value: string): string {
  return crypto
    .createHmac("sha256", getSecret())
    .update(value)
    .digest("base64url");
}

function verifyToken(token: string): string | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [sid, sig] = parts;
  if (!sid || !sig) return null;
  const expected = sign(sid);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length) return null;
    if (!crypto.timingSafeEqual(a, b)) return null;
    return sid;
  } catch {
    return null;
  }
}

/**
 * Retrieves or mints an HMAC-signed HTTP-only guest session ID.
 * Prevents trivial client-side localStorage UUID spoofing.
 */
export async function getOrCreateGuestSession(): Promise<{
  sessionId: string;
  cookieValue?: string;
}> {
  const store = await cookies();
  const existing = store.get(COOKIE_NAME)?.value;
  if (existing) {
    const verified = verifyToken(existing);
    if (verified) return { sessionId: verified };
  }

  const newSid = `g_${crypto.randomBytes(12).toString("base64url")}`;
  const signed = `${newSid}.${sign(newSid)}`;
  return { sessionId: newSid, cookieValue: signed };
}

export function attachGuestCookie(
  headers: Headers,
  cookieValue?: string
): void {
  if (!cookieValue) return;
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  headers.append(
    "Set-Cookie",
    `${COOKIE_NAME}=${cookieValue}; Path=/; HttpOnly; SameSite=Lax; Max-Age=2592000${secure}`
  );
}

// Lightweight per-day rate limit bucket (swappable to Supabase table on Day 5)
const dailyBuckets = new Map<string, { date: string; count: number }>();

export function checkAndConsumeRateLimit(
  sessionId: string,
  ip: string,
  isSample: boolean
): { allowed: boolean; remaining: number } {
  // Reviewer 1-click samples don't burn the live upload quota
  if (isSample) {
    return { allowed: true, remaining: DAILY_LIMIT };
  }

  const today = new Date().toISOString().slice(0, 10);
  const key = `${today}:${sessionId}:${ip}`;
  const current = dailyBuckets.get(key);

  if (!current || current.date !== today) {
    dailyBuckets.set(key, { date: today, count: 1 });
    return { allowed: true, remaining: DAILY_LIMIT - 1 };
  }

  if (current.count >= DAILY_LIMIT) {
    return { allowed: false, remaining: 0 };
  }

  current.count += 1;
  dailyBuckets.set(key, current);
  return { allowed: true, remaining: DAILY_LIMIT - current.count };
}
