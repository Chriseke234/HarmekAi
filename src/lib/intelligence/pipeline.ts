/**
 * Server-side Six-Capability Intelligence Pipeline
 *
 * Bridges Supabase persistence with the pure intelligence engines so any live
 * channel (Website Widget, WhatsApp, Simulator) can load cross-session context
 * before routing and persist memories, customer profiles, affinities, sales
 * signals, and autonomous follow-up schedules after routing.
 */

import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AssistantSettings,
  Contact,
  ContactMemory,
  CustomerIntelligenceProfile,
  ProductAffinity,
} from "@/types/database";
import type { RouterOutput } from "./router";
import { reconcileContactMemories } from "./memory/manager";
import {
  isFollowupOptOutMessage,
  planAutonomousFollowup,
} from "../followups/planner";

export interface ContactIntelligenceContext {
  contactMemories: ContactMemory[];
  customerProfile: CustomerIntelligenceProfile | null;
  contactAffinities: ProductAffinity[];
  coOccurrenceScores: Record<string, number>;
}

/**
 * Loads cross-session memories, customer profile, and product affinities for a contact.
 */
export async function loadContactIntelligenceContext(
  supabase: SupabaseClient,
  workspaceId: string,
  contactId: string | null
): Promise<ContactIntelligenceContext> {
  if (!contactId) {
    return {
      contactMemories: [],
      customerProfile: null,
      contactAffinities: [],
      coOccurrenceScores: {},
    };
  }

  const [memRes, profRes, affRes, popRes] = await Promise.all([
    supabase
      .from("contact_memories")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("contact_id", contactId)
      .eq("is_active", true)
      .order("confidence", { ascending: false })
      .limit(20),
    supabase
      .from("customer_intelligence_profiles")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("contact_id", contactId)
      .maybeSingle(),
    supabase
      .from("product_affinities")
      .select("*")
      .eq("workspace_id", workspaceId)
      .eq("contact_id", contactId)
      .order("affinity_score", { ascending: false })
      .limit(20),
    supabase
      .from("product_affinities")
      .select("item_id, interaction_count")
      .eq("workspace_id", workspaceId)
      .limit(200),
  ]);

  // Compute normalized co-occurrence / popularity scores (0-100) across the workspace
  const counts: Record<string, number> = {};
  let maxCount = 1;
  for (const row of (popRes.data ?? []) as Array<{ item_id: string; interaction_count: number }>) {
    counts[row.item_id] = (counts[row.item_id] ?? 0) + (row.interaction_count ?? 1);
    if (counts[row.item_id] > maxCount) maxCount = counts[row.item_id];
  }
  const coOccurrenceScores: Record<string, number> = {};
  for (const [id, count] of Object.entries(counts)) {
    coOccurrenceScores[id] = Math.round((count / maxCount) * 100);
  }

  return {
    contactMemories: (memRes.data ?? []) as ContactMemory[],
    customerProfile: (profRes.data as CustomerIntelligenceProfile | null) ?? null,
    contactAffinities: (affRes.data ?? []) as ProductAffinity[],
    coOccurrenceScores,
  };
}

/**
 * Persists all six-capability intelligence artifacts after an inbound customer turn.
 * Safe and non-blocking: errors are caught and logged without breaking the customer reply.
 */
export async function persistTurnIntelligence(input: {
  supabase: SupabaseClient;
  workspaceId: string;
  conversationId: string;
  contactId: string | null;
  customerMessage: string;
  customerMessageId?: string | null;
  channel: "website" | "whatsapp" | "email";
  businessName: string;
  assistantName: string;
  settings: AssistantSettings;
  routerResult: RouterOutput;
  existingContext: ContactIntelligenceContext;
  contact?: Pick<Contact, "full_name" | "consent_preferences"> | null;
  saleCompleted?: boolean;
  humanTakeover?: boolean;
}): Promise<void> {
  const { supabase, workspaceId, conversationId, contactId, routerResult } = input;

  try {
    // 1. Cancel any pending scheduled follow-ups since the customer just replied (or opted out)
    const optedOut = isFollowupOptOutMessage(input.customerMessage);
    await supabase
      .from("followup_schedules")
      .update({
        status: optedOut ? "cancelled_opted_out" : "cancelled_replied",
        stop_reason: optedOut
          ? "Customer explicitly opted out."
          : "Customer replied to conversation.",
      })
      .eq("workspace_id", workspaceId)
      .eq("conversation_id", conversationId)
      .eq("status", "scheduled");

    if (optedOut && contactId) {
      await supabase
        .from("contacts")
        .update({
          consent_preferences: {
            ...(input.contact?.consent_preferences ?? {}),
            follow_up_messages: false,
          },
        })
        .eq("id", contactId)
        .eq("workspace_id", workspaceId);
    }

    // 2. Reconcile & persist Contextual Memories (temporal superseding)
    if (contactId && routerResult.extractedMemories && routerResult.extractedMemories.length > 0) {
      const plan = reconcileContactMemories(
        input.existingContext.contactMemories,
        routerResult.extractedMemories
      );

      for (const candidate of plan.toInsert) {
        const { data: inserted } = await supabase
          .from("contact_memories")
          .insert({
            workspace_id: workspaceId,
            contact_id: contactId,
            source_conversation_id: conversationId,
            memory_type: candidate.memoryType,
            memory_key: candidate.memoryKey,
            memory_value: candidate.memoryValue,
            structured_value: candidate.structuredValue,
            confidence: candidate.confidence,
            is_active: true,
          })
          .select("id")
          .single();

        const superseded = plan.toSupersede.find((s) => s.replacedByKey === candidate.memoryKey);
        if (superseded && inserted?.id) {
          await supabase
            .from("contact_memories")
            .update({ is_active: false, superseded_by: inserted.id })
            .eq("id", superseded.existingId)
            .eq("workspace_id", workspaceId);
        }
      }
    }

    // 3. Upsert Customer Intelligence Profile
    if (contactId && routerResult.customerIntelligence) {
      const ci = routerResult.customerIntelligence;
      await supabase.from("customer_intelligence_profiles").upsert(
        {
          workspace_id: workspaceId,
          contact_id: contactId,
          budget_min: ci.budgetMin,
          budget_max: ci.budgetMax,
          budget_currency: ci.budgetCurrency,
          price_sensitivity: ci.priceSensitivity,
          buying_intent_score: ci.buyingIntentScore,
          buying_stage: ci.buyingStage,
          stated_preferences: ci.statedPreferences,
          primary_goals: ci.primaryGoals,
          last_analyzed_at: new Date().toISOString(),
        },
        { onConflict: "workspace_id,contact_id" }
      );
    }

    // 4. Update Product/Service Affinity
    const refItem = routerResult.updatedState.lastReferencedItem;
    if (contactId && refItem && (refItem.type === "product" || refItem.type === "service")) {
      const existingAff = input.existingContext.contactAffinities.find(
        (a) => a.item_id === refItem.id && a.item_type === refItem.type
      );
      const hasPriceObj = (routerResult.salesSignals ?? []).some(
        (s) => s.signalType === "price_objection"
      );
      const signalType = hasPriceObj
        ? "objected_price"
        : routerResult.intent === "order_intent"
          ? "requested_order"
          : routerResult.intent === "product_price"
            ? "asked_price"
            : "viewed";

      const scoreBoost =
        signalType === "requested_order" ? 30 : signalType === "asked_price" ? 18 : 10;

      await supabase.from("product_affinities").upsert(
        {
          workspace_id: workspaceId,
          contact_id: contactId,
          item_type: refItem.type,
          item_id: refItem.id,
          item_name: refItem.name,
          interaction_count: (existingAff?.interaction_count ?? 0) + 1,
          affinity_score: Math.min(100, Number(existingAff?.affinity_score ?? 0) + scoreBoost),
          last_signal_type: signalType,
        },
        { onConflict: "workspace_id,contact_id,item_type,item_id" }
      );
    }

    // 5. Persist Sales Intelligence Signals
    if (routerResult.salesSignals && routerResult.salesSignals.length > 0) {
      await supabase.from("sales_signals").insert(
        routerResult.salesSignals.map((sig) => ({
          workspace_id: workspaceId,
          conversation_id: conversationId,
          contact_id: contactId,
          message_id: input.customerMessageId ?? null,
          signal_category: sig.signalCategory,
          signal_type: sig.signalType,
          strength: sig.strength,
          excerpt: sig.excerpt,
          recommended_playbook: sig.recommendedPlaybook,
        }))
      );
    }

    // 6. Plan Autonomous Follow-Up (only if not opted out)
    if (!optedOut) {
      const { count: priorAttempts } = await supabase
        .from("followup_schedules")
        .select("id", { count: "exact", head: true })
        .eq("workspace_id", workspaceId)
        .eq("conversation_id", conversationId)
        .eq("status", "sent");

      const plan = planAutonomousFollowup({
        settings: input.settings,
        contact: input.contact,
        customerProfile: routerResult.customerIntelligence
          ? { buying_intent_score: routerResult.customerIntelligence.buyingIntentScore }
          : input.existingContext.customerProfile,
        salesSignals: routerResult.salesSignals,
        activeMemories: input.existingContext.contactMemories,
        referencedItemName: refItem?.name ?? null,
        businessName: input.businessName,
        assistantName: input.assistantName,
        saleCompleted: input.saleCompleted,
        humanTakeover: input.humanTakeover,
        existingAttemptsCount: priorAttempts ?? 0,
      });

      if (plan.shouldSchedule && plan.scheduledFor && plan.draftMessage && plan.triggerReason) {
        await supabase.from("followup_schedules").insert({
          workspace_id: workspaceId,
          conversation_id: conversationId,
          contact_id: contactId,
          channel: input.channel,
          trigger_reason: plan.triggerReason,
          scheduled_for: plan.scheduledFor,
          attempt_number: (priorAttempts ?? 0) + 1,
          max_attempts: plan.maxAttempts ?? 2,
          draft_message: plan.draftMessage,
          status: "scheduled",
        });
      }
    }
  } catch (err) {
    console.error("[HARMEK Intelligence Pipeline] Non-fatal persistence error:", err);
  }
}
