/**
 * Capability 5: Autonomous Follow-Up Engine
 *
 * Decides:
 *  1. WHEN to follow up (respecting workspace opt-in, contact consent, delay, and quiet hours).
 *  2. WHAT to say (grounded in the actual product/memory from the conversation — never generic spam).
 *  3. WHEN TO STOP (hard stop rules: customer replied, opted out, converted, or hit max attempts).
 *
 * Designed to run via Vercel Cron (/api/cron/followups) with a clean
 * FollowupDispatcherAdapter seam for future Inngest / Trigger.dev scaling.
 */

import type {
  AssistantSettings,
  Contact,
  ContactMemory,
  CustomerIntelligenceProfile,
  FollowupSchedule,
  FollowupStatus,
  FollowupTriggerReason,
} from "@/types/database";
import type { DetectedSalesSignal } from "../intelligence/sales/detector";

export interface FollowupDecision {
  shouldSchedule: boolean;
  reason: string;
  triggerReason?: FollowupTriggerReason;
  scheduledFor?: string;
  draftMessage?: string;
  maxAttempts?: number;
}

export interface StopEvaluationResult {
  shouldStop: boolean;
  newStatus?: FollowupStatus;
  stopReason?: string;
}

/** Optional seam for pluggable durable schedulers (e.g. Inngest). */
export interface FollowupDispatcherAdapter {
  name: string;
  enqueue(schedule: FollowupSchedule): Promise<void>;
}

const OPT_OUT_PATTERN =
  /\b(stop|unsubscribe|do\s+not\s+(?:message|contact|text|follow\s+up)|leave\s+me\s+alone|not\s+interested|remove\s+me|opt\s+out)\b/i;

/**
 * Checks whether an inbound customer message explicitly opts out of follow-ups.
 */
export function isFollowupOptOutMessage(message: string): boolean {
  return OPT_OUT_PATTERN.test(message.trim());
}

/**
 * Adjusts a target timestamp to fall outside the workspace's quiet hours (UTC hour).
 */
export function adjustForQuietHours(
  targetDate: Date,
  quietHours?: { start: number; end: number } | null
): Date {
  const start = quietHours?.start ?? 21;
  const end = quietHours?.end ?? 8;
  const adjusted = new Date(targetDate.getTime());
  const hour = adjusted.getUTCHours();

  const inQuietHours =
    start > end ? hour >= start || hour < end : hour >= start && hour < end;

  if (inQuietHours) {
    if (start > end && hour >= start) {
      adjusted.setUTCDate(adjusted.getUTCDate() + 1);
    }
    adjusted.setUTCHours(end, 15, 0, 0);
  }
  return adjusted;
}

/**
 * Evaluates whether a new autonomous follow-up should be scheduled after an assistant turn.
 */
export function planAutonomousFollowup(input: {
  settings: Pick<
    AssistantSettings,
    | "auto_followup_enabled"
    | "followup_max_attempts"
    | "followup_min_delay_hours"
    | "followup_quiet_hours"
  >;
  contact?: Pick<Contact, "full_name" | "consent_preferences"> | null;
  customerProfile?: Partial<CustomerIntelligenceProfile> | null;
  salesSignals?: DetectedSalesSignal[];
  activeMemories?: Pick<ContactMemory, "memory_type" | "memory_value" | "is_active">[];
  referencedItemName?: string | null;
  businessName: string;
  assistantName: string;
  saleCompleted?: boolean;
  humanTakeover?: boolean;
  existingAttemptsCount?: number;
  now?: Date;
}): FollowupDecision {
  if (!input.settings.auto_followup_enabled) {
    return { shouldSchedule: false, reason: "Autonomous follow-up is disabled in workspace settings." };
  }

  if (input.humanTakeover) {
    return { shouldSchedule: false, reason: "Conversation is currently owned by a human agent." };
  }

  if (input.saleCompleted) {
    return { shouldSchedule: false, reason: "Sale already completed; follow-up unnecessary." };
  }

  // Respect explicit opt-out in contact consent preferences
  if (input.contact?.consent_preferences?.follow_up_messages === false) {
    return { shouldSchedule: false, reason: "Contact opted out of follow-up messages." };
  }

  // Never schedule if churn/opt-out signal fired
  const hasChurnOrOptOut = (input.salesSignals ?? []).some(
    (s) => s.signalCategory === "churn_risk"
  );
  if (hasChurnOrOptOut) {
    return { shouldSchedule: false, reason: "Churn or opt-out signal detected; halting follow-ups." };
  }

  const maxAttempts = Math.max(1, Math.min(5, input.settings.followup_max_attempts ?? 2));
  const priorAttempts = input.existingAttemptsCount ?? 0;
  if (priorAttempts >= maxAttempts) {
    return { shouldSchedule: false, reason: `Maximum follow-up attempts (${maxAttempts}) already reached.` };
  }

  // Determine trigger reason
  const intentScore = input.customerProfile?.buying_intent_score ?? 0;
  const hasObjection = (input.salesSignals ?? []).some((s) => s.signalCategory === "objection");
  const hasBuyingSignal = (input.salesSignals ?? []).some((s) => s.signalCategory === "buying_signal");

  let triggerReason: FollowupTriggerReason | null = null;
  if (hasBuyingSignal || intentScore >= 65) {
    triggerReason = "abandoned_high_intent";
  } else if (hasObjection) {
    triggerReason = "post_objection_checkin";
  } else if (input.referencedItemName && intentScore >= 40) {
    triggerReason = "unanswered_quote";
  }

  if (!triggerReason) {
    return { shouldSchedule: false, reason: "Buying intent is not yet high enough to warrant a follow-up." };
  }

  const delayHours = Math.max(1, input.settings.followup_min_delay_hours ?? 24);
  const now = input.now ?? new Date();
  const rawTarget = new Date(now.getTime() + delayHours * 60 * 60 * 1000);
  const scheduledFor = adjustForQuietHours(rawTarget, input.settings.followup_quiet_hours);

  // Compose personalized, grounded follow-up message
  const firstName = input.contact?.full_name?.trim().split(/\s+/)[0];
  const greeting = firstName ? `Hi ${firstName}` : "Hi there";
  const itemPhrase = input.referencedItemName
    ? `regarding **${input.referencedItemName}**`
    : `about your recent enquiry with ${input.businessName}`;

  let draftMessage = "";
  if (triggerReason === "abandoned_high_intent") {
    draftMessage = `${greeting}, this is ${input.assistantName} from ${input.businessName}. Just checking in ${itemPhrase} — would you like to complete your order or have any remaining questions answered? Reply "STOP" anytime if you'd prefer no follow-ups.`;
  } else if (triggerReason === "post_objection_checkin") {
    draftMessage = `${greeting}, checking back in from ${input.businessName} ${itemPhrase}. If you'd like to explore another option that better fits your needs or budget, I'm right here to help. Reply "STOP" anytime to opt out.`;
  } else {
    draftMessage = `${greeting}, following up from ${input.businessName} ${itemPhrase}. Let me know if you need any more verified details or delivery information. Reply "STOP" anytime to opt out.`;
  }

  return {
    shouldSchedule: true,
    reason: `Scheduled (${triggerReason}) for ${scheduledFor.toISOString()}.`,
    triggerReason,
    scheduledFor: scheduledFor.toISOString(),
    draftMessage,
    maxAttempts,
  };
}

/**
 * Evaluates hard stop rules before sending a scheduled follow-up.
 */
export function evaluateFollowupStopRules(input: {
  schedule: Pick<FollowupSchedule, "attempt_number" | "max_attempts" | "created_at">;
  lastCustomerMessageAt?: string | null;
  customerOptedOut?: boolean;
  saleCompleted?: boolean;
  humanTakeover?: boolean;
}): StopEvaluationResult {
  if (input.customerOptedOut) {
    return {
      shouldStop: true,
      newStatus: "cancelled_opted_out",
      stopReason: "Contact opted out of follow-ups.",
    };
  }

  if (input.saleCompleted) {
    return {
      shouldStop: true,
      newStatus: "cancelled_converted",
      stopReason: "Customer already converted.",
    };
  }

  if (input.humanTakeover) {
    return {
      shouldStop: true,
      newStatus: "cancelled_replied",
      stopReason: "Conversation handed over to a human agent.",
    };
  }

  if (
    input.lastCustomerMessageAt &&
    new Date(input.lastCustomerMessageAt).getTime() > new Date(input.schedule.created_at).getTime()
  ) {
    return {
      shouldStop: true,
      newStatus: "cancelled_replied",
      stopReason: "Customer replied before scheduled follow-up time.",
    };
  }

  if (input.schedule.attempt_number > input.schedule.max_attempts) {
    return {
      shouldStop: true,
      newStatus: "stopped_max_attempts",
      stopReason: `Reached maximum attempts (${input.schedule.max_attempts}).`,
    };
  }

  return { shouldStop: false };
}
