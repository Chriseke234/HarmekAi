/**
 * Capability 3: Predictive Recommendations Engine
 *
 * Recommends active products/services based on actual customer behavior and
 * preferences using a transparent weighted scoring model:
 *   Score = (Contact Affinity * 0.35)
 *         + (Budget Fit * 0.25)
 *         + (Preference & Need Match * 0.25)
 *         + (Workspace Co-Occurrence * 0.15)
 */

import type {
  ContactMemory,
  CustomerIntelligenceProfile,
  Product,
  ProductAffinity,
  Service,
} from "@/types/database";
import { tokenize } from "../native/tokenizer";
import { formatCurrency } from "@/lib/utils";

export interface PredictiveRecommendation {
  itemType: "product" | "service";
  itemId: string;
  name: string;
  price: number | null;
  currency: string;
  category: string;
  score: number;
  reasons: string[];
}

export interface PredictRecommendationsInput {
  products: Product[];
  services: Service[];
  customerProfile?: Partial<CustomerIntelligenceProfile> | null;
  activeMemories?: Pick<ContactMemory, "memory_type" | "memory_value" | "is_active">[];
  contactAffinities?: Pick<ProductAffinity, "item_type" | "item_id" | "affinity_score" | "interaction_count" | "last_signal_type">[];
  /** Map of itemId -> normalized popularity/co-occurrence score (0-100) from workspace history. */
  coOccurrenceScores?: Record<string, number>;
  excludeItemIds?: string[];
  limit?: number;
}

/**
 * Computes personalized, explainable product/service recommendations.
 */
export function generatePredictiveRecommendations(
  input: PredictRecommendationsInput
): PredictiveRecommendation[] {
  const excluded = new Set(input.excludeItemIds ?? []);
  const limit = input.limit ?? 3;

  const preferenceCorpusParts: string[] = [];
  for (const mem of input.activeMemories ?? []) {
    if (mem.is_active) preferenceCorpusParts.push(mem.memory_value);
  }
  if (input.customerProfile?.stated_preferences) {
    preferenceCorpusParts.push(...Object.values(input.customerProfile.stated_preferences));
  }
  if (input.customerProfile?.primary_goals) {
    preferenceCorpusParts.push(...input.customerProfile.primary_goals);
  }
  const customerTokens = new Set(tokenize(preferenceCorpusParts.join(" ")));

  const affinityById = new Map<string, Pick<ProductAffinity, "affinity_score" | "interaction_count" | "last_signal_type">>();
  for (const aff of input.contactAffinities ?? []) {
    affinityById.set(aff.item_id, aff);
  }

  const budgetMax = input.customerProfile?.budget_max ?? null;
  const budgetMin = input.customerProfile?.budget_min ?? null;
  const priceSensitivity = input.customerProfile?.price_sensitivity ?? "unknown";

  type CatalogCandidate = {
    itemType: "product" | "service";
    itemId: string;
    name: string;
    description: string;
    price: number | null;
    currency: string;
    category: string;
    keywords: string[];
  };

  const candidates: CatalogCandidate[] = [
    ...input.products
      .filter((p) => p.is_active && p.availability !== "out_of_stock" && !excluded.has(p.id))
      .map((p) => ({
        itemType: "product" as const,
        itemId: p.id,
        name: p.name,
        description: p.description,
        price: p.price,
        currency: p.currency,
        category: p.category,
        keywords: p.keywords ?? [],
      })),
    ...input.services
      .filter((s) => s.is_active && !excluded.has(s.id))
      .map((s) => ({
        itemType: "service" as const,
        itemId: s.id,
        name: s.name,
        description: s.description,
        price: s.price,
        currency: s.currency,
        category: s.category,
        keywords: s.keywords ?? [],
      })),
  ];

  const scored: PredictiveRecommendation[] = candidates.map((item) => {
    const reasons: string[] = [];

    // 1. Contact Affinity (0-100)
    const aff = affinityById.get(item.itemId);
    let affinityComponent = 0;
    if (aff) {
      affinityComponent = Math.min(100, Number(aff.affinity_score) + aff.interaction_count * 8);
      if (aff.last_signal_type === "objected_price") {
        affinityComponent = Math.max(0, affinityComponent - 35);
      } else {
        reasons.push("Based on your recent interest");
      }
    }

    // 2. Budget Fit (0-100)
    let budgetComponent = 50;
    if (item.price !== null && budgetMax !== null) {
      if (item.price <= budgetMax && (budgetMin === null || item.price >= budgetMin * 0.6)) {
        budgetComponent = 100;
        reasons.push(`Fits within your ${formatCurrency(budgetMax, item.currency)} budget`);
      } else if (item.price <= budgetMax * 1.15) {
        budgetComponent = 65;
      } else {
        budgetComponent = 10;
      }
    } else if (item.price !== null && priceSensitivity === "budget") {
      budgetComponent = 70;
    }

    // 3. Preference & Need Match (0-100)
    let preferenceComponent = 0;
    if (customerTokens.size > 0) {
      const itemTokens = new Set(
        tokenize(`${item.name} ${item.category} ${item.description} ${item.keywords.join(" ")}`)
      );
      let overlap = 0;
      for (const tok of customerTokens) {
        if (itemTokens.has(tok)) overlap += 1;
      }
      if (overlap > 0) {
        preferenceComponent = Math.min(100, Math.round((overlap / Math.min(customerTokens.size, 5)) * 100));
        reasons.push("Matches your stated preferences");
      }
    }

    // 4. Workspace Co-Occurrence / Popularity (0-100)
    const coOccurrenceComponent = Math.min(100, Math.max(0, input.coOccurrenceScores?.[item.itemId] ?? 0));
    if (coOccurrenceComponent >= 50) {
      reasons.push("Frequently chosen by similar customers");
    }

    const totalScore = Math.round(
      affinityComponent * 0.35 +
        budgetComponent * 0.25 +
        preferenceComponent * 0.25 +
        coOccurrenceComponent * 0.15
    );

    if (reasons.length === 0) {
      reasons.push(`Popular in ${item.category || "our catalog"}`);
    }

    return {
      itemType: item.itemType,
      itemId: item.itemId,
      name: item.name,
      price: item.price,
      currency: item.currency,
      category: item.category,
      score: totalScore,
      reasons: reasons.slice(0, 2),
    };
  });

  return scored
    .filter((r) => r.score >= 25)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
