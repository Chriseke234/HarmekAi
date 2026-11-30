/**
 * Capability 4: Sales Intelligence Engine
 *
 * Recognizes buying signals, customer objections (price, trust, timing, fit,
 * competitor), upsell opportunities, and churn risks in real time, and produces
 * grounded, verified-fact response playbooks.
 */

import type { SalesSignalCategory } from "@/types/database";

export interface DetectedSalesSignal {
  signalCategory: SalesSignalCategory;
  signalType: string;
  strength: number;
  excerpt: string;
  recommendedPlaybook: string;
}

interface SignalRule {
  category: SalesSignalCategory;
  type: string;
  strength: number;
  patterns: RegExp[];
  playbook: string;
}

const SALES_SIGNAL_RULES: SignalRule[] = [
  {
    category: "buying_signal",
    type: "ready_to_buy",
    strength: 92,
    patterns: [
      /\b(i\s+want\s+to\s+(?:buy|order|purchase|book)|how\s+do\s+i\s+pay|send\s+(?:me\s+)?(?:the\s+)?(?:payment\s+link|invoice|account)|ready\s+to\s+order|place\s+(?:my|an)\s+order)\b/i,
    ],
    playbook:
      "Confirm exact item availability and verified price, then collect name/contact or share the verified checkout/booking step immediately.",
  },
  {
    category: "buying_signal",
    type: "urgency_signal",
    strength: 80,
    patterns: [
      /\b(need\s+it\s+(?:today|tomorrow|asap|urgently)|same[\s-]day\s+delivery|how\s+fast\s+can\s+you\s+deliver)\b/i,
    ],
    playbook:
      "Lead with verified delivery turnaround time and confirm immediate stock availability.",
  },
  {
    category: "upsell_opportunity",
    type: "bulk_or_bundle_enquiry",
    strength: 85,
    patterns: [
      /\b(bulk|wholesale|multiple|bundle|package\s+deal|for\s+my\s+(?:team|company|office)|(\d{2,4})\s+(?:units?|pieces?|seats?))\b/i,
    ],
    playbook:
      "Highlight complementary products/packages from the verified catalog and offer human sales handoff for custom volume quotes.",
  },
  {
    category: "objection",
    type: "price_objection",
    strength: 78,
    patterns: [
      /\b(too\s+expensive|over\s+my\s+budget|price\s+is\s+(?:too\s+)?high|can\s+you\s+(?:reduce|discount|lower)|cheaper\s+option|out\s+of\s+budget|costly)\b/i,
    ],
    playbook:
      "Acknowledge budget respectfully without inventing unverified discounts; highlight verified value or recommend a lower-priced item from the catalog.",
  },
  {
    category: "objection",
    type: "trust_objection",
    strength: 74,
    patterns: [
      /\b(is\s+it\s+(?:legit|original|authentic|genuine)|warranty|guarantee|refund\s+policy|what\s+if\s+it\s+doesn'?t\s+work|scam|trust)\b/i,
    ],
    playbook:
      "Cite the workspace's verified return/warranty policy and business contact details directly to build confidence.",
  },
  {
    category: "objection",
    type: "timing_objection",
    strength: 62,
    patterns: [
      /\b(not\s+right\s+now|maybe\s+later|next\s+month|need\s+to\s+think|let\s+me\s+check\s+with|still\s+deciding)\b/i,
    ],
    playbook:
      "Respect their timeline, summarize the key verified facts for easy reference, and schedule a low-friction follow-up only if consented.",
  },
  {
    category: "objection",
    type: "competitor_comparison",
    strength: 70,
    patterns: [
      /\b(cheaper\s+elsewhere|other\s+vendor|competitor|compared\s+to|why\s+should\s+i\s+choose\s+you)\b/i,
    ],
    playbook:
      "Focus on verified differentiators from the business profile (quality, delivery speed, support) without making unverified claims about competitors.",
  },
  {
    category: "churn_risk",
    type: "frustration_or_opt_out",
    strength: 88,
    patterns: [
      /\b(cancel\s+my\s+order|never\s+mind|forget\s+it|terrible\s+service|stop\s+messaging|unsubscribe|not\s+interested\s+anymore)\b/i,
    ],
    playbook:
      "Immediately halt automated follow-ups, apologize empathetically, and offer direct escalation to a human team member.",
  },
];

/**
 * Analyzes an inbound customer message for buying signals, objections,
 * upsell opportunities, and churn risks.
 */
export function detectSalesSignals(message: string): DetectedSalesSignal[] {
  const trimmed = message.trim();
  if (!trimmed) return [];

  const detected: DetectedSalesSignal[] = [];

  for (const rule of SALES_SIGNAL_RULES) {
    for (const pattern of rule.patterns) {
      const match = trimmed.match(pattern);
      if (match) {
        detected.push({
          signalCategory: rule.category,
          signalType: rule.type,
          strength: rule.strength,
          excerpt: trimmed.slice(0, 180),
          recommendedPlaybook: rule.playbook,
        });
        break;
      }
    }
  }

  return detected.sort((a, b) => b.strength - a.strength);
}

/**
 * Produces a concise, grounded objection-handling addendum for the Native Engine
 * when a customer raises a clear price, trust, or timing objection.
 */
export function buildGroundedObjectionGuidance(
  signals: DetectedSalesSignal[],
  context: {
    returnPolicy?: string | null;
    lowerPricedAlternative?: { name: string; formattedPrice: string } | null;
  }
): string | null {
  const primaryObjection = signals.find((s) => s.signalCategory === "objection");
  if (!primaryObjection) return null;

  if (primaryObjection.signalType === "price_objection") {
    if (context.lowerPricedAlternative) {
      return `If you're looking for a more budget-friendly option, we also have **${context.lowerPricedAlternative.name}** (${context.lowerPricedAlternative.formattedPrice}).`;
    }
    return "I understand budget is important. Let me know your target budget range and I can check which verified options fit best.";
  }

  if (primaryObjection.signalType === "trust_objection" && context.returnPolicy?.trim()) {
    return `For peace of mind, here is our verified policy: ${context.returnPolicy.trim()}`;
  }

  if (primaryObjection.signalType === "timing_objection") {
    return "No rush at all — feel free to reach back out whenever you're ready, and I'll pick up right where we left off.";
  }

  return null;
}
