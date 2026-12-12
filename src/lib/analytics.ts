import type { FunnelEvent, Locale } from "./types";

/**
 * Fire-and-forget client funnel tracker.
 * Never throws or blocks user interactions.
 */
export function trackFunnelEvent(
  event: FunnelEvent["event"],
  locale: Locale,
  meta?: Record<string, string | number | boolean>
): void {
  if (typeof window === "undefined") return;
  try {
    void fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event, locale, meta }),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Ignore telemetry failures
  }
}
