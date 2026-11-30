/**
 * Capability 6: Continuous Improvement & Conversation Evaluation Engine
 * (Promptfoo / Langfuse-inspired)
 *
 * Automatically scores conversations on measurable dimensions:
 *  - Grounding Score (0-100): Were assistant replies backed by verified sources?
 *  - Helpfulness Score (0-100): Confidence, low fallback rate, resolution clarity.
 *  - Objection Handling Score (0-100): Were detected objections addressed cleanly?
 *  - Overall Score & Failure Modes: Identifies exact gaps to feed back into the KB.
 *
 * Also runs Promptfoo-style regression test cases against the Native Engine.
 */

import type {
  Assistant,
  AssistantSettings,
  Conversation,
  EvalTestCase,
  EvaluationOutcome,
  Message,
  SalesSignal,
} from "@/types/database";
import { runNativeSageEngine } from "../intelligence/native/engine";
import type { WorkspaceKnowledgeBundle } from "../intelligence/native/knowledge-matcher";

export interface ConversationEvaluationResult {
  outcome: EvaluationOutcome;
  groundingScore: number;
  helpfulnessScore: number;
  objectionHandlingScore: number;
  overallScore: number;
  failureModes: string[];
  improvementSuggestion: string;
}

export interface EvalCaseRunResult {
  testCaseId: string;
  passed: boolean;
  score: number;
  actualIntent: string;
  actualReply: string;
  missingFacts: string[];
  violatedClaims: string[];
}

/**
 * Evaluates a completed or idle conversation using measurable deterministic metrics.
 */
export function evaluateConversation(input: {
  conversation: Pick<
    Conversation,
    "status" | "sale_completed" | "lead_captured" | "human_takeover"
  >;
  messages: Pick<
    Message,
    "sender_type" | "content" | "confidence" | "intent" | "knowledge_source_refs"
  >[];
  salesSignals?: Pick<SalesSignal, "signal_category" | "signal_type" | "resolved">[];
}): ConversationEvaluationResult {
  const assistantMsgs = input.messages.filter((m) => m.sender_type === "assistant");
  const customerMsgs = input.messages.filter((m) => m.sender_type === "customer");
  const failureModes: string[] = [];

  // 1. Outcome classification
  let outcome: EvaluationOutcome = "unresolved";
  if (input.conversation.sale_completed || input.conversation.lead_captured) {
    outcome = "converted";
  } else if (input.conversation.status === "resolved") {
    outcome = "resolved";
  } else if (
    input.conversation.human_takeover ||
    input.conversation.status === "waiting_for_human" ||
    input.conversation.status === "assigned"
  ) {
    outcome = "escalated";
  } else if (customerMsgs.length > 0 && assistantMsgs.length > 0) {
    outcome = "abandoned";
  }

  // 2. Grounding score (percentage of substantive assistant turns with verified sources)
  const substantiveTurns = assistantMsgs.filter(
    (m) => m.intent !== "greeting" && m.intent !== "gratitude" && m.intent !== "farewell"
  );
  let groundingScore = 100;
  if (substantiveTurns.length > 0) {
    const groundedCount = substantiveTurns.filter(
      (m) => Array.isArray(m.knowledge_source_refs) && m.knowledge_source_refs.length > 0
    ).length;
    groundingScore = Math.round((groundedCount / substantiveTurns.length) * 100);
    if (groundingScore < 60) {
      failureModes.push("low_knowledge_grounding");
    }
  }

  // 3. Helpfulness score (average confidence + penalty for unknown/fallback replies)
  let helpfulnessScore = 75;
  if (assistantMsgs.length > 0) {
    const confValues = assistantMsgs
      .map((m) => (typeof m.confidence === "number" ? m.confidence : 0.6))
      .filter((n) => Number.isFinite(n));
    const avgConf = confValues.reduce((a, b) => a + b, 0) / Math.max(1, confValues.length);
    const unknownTurns = assistantMsgs.filter((m) => m.intent === "unknown").length;
    if (unknownTurns > 0) {
      failureModes.push("unanswered_customer_question");
    }
    helpfulnessScore = Math.max(
      0,
      Math.min(100, Math.round(avgConf * 100 - unknownTurns * 15))
    );
  }

  // 4. Objection handling score
  const objections = (input.salesSignals ?? []).filter(
    (s) => s.signal_category === "objection"
  );
  let objectionHandlingScore = 100;
  if (objections.length > 0) {
    const resolvedObj = objections.filter((o) => o.resolved).length;
    if (outcome === "converted") {
      objectionHandlingScore = 100;
    } else if (resolvedObj > 0) {
      objectionHandlingScore = Math.round((resolvedObj / objections.length) * 100);
    } else {
      objectionHandlingScore = 45;
      failureModes.push(`unhandled_${objections[0].signal_type}`);
    }
  }

  // Bonus / penalty for business outcome
  const outcomeBonus =
    outcome === "converted" ? 10 : outcome === "resolved" ? 5 : outcome === "abandoned" ? -10 : 0;

  const overallScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(
        groundingScore * 0.35 +
          helpfulnessScore * 0.4 +
          objectionHandlingScore * 0.25 +
          outcomeBonus
      )
    )
  );

  // Actionable improvement suggestion
  let improvementSuggestion =
    "Conversation performed strongly with grounded, high-confidence responses.";
  if (failureModes.includes("unanswered_customer_question")) {
    improvementSuggestion =
      "Add an FAQ or product detail covering the unanswered customer question so HARMEK resolves it natively next time.";
  } else if (failureModes.includes("low_knowledge_grounding")) {
    improvementSuggestion =
      "Enrich your catalog descriptions, delivery info, or return policy so replies cite verified workspace records.";
  } else if (failureModes.some((f) => f.startsWith("unhandled_"))) {
    improvementSuggestion =
      "Add verified objection-handling FAQs (e.g., warranty, value breakdown, or budget-friendly alternatives) to improve conversion.";
  }

  return {
    outcome,
    groundingScore,
    helpfulnessScore,
    objectionHandlingScore,
    overallScore,
    failureModes,
    improvementSuggestion,
  };
}

/**
 * Executes a single regression evaluation test case against the Native HARMEK Engine.
 */
export function runEvalTestCase(input: {
  testCase: Pick<
    EvalTestCase,
    "id" | "customer_prompt" | "expected_intent" | "expected_facts" | "forbidden_claims"
  >;
  assistant: Pick<Assistant, "name">;
  settings: AssistantSettings;
  knowledge: WorkspaceKnowledgeBundle;
}): EvalCaseRunResult {
  const result = runNativeSageEngine({
    message: input.testCase.customer_prompt,
    assistant: input.assistant,
    settings: input.settings,
    knowledge: input.knowledge,
  });

  const lowerReply = result.reply.toLowerCase();
  const missingFacts = (input.testCase.expected_facts ?? []).filter(
    (fact) => fact.trim() && !lowerReply.includes(fact.trim().toLowerCase())
  );
  const violatedClaims = (input.testCase.forbidden_claims ?? []).filter(
    (claim) => claim.trim() && lowerReply.includes(claim.trim().toLowerCase())
  );

  const totalChecks =
    1 + (input.testCase.expected_facts?.length ?? 0) + (input.testCase.forbidden_claims?.length ?? 0);
  let passedChecks = 0;

  if (!input.testCase.expected_intent || result.intent === input.testCase.expected_intent) {
    passedChecks += 1;
  }
  passedChecks += (input.testCase.expected_facts?.length ?? 0) - missingFacts.length;
  passedChecks += (input.testCase.forbidden_claims?.length ?? 0) - violatedClaims.length;

  const score = Math.round((passedChecks / Math.max(1, totalChecks)) * 100);
  const passed = missingFacts.length === 0 && violatedClaims.length === 0 && score >= 75;

  return {
    testCaseId: input.testCase.id,
    passed,
    score,
    actualIntent: result.intent,
    actualReply: result.reply,
    missingFacts,
    violatedClaims,
  };
}
