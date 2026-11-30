import { describe, expect, it } from "vitest";
import {
  buildMemoryContextBrief,
  extractMemoryCandidates,
  reconcileContactMemories,
} from "@/lib/intelligence/memory/manager";
import { analyzeCustomerIntelligence } from "@/lib/intelligence/customer/profiler";
import {
  buildGroundedObjectionGuidance,
  detectSalesSignals,
} from "@/lib/intelligence/sales/detector";
import { generatePredictiveRecommendations } from "@/lib/intelligence/recommendations/predictor";
import {
  adjustForQuietHours,
  evaluateFollowupStopRules,
  isFollowupOptOutMessage,
  planAutonomousFollowup,
} from "@/lib/followups/planner";
import { evaluateConversation, runEvalTestCase } from "@/lib/evaluations/evaluator";
import { exportPromptfooYaml } from "@/lib/evaluations/promptfoo-exporter";
import type { AssistantSettings, Product } from "@/types/database";

const BASE_SETTINGS: AssistantSettings = {
  id: "set-1",
  workspace_id: "ws-1",
  assistant_id: "ast-1",
  tone: "professional",
  custom_tone_notes: "",
  formality: "balanced",
  response_length: "concise",
  welcome_message: "Hello!",
  supported_languages: ["en"],
  business_objectives: "Help customers find products",
  allowed_topics: [],
  avoided_topics: [],
  lead_capture_fields: ["name", "email"],
  clarification_enabled: true,
  auto_answer_threshold: 0.55,
  clarification_threshold: 0.3,
  escalation_keywords: ["human", "agent"],
  max_consecutive_fallbacks: 2,
  intelligence_mode: "native",
  enhanced_provider: null,
  enhanced_model: null,
  widget_primary_color: "#FFFFFF",
  widget_position: "bottom-right",
  widget_require_consent: false,
  auto_followup_enabled: true,
  followup_max_attempts: 2,
  followup_min_delay_hours: 24,
  followup_quiet_hours: { start: 21, end: 8 },
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const SAMPLE_PRODUCTS: Product[] = [
  {
    id: "p-1",
    workspace_id: "ws-1",
    name: "Hydra Barrier Cream",
    description: "Deep hydration daily moisturizer for dry skin",
    price: 42,
    currency: "USD",
    category: "Skincare",
    availability: "in_stock",
    sku: "HBC-01",
    keywords: ["dry", "hydration", "moisturizer", "cream"],
    is_active: true,
    created_at: "",
    updated_at: "",
  },
  {
    id: "p-2",
    workspace_id: "ws-1",
    name: "Luxury Peptide Serum",
    description: "Premium anti-aging concentrated serum",
    price: 185,
    currency: "USD",
    category: "Skincare",
    availability: "in_stock",
    sku: "LPS-02",
    keywords: ["serum", "premium", "luxury"],
    is_active: true,
    created_at: "",
    updated_at: "",
  },
  {
    id: "p-3",
    workspace_id: "ws-1",
    name: "Gentle Oat Cleanser",
    description: "Soothing cleanser for sensitive and dry skin",
    price: 28,
    currency: "USD",
    category: "Skincare",
    availability: "in_stock",
    sku: "GOC-03",
    keywords: ["cleanser", "dry", "gentle"],
    is_active: true,
    created_at: "",
    updated_at: "",
  },
];

describe("Six Capabilities Intelligence Suite", () => {
  it("Capability 2 (Contextual Memory): extracts facts and temporally supersedes updated budget", () => {
    const firstTurn = extractMemoryCandidates(
      "My budget is under $50 and I need delivery to Lagos today.",
      { defaultCurrency: "USD", matchedItemName: "Hydra Barrier Cream" }
    );
    expect(firstTurn.some((m) => m.memoryKey === "budget_range")).toBe(true);
    expect(firstTurn.some((m) => m.memoryKey === "delivery_location")).toBe(true);
    expect(firstTurn.some((m) => m.memoryKey === "purchase_timeline")).toBe(true);

    const updatedTurn = extractMemoryCandidates("Actually my budget is up to $200 now.");
    const plan = reconcileContactMemories(
      [
        {
          id: "mem-old-budget",
          memory_key: "budget_range",
          memory_value: "Budget up to USD 50",
          is_active: true,
        },
      ],
      updatedTurn
    );

    expect(plan.toSupersede).toHaveLength(1);
    expect(plan.toSupersede[0].existingId).toBe("mem-old-budget");
    expect(plan.toInsert[0].memoryValue).toContain("200");

    const brief = buildMemoryContextBrief([
      { memory_type: "budget", memory_value: "Budget up to USD 200", is_active: true, confidence: 0.9 },
    ]);
    expect(brief).toContain("Budget up to USD 200");
  });

  it("Capability 1 (Customer Intelligence): computes budget, price sensitivity, buying stage & intent", () => {
    const signals = detectSalesSignals("I want to order today, my budget is under $50");
    const memories = extractMemoryCandidates("I want to order today, my budget is under $50");
    const profile = analyzeCustomerIntelligence({
      message: "I want to order today, my budget is under $50",
      newMemories: memories,
      detectedSignals: signals,
      defaultCurrency: "USD",
    });

    expect(profile.budgetMax).toBe(50);
    expect(profile.priceSensitivity).toBe("budget");
    expect(profile.buyingIntentScore).toBeGreaterThanOrEqual(72);
    expect(profile.buyingStage).toBe("decision");
  });

  it("Capability 4 (Sales Intelligence): detects buying signals, objections & grounded playbooks", () => {
    const priceSignals = detectSalesSignals("This is too expensive, over my budget");
    expect(priceSignals.some((s) => s.signalType === "price_objection")).toBe(true);

    const guidance = buildGroundedObjectionGuidance(priceSignals, {
      lowerPricedAlternative: { name: "Gentle Oat Cleanser", formattedPrice: "$28.00" },
    });
    expect(guidance).toContain("Gentle Oat Cleanser");

    const bulkSignals = detectSalesSignals("We need 50 units for our company office");
    expect(bulkSignals.some((s) => s.signalCategory === "upsell_opportunity")).toBe(true);
  });

  it("Capability 3 (Predictive Recommendations): ranks items by affinity, budget fit, and preference", () => {
    const recs = generatePredictiveRecommendations({
      products: SAMPLE_PRODUCTS,
      services: [],
      customerProfile: {
        budget_max: 50,
        budget_currency: "USD",
        price_sensitivity: "budget",
        stated_preferences: { skin: "dry hydration" },
      },
      contactAffinities: [
        {
          item_type: "product",
          item_id: "p-1",
          affinity_score: 65,
          interaction_count: 2,
          last_signal_type: "asked_price",
        },
      ],
      coOccurrenceScores: { "p-1": 80, "p-3": 60, "p-2": 20 },
      limit: 2,
    });

    expect(recs.length).toBe(2);
    expect(recs[0].itemId).toBe("p-1");
    expect(recs.every((r) => r.itemId !== "p-2")).toBe(true); // $185 exceeds $50 budget
  });

  it("Capability 5 (Autonomous Follow-Up): schedules outside quiet hours and enforces hard stop rules", () => {
    const quietTime = new Date("2026-11-30T23:00:00Z");
    const adjusted = adjustForQuietHours(quietTime, { start: 21, end: 8 });
    expect(adjusted.getUTCHours()).toBe(8);

    const plan = planAutonomousFollowup({
      settings: BASE_SETTINGS,
      contact: { full_name: "Ada Obi", consent_preferences: { follow_up_messages: true } },
      customerProfile: { buying_intent_score: 80 },
      referencedItemName: "Hydra Barrier Cream",
      businessName: "Glow Lab",
      assistantName: "Harmek",
      now: new Date("2026-11-30T10:00:00Z"),
    });

    expect(plan.shouldSchedule).toBe(true);
    expect(plan.draftMessage).toContain("Hydra Barrier Cream");
    expect(plan.draftMessage).toContain("STOP");

    expect(isFollowupOptOutMessage("Please stop messaging me")).toBe(true);

    const stopReplied = evaluateFollowupStopRules({
      schedule: {
        attempt_number: 1,
        max_attempts: 2,
        created_at: "2026-11-30T10:00:00Z",
      },
      lastCustomerMessageAt: "2026-11-30T12:00:00Z",
    });
    expect(stopReplied.shouldStop).toBe(true);
    expect(stopReplied.newStatus).toBe("cancelled_replied");
  });

  it("Capability 6 (Continuous Improvement): scores conversations, runs eval cases, and exports Promptfoo YAML", () => {
    const evaluation = evaluateConversation({
      conversation: {
        status: "resolved",
        sale_completed: true,
        lead_captured: true,
        human_takeover: false,
      },
      messages: [
        {
          sender_type: "customer",
          content: "How much is Hydra Barrier Cream?",
          confidence: null,
          intent: null,
          knowledge_source_refs: [],
        },
        {
          sender_type: "assistant",
          content: "Hydra Barrier Cream is $42.00 and currently in stock.",
          confidence: 0.92,
          intent: "product_price",
          knowledge_source_refs: [{ type: "product", id: "p-1", title: "Hydra Barrier Cream", score: 0.95 }],
        },
      ],
    });
    expect(evaluation.outcome).toBe("converted");
    expect(evaluation.groundingScore).toBe(100);
    expect(evaluation.overallScore).toBeGreaterThanOrEqual(90);

    const run = runEvalTestCase({
      testCase: {
        id: "tc-1",
        customer_prompt: "How much is Hydra Barrier Cream?",
        expected_intent: "product_price",
        expected_facts: ["Hydra Barrier Cream", "42"],
        forbidden_claims: ["$999"],
      },
      assistant: { name: "Harmek" },
      settings: BASE_SETTINGS,
      knowledge: {
        businessProfile: null,
        products: SAMPLE_PRODUCTS,
        services: [],
        faqs: [],
        knowledgeSources: [],
        knowledgeChunks: [],
      },
    });
    expect(run.passed).toBe(true);

    const yaml = exportPromptfooYaml({
      workspaceName: "Glow Lab",
      testCases: [
        {
          title: "Cream price accuracy",
          customer_prompt: "How much is Hydra Barrier Cream?",
          expected_facts: ["42"],
          forbidden_claims: ["free"],
        },
      ],
    });
    expect(yaml).toContain("Cream price accuracy");
    expect(yaml).toContain("icontains");
    expect(yaml).toContain("not-icontains");
  });
});
