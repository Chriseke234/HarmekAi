/**
 * Autonomous Follow-Up Cron Executor (/api/cron/followups)
 *
 * Triggered hourly by Vercel Cron (vercel.json).
 * Enforces hard stop-rules (replied, opted out, converted, human takeover,
 * max attempts) before sending any follow-up message.
 */

import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { evaluateFollowupStopRules } from "@/lib/followups/planner";
import type { FollowupSchedule } from "@/types/database";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = createSupabaseAdminClient();
  const nowIso = new Date().toISOString();

  const { data: dueSchedules, error } = await supabase
    .from("followup_schedules")
    .select("*")
    .eq("status", "scheduled")
    .lte("scheduled_for", nowIso)
    .order("scheduled_for", { ascending: true })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  let sentCount = 0;
  let stoppedCount = 0;

  for (const schedule of (dueSchedules ?? []) as FollowupSchedule[]) {
    const [convRes, contactRes, lastMsgRes] = await Promise.all([
      supabase
        .from("conversations")
        .select("id, human_takeover, sale_completed, status")
        .eq("id", schedule.conversation_id)
        .single(),
      schedule.contact_id
        ? supabase
            .from("contacts")
            .select("id, consent_preferences")
            .eq("id", schedule.contact_id)
            .single()
        : Promise.resolve({ data: null }),
      supabase
        .from("messages")
        .select("created_at")
        .eq("conversation_id", schedule.conversation_id)
        .eq("sender_type", "customer")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const conv = convRes.data;
    const contact = contactRes.data as { consent_preferences?: { follow_up_messages?: boolean } } | null;
    const stopCheck = evaluateFollowupStopRules({
      schedule,
      lastCustomerMessageAt: lastMsgRes.data?.created_at ?? null,
      customerOptedOut: contact?.consent_preferences?.follow_up_messages === false,
      saleCompleted: Boolean(conv?.sale_completed),
      humanTakeover: Boolean(conv?.human_takeover || conv?.status === "assigned"),
    });

    if (stopCheck.shouldStop) {
      await supabase
        .from("followup_schedules")
        .update({
          status: stopCheck.newStatus ?? "stopped_max_attempts",
          stop_reason: stopCheck.stopReason ?? "Stopped by guardrail.",
        })
        .eq("id", schedule.id);
      stoppedCount += 1;
      continue;
    }

    // Record the autonomous follow-up message in the conversation timeline
    await supabase.from("messages").insert({
      workspace_id: schedule.workspace_id,
      conversation_id: schedule.conversation_id,
      sender_type: "assistant",
      content: schedule.draft_message,
      intelligence_mode: "native",
      intent: "autonomous_followup",
      confidence: 0.9,
      knowledge_source_refs: [],
    });

    await supabase
      .from("followup_schedules")
      .update({
        status: "sent",
        sent_at: new Date().toISOString(),
      })
      .eq("id", schedule.id);

    await supabase
      .from("conversations")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", schedule.conversation_id);

    sentCount += 1;
  }

  return NextResponse.json({
    processed: (dueSchedules ?? []).length,
    sent: sentCount,
    stopped: stoppedCount,
  });
}
