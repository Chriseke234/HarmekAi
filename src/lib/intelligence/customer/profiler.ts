/**
 * Capability 1: Customer Intelligence Engine
 *
 * Synthesizes what a customer wants, their stated preferences, budget ceiling,
 * price sensitivity, buying stage, and buying intent score (0-100) across turns.
 */

import type {
  BuyingStage,
  ContactMemory,
  CustomerIntelligenceProfile,
  PriceSensitivity,
} from "@/types/database";
import type { ExtractedMemoryCandidate } from "../memory/manager";
import type { DetectedSalesSignal } from "../sales/detector";

export interface CustomerIntelligenceSnapshot {
  budgetMin: number | null;
  budgetMax: number | null;
  budgetCurrency: string;
  priceSensitivity: PriceSensitivity;
  buyingIntentScore: number;
  buyingStage: BuyingStage;
  statedPreferences: Record<string, string>;
  primaryGoals: string[];
}

export interface AnalyzeCustomerIntelligenceInput {
  message: string;
  existingProfile?: Partial<CustomerIntelligenceProfile> | null;
  activeMemories?: Pick<ContactMemory, "memory_type" | "memory_key" | "memory_value" | "structured_value" | "is_active">[];
  newMemories?: ExtractedMemoryCandidate[];
  detectedSignals?: DetectedSalesSignal[];
  defaultCurrency?: string;
  hasPurchasedBefore?: boolean;
}

const GOAL_PATTERNS: Array<{ pattern: RegExp; goal: string }> = [
  { pattern: /\b(save\s+time|faster|quick(?:er)?|urgent|same[\s-]day)\b/i, goal: "Speed & fast fulfillment" },
  { pattern: /\b(save\s+money|affordable|cheap|discount|budget|cost[\s-]effective)\b/i, goal: "Cost efficiency" },
  { pattern: /\b(quality|premium|luxury|durable|authentic|warranty|reliable)\b/i, goal: "High quality & reliability" },
  { pattern: /\b(bulk|wholesale|team|company|business|enterprise|resell)\b/i, goal: "Bulk / business purchasing" },
  { pattern: /\b(gift|birthday|wedding|event|anniversary)\b/i, goal: "Event or gift purchase" },
];

/**
 * Computes an updated Customer Intelligence Profile from the current message,
 * active cross-session memories, and detected sales signals.
 */
export function analyzeCustomerIntelligence(
  input: AnalyzeCustomerIntelligenceInput
): CustomerIntelligenceSnapshot {
  const lower = input.message.toLowerCase();
  const prev = input.existingProfile;

  let budgetMin: number | null = prev?.budget_min ?? null;
  let budgetMax: number | null = prev?.budget_max ?? null;
  let budgetCurrency = prev?.budget_currency ?? input.defaultCurrency ?? "USD";

  const statedPreferences: Record<string, string> = {
    ...(prev?.stated_preferences ?? {}),
  };

  for (const mem of input.activeMemories ?? []) {
    if (!mem.is_active) continue;
    if (mem.memory_type === "budget") {
      const sv = mem.structured_value ?? {};
      if (typeof sv.min === "number") budgetMin = sv.min;
      if (typeof sv.max === "number") budgetMax = sv.max;
      if (typeof sv.currency === "string") budgetCurrency = sv.currency;
    } else if (mem.memory_type === "preference" || mem.memory_type === "timeline") {
      statedPreferences[mem.memory_key] = mem.memory_value;
    }
  }

  for (const mem of input.newMemories ?? []) {
    if (mem.memoryType === "budget") {
      const sv = mem.structuredValue;
      if (typeof sv.min === "number") budgetMin = sv.min;
      if (typeof sv.max === "number") budgetMax = sv.max;
      if (typeof sv.currency === "string") budgetCurrency = sv.currency;
    } else if (mem.memoryType === "preference" || mem.memoryType === "timeline") {
      statedPreferences[mem.memoryKey] = mem.memoryValue;
    }
  }

  const goalSet = new Set<string>(prev?.primary_goals ?? []);
  for (const gp of GOAL_PATTERNS) {
    if (gp.pattern.test(lower)) {
      goalSet.add(gp.goal);
    }
  }

  let priceSensitivity: PriceSensitivity = prev?.price_sensitivity ?? "unknown";
  if (/\b(cheap|cheapest|budget|affordable|too\s+expensive|discount|promo|lower\s+price)\b/i.test(lower)) {
    priceSensitivity = "budget";
  } else if (/\b(premium|luxury|best\s+quality|top[\s-]tier|flagship|vip)\b/i.test(lower)) {
    priceSensitivity = "premium";
  } else if (budgetMax !== null && priceSensitivity === "unknown") {
    priceSensitivity = "mid_range";
  }

  let score = prev?.buying_intent_score ?? 20;

  if (/\b(buy|order|purchase|checkout|pay|invoice|book\s+now|place\s+an\s+order)\b/i.test(lower)) {
    score += 35;
  }
  if (/\b(price|cost|how\s+much|quote|shipping|delivery\s+time|in\s+stock|available)\b/i.test(lower)) {
    score += 18;
  }
  if (/\b(compare|difference|vs|better|recommend|which\s+one)\b/i.test(lower)) {
    score += 12;
  }
  if (budgetMax !== null) {
    score += 10;
  }

  for (const sig of input.detectedSignals ?? []) {
    if (sig.signalCategory === "buying_signal") {
      score += Math.round(sig.strength * 0.25);
    } else if (sig.signalCategory === "upsell_opportunity") {
      score += 15;
    } else if (sig.signalCategory === "churn_risk") {
      score -= 20;
    } else if (sig.signalCategory === "objection") {
      score -= 5;
    }
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let buyingStage: BuyingStage = prev?.buying_stage ?? "awareness";
  const hasChurnRisk = (input.detectedSignals ?? []).some((s) => s.signalCategory === "churn_risk");

  if (hasChurnRisk) {
    buyingStage = "at_risk";
  } else if (input.hasPurchasedBefore && score < 60) {
    buyingStage = "post_purchase";
  } else if (score >= 72) {
    buyingStage = "decision";
  } else if (score >= 42) {
    buyingStage = "consideration";
  } else {
    buyingStage = "awareness";
  }

  return {
    budgetMin,
    budgetMax,
    budgetCurrency,
    priceSensitivity,
    buyingIntentScore: score,
    buyingStage,
    statedPreferences,
    primaryGoals: Array.from(goalSet).slice(0, 6),
  };
}
