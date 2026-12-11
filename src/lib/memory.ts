import type { MemoryFact } from "./types";

const MAX_STORED_MEMORIES = 8;

/**
 * Invisible episodic memory engine:
 * Merges duplicate motifs cleanly and keeps only the freshest concise episodes
 * so HARU can recall past moments naturally without breaking immersion.
 */
export function mergeMemoryFact(
  existing: MemoryFact[],
  incoming: { motif: string; summary: string; mood: string }
): MemoryFact[] {
  const normalizedMotif = incoming.motif.trim().toLowerCase().replace(/\s+/g, "_");
  const now = new Date().toISOString();

  const matchIdx = existing.findIndex(
    (m) => m.motif.toLowerCase() === normalizedMotif
  );

  let next: MemoryFact[];
  if (matchIdx >= 0) {
    const prev = existing[matchIdx];
    const updated: MemoryFact = {
      ...prev,
      summary: incoming.summary.trim(),
      mood: incoming.mood.trim(),
      updatedAt: now,
      count: prev.count + 1,
    };
    next = [updated, ...existing.filter((_, i) => i !== matchIdx)];
  } else {
    const created: MemoryFact = {
      id: `mem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      motif: normalizedMotif,
      summary: incoming.summary.trim(),
      mood: incoming.mood.trim(),
      updatedAt: now,
      count: 1,
    };
    next = [created, ...existing];
  }

  return next.slice(0, MAX_STORED_MEMORIES);
}

export function formatMemoriesForPrompt(memories: MemoryFact[]): string {
  if (!memories.length) return "None yet (this is your first moment together).";
  return memories
    .slice(0, 4)
    .map((m, idx) => `${idx + 1}. [${m.motif}] ${m.summary} (mood: ${m.mood}, seen ${m.count}x)`)
    .join("\n");
}
