/**
 * Capability 2: Contextual Memory Engine (Mem0 / Graphiti-inspired)
 *
 * Extracts atomic, durable customer facts from messages, reconciles them
 * temporally (ADD new memory or SUPERSEDE conflicting keys without losing
 * history), and formats a compact Memory Context Brief for Native & Enhanced AI.
 *
 * Operates 100% natively with zero external LLM APIs, while exposing an
 * optional ExternalMemoryAdapter seam for future Mem0 Cloud integration.
 */

import type { ContactMemory, ContactMemoryType } from "@/types/database";

export interface ExtractedMemoryCandidate {
  memoryType: ContactMemoryType;
  memoryKey: string;
  memoryValue: string;
  structuredValue: Record<string, unknown>;
  confidence: number;
}

export interface MemoryReconciliationPlan {
  toInsert: ExtractedMemoryCandidate[];
  /** Existing active memory IDs that should be marked is_active=false and linked via superseded_by. */
  toSupersede: Array<{ existingId: string; replacedByKey: string }>;
  unchangedCount: number;
}

/** Optional seam for workspaces that choose to sync with external Mem0 Cloud later. */
export interface ExternalMemoryAdapter {
  name: string;
  addMemories(contactId: string, memories: ExtractedMemoryCandidate[]): Promise<void>;
  searchMemories(contactId: string, query: string): Promise<string[]>;
}

const CURRENCY_MAP: Record<string, string> = {
  $: "USD",
  usd: "USD",
  dollars: "USD",
  "₦": "NGN",
  ngn: "NGN",
  naira: "NGN",
  "£": "GBP",
  gbp: "GBP",
  pounds: "GBP",
  "€": "EUR",
  eur: "EUR",
  euros: "EUR",
  ghs: "GHS",
  kes: "KES",
  zar: "ZAR",
};

function parseAmount(raw: string): number | null {
  const cleaned = raw.replace(/,/g, "").trim().toLowerCase();
  const multiplier = cleaned.endsWith("k") ? 1_000 : cleaned.endsWith("m") ? 1_000_000 : 1;
  const num = Number.parseFloat(cleaned.replace(/[km]$/, ""));
  return Number.isFinite(num) && num > 0 ? Math.round(num * multiplier) : null;
}

function detectCurrency(text: string, fallback = "USD"): string {
  const lower = text.toLowerCase();
  for (const [token, code] of Object.entries(CURRENCY_MAP)) {
    if (lower.includes(token)) return code;
  }
  return fallback;
}

/**
 * Extracts structured, durable customer memories from a single inbound message.
 */
export function extractMemoryCandidates(
  message: string,
  options?: {
    defaultCurrency?: string;
    matchedItemName?: string | null;
    matchedItemCategory?: string | null;
  }
): ExtractedMemoryCandidate[] {
  const candidates: ExtractedMemoryCandidate[] = [];
  const text = message.trim();
  const lower = text.toLowerCase();
  const currency = detectCurrency(text, options?.defaultCurrency ?? "USD");

  // 1. Budget extraction (e.g. "budget is $200", "under ₦150k", "between $50 and $120")
  const rangeMatch = text.match(
    /(?:between|from)\s*(?:[$₦£€]|usd|ngn|gbp|eur)?\s*([\d,.]+[km]?)\s*(?:and|to|-)\s*(?:[$₦£€]|usd|ngn|gbp|eur)?\s*([\d,.]+[km]?)/i
  );
  if (rangeMatch) {
    const min = parseAmount(rangeMatch[1]);
    const max = parseAmount(rangeMatch[2]);
    if (min && max && max >= min) {
      candidates.push({
        memoryType: "budget",
        memoryKey: "budget_range",
        memoryValue: `Budget between ${currency} ${min.toLocaleString()} and ${currency} ${max.toLocaleString()}`,
        structuredValue: { min, max, currency },
        confidence: 0.92,
      });
    }
  } else {
    const capMatch = text.match(
      /(?:budget(?:\s+is|\s+of)?|under|below|max(?:imum)?|up\s+to|spend(?:\s+around)?|afford(?:\s+up\s+to)?)\s*(?:about|around|roughly)?\s*(?:[$₦£€]|usd|ngn|gbp|eur|naira)?\s*([\d,.]+[km]?)/i
    );
    if (capMatch) {
      const max = parseAmount(capMatch[1]);
      if (max) {
        candidates.push({
          memoryType: "budget",
          memoryKey: "budget_range",
          memoryValue: `Budget up to ${currency} ${max.toLocaleString()}`,
          structuredValue: { min: null, max, currency },
          confidence: 0.88,
        });
      }
    }
  }

  // 2. Delivery / location preference
  const locationMatch = text.match(
    /(?:deliver(?:y|ed)?\s+(?:to|in)|based\s+in|located\s+in|ship\s+to|i\s+live\s+in|from)\s+([A-Z][a-zA-Z]+(?:\s+[A-Z][a-zA-Z]+){0,2})/
  );
  if (locationMatch) {
    const city = locationMatch[1].trim();
    if (city.length >= 3 && !/^(the|our|your|this|that)$/i.test(city)) {
      candidates.push({
        memoryType: "preference",
        memoryKey: "delivery_location",
        memoryValue: `Delivery / location: ${city}`,
        structuredValue: { location: city },
        confidence: 0.84,
      });
    }
  }

  // 3. Explicit preferences ("I prefer...", "looking for...", "need something...")
  const prefMatch = text.match(
    /(?:i\s+prefer|we\s+prefer|i\s+like|looking\s+for|need\s+(?:something|a|an))\s+([^.!?\n]{4,70})/i
  );
  if (prefMatch) {
    const cleanedPref = prefMatch[1].trim().replace(/\s+/g, " ");
    candidates.push({
      memoryType: "preference",
      memoryKey: "stated_preference",
      memoryValue: `Prefers: ${cleanedPref}`,
      structuredValue: { preference: cleanedPref },
      confidence: 0.78,
    });
  }

  // 4. Timeline / urgency
  const timelinePatterns: Array<{
    pattern: RegExp;
    label: string;
    urgency: "high" | "medium" | "low";
  }> = [
    {
      pattern: /\b(today|asap|right\s+now|urgently|immediately|tonight)\b/i,
      label: "Needs solution today / ASAP",
      urgency: "high",
    },
    {
      pattern: /\b(tomorrow|this\s+week|by\s+friday|within\s+\d+\s+days?)\b/i,
      label: "Needs solution this week",
      urgency: "high",
    },
    {
      pattern: /\b(next\s+week|this\s+month|end\s+of\s+the\s+month)\b/i,
      label: "Planning within this month",
      urgency: "medium",
    },
    {
      pattern: /\b(next\s+month|later\s+this\s+year|just\s+browsing|exploring)\b/i,
      label: "Early exploration timeline",
      urgency: "low",
    },
  ];
  for (const tp of timelinePatterns) {
    if (tp.pattern.test(lower)) {
      candidates.push({
        memoryType: "timeline",
        memoryKey: "purchase_timeline",
        memoryValue: tp.label,
        structuredValue: { urgency: tp.urgency, matched: tp.label },
        confidence: 0.85,
      });
      break;
    }
  }

  // 5. Team size / quantity / bulk context
  const bulkMatch = text.match(
    /\b(\d{2,4})\s+(?:units?|pieces?|items?|seats?|licenses?|users?|staff|people|boxes?)\b/i
  );
  if (bulkMatch) {
    const qty = Number.parseInt(bulkMatch[1], 10);
    candidates.push({
      memoryType: "need",
      memoryKey: "order_volume",
      memoryValue: `Interested in volume/bulk quantity (${qty})`,
      structuredValue: { quantity: qty },
      confidence: 0.86,
    });
  }

  // 6. Product / category interest
  if (options?.matchedItemName) {
    const normalizedSlug = options.matchedItemName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .slice(0, 40);
    candidates.push({
      memoryType: "product_interest",
      memoryKey: `interest_${normalizedSlug}`,
      memoryValue: `Showed interest in ${options.matchedItemName}`,
      structuredValue: {
        itemName: options.matchedItemName,
        category: options.matchedItemCategory ?? null,
      },
      confidence: 0.82,
    });
  }

  const byKey = new Map<string, ExtractedMemoryCandidate>();
  for (const c of candidates) {
    const prev = byKey.get(c.memoryKey);
    if (!prev || c.confidence > prev.confidence) {
      byKey.set(c.memoryKey, c);
    }
  }
  return Array.from(byKey.values());
}

/**
 * Reconciles newly extracted memories against existing active memories for a contact.
 * Implements Mem0/Graphiti temporal superseding:
 * - Identical key + value -> skip (unchanged).
 * - Same key + changed value -> mark old memory to supersede and insert new active memory.
 * - Brand new key -> insert.
 */
export function reconcileContactMemories(
  existingActiveMemories: Pick<ContactMemory, "id" | "memory_key" | "memory_value" | "is_active">[],
  incoming: ExtractedMemoryCandidate[]
): MemoryReconciliationPlan {
  const activeByKey = new Map<
    string,
    Pick<ContactMemory, "id" | "memory_key" | "memory_value" | "is_active">
  >();
  for (const mem of existingActiveMemories) {
    if (mem.is_active) {
      activeByKey.set(mem.memory_key, mem);
    }
  }

  const toInsert: ExtractedMemoryCandidate[] = [];
  const toSupersede: Array<{ existingId: string; replacedByKey: string }> = [];
  let unchangedCount = 0;

  for (const candidate of incoming) {
    const existing = activeByKey.get(candidate.memoryKey);
    if (!existing) {
      toInsert.push(candidate);
      continue;
    }

    if (
      existing.memory_value.trim().toLowerCase() === candidate.memoryValue.trim().toLowerCase()
    ) {
      unchangedCount += 1;
      continue;
    }

    toSupersede.push({ existingId: existing.id, replacedByKey: candidate.memoryKey });
    toInsert.push(candidate);
  }

  return { toInsert, toSupersede, unchangedCount };
}

/**
 * Builds a concise, human-readable memory brief injected into Native & Enhanced AI turns.
 */
export function buildMemoryContextBrief(
  memories: Pick<ContactMemory, "memory_type" | "memory_value" | "is_active" | "confidence">[],
  maxItems = 6
): string {
  const active = memories
    .filter((m) => m.is_active)
    .sort((a, b) => Number(b.confidence) - Number(a.confidence))
    .slice(0, maxItems);

  if (active.length === 0) return "";
  return active.map((m) => `- [${m.memory_type}] ${m.memory_value}`).join("\n");
}
