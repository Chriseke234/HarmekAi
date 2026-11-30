/**
 * Workspace Intelligence & Continuous Improvement API
 *
 * GET  /api/dashboard/intelligence?section=overview|contacts|followups|evaluations|promptfoo
 * POST /api/dashboard/intelligence  (actions: run_evaluations, run_test_suite, create_test_case, cancel_followup, archive_memory)
 */

import { NextResponse } from "next/server";
import { requireWorkspaceAccess } from "@/lib/security/auth";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { evaluateConversation, runEvalTestCase } from "@/lib/evaluations/evaluator";
import { exportPromptfooYaml } from "@/lib/evaluations/promptfoo-exporter";
import type {
  Assistant,
  AssistantSettings,
  BusinessProfile,
  Conversation,
  EvalTestCase,
  FaqItem,
  KnowledgeSource,
  Message,
  Product,
  SalesSignal,
  Service,
} from "@/types/database";

export async function GET(request: Request) {
  const auth = await requireWorkspaceAccess(["owner", "admin", "agent"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  const supabase = await createSupabaseServerClient();
  const { searchParams } = new URL(request.url);
  const section = searchParams.get("section") ?? "overview";
  const workspaceId = auth.context.workspace.id;

  if (section === "promptfoo") {
    const { data: testCases } = await supabase
      .from("eval_test_cases")
      .select("*")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false });

    const yaml = exportPromptfooYaml({
      workspaceName: auth.context.workspace.name,
      testCases: (testCases ?? []) as EvalTestCase[],
    });

    return new NextResponse(yaml, {
      status: 200,
      headers: {
        "Content-Type": "text/yaml; charset=utf-8",
        "Content-Disposition": `attachment; filename="harmek-${auth.context.workspace.slug}-promptfoo.yaml"`,
      },
    });
  }

  const [profilesRes, memoriesRes, signalsRes, followupsRes, evalsRes, casesRes, settingsRes] =
    await Promise.all([
      supabase
        .from("customer_intelligence_profiles")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("buying_intent_score", { ascending: false })
        .limit(100),
      supabase
        .from("contact_memories")
        .select("*")
        .eq("workspace_id", workspaceId)
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("sales_signals")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("followup_schedules")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("scheduled_for", { ascending: false })
        .limit(100),
      supabase
        .from("conversation_evaluations")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("evaluated_at", { ascending: false })
        .limit(100),
      supabase
        .from("eval_test_cases")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("assistant_settings")
        .select(
          "auto_followup_enabled, followup_max_attempts, followup_min_delay_hours, followup_quiet_hours"
        )
        .eq("workspace_id", workspaceId)
        .maybeSingle(),
    ]);

  return NextResponse.json({
    profiles: profilesRes.data ?? [],
    memories: memoriesRes.data ?? [],
    salesSignals: signalsRes.data ?? [],
    followups: followupsRes.data ?? [],
    evaluations: evalsRes.data ?? [],
    testCases: casesRes.data ?? [],
    followupSettings: settingsRes.data ?? {
      auto_followup_enabled: false,
      followup_max_attempts: 2,
      followup_min_delay_hours: 24,
      followup_quiet_hours: { start: 21, end: 8 },
    },
  });
}

export async function POST(request: Request) {
  const auth = await requireWorkspaceAccess(["owner", "admin", "agent"]);
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }
  try {
    const supabase = await createSupabaseServerClient();
    const workspaceId = auth.context.workspace.id;
    const body = (await request.json()) as Record<string, unknown>;
    const action = String(body.action ?? "");

    if (action === "update_followup_settings") {
      const enabled = Boolean(body.auto_followup_enabled);
      const maxAttempts = Math.max(1, Math.min(5, Number(body.followup_max_attempts ?? 2)));
      const minDelay = Math.max(1, Math.min(168, Number(body.followup_min_delay_hours ?? 24)));
      await supabase
        .from("assistant_settings")
        .update({
          auto_followup_enabled: enabled,
          followup_max_attempts: maxAttempts,
          followup_min_delay_hours: minDelay,
        })
        .eq("workspace_id", workspaceId);
      return NextResponse.json({ ok: true });
    }

    if (action === "cancel_followup" && typeof body.followupId === "string") {
      await supabase
        .from("followup_schedules")
        .update({
          status: "cancelled_opted_out",
          stop_reason: "Manually paused by workspace staff.",
        })
        .eq("id", body.followupId)
        .eq("workspace_id", workspaceId);
      return NextResponse.json({ ok: true });
    }

    if (action === "archive_memory" && typeof body.memoryId === "string") {
      await supabase
        .from("contact_memories")
        .update({ is_active: false })
        .eq("id", body.memoryId)
        .eq("workspace_id", workspaceId);
      return NextResponse.json({ ok: true });
    }

    if (action === "create_test_case") {
      const title = String(body.title ?? "Customer enquiry test").trim();
      const customerPrompt = String(body.customer_prompt ?? "").trim();
      if (!customerPrompt) {
        return NextResponse.json({ error: "customer_prompt is required" }, { status: 400 });
      }
      const expectedIntent = String(body.expected_intent ?? "general_enquiry").trim();
      const expectedFacts = Array.isArray(body.expected_facts)
        ? body.expected_facts.map(String).filter(Boolean)
        : [];
      const forbiddenClaims = Array.isArray(body.forbidden_claims)
        ? body.forbidden_claims.map(String).filter(Boolean)
        : [];

      const { data, error } = await supabase
        .from("eval_test_cases")
        .insert({
          workspace_id: workspaceId,
          title,
          customer_prompt: customerPrompt,
          expected_intent: expectedIntent,
          expected_facts: expectedFacts,
          forbidden_claims: forbiddenClaims,
        })
        .select("*")
        .single();

      if (error) return NextResponse.json({ error: error.message }, { status: 500 });
      return NextResponse.json({ testCase: data });
    }

    if (action === "run_evaluations") {
      const { data: conversations } = await supabase
        .from("conversations")
        .select("*")
        .eq("workspace_id", workspaceId)
        .order("last_message_at", { ascending: false })
        .limit(30);

      let evaluated = 0;
      for (const conv of (conversations ?? []) as Conversation[]) {
        const [msgRes, sigRes] = await Promise.all([
          supabase
            .from("messages")
            .select("*")
            .eq("conversation_id", conv.id)
            .eq("workspace_id", workspaceId)
            .order("created_at", { ascending: true }),
          supabase
            .from("sales_signals")
            .select("*")
            .eq("conversation_id", conv.id)
            .eq("workspace_id", workspaceId),
        ]);

        const msgs = (msgRes.data ?? []) as Message[];
        if (msgs.length === 0) continue;

        const result = evaluateConversation({
          conversation: conv,
          messages: msgs,
          salesSignals: (sigRes.data ?? []) as SalesSignal[],
        });

        await supabase.from("conversation_evaluations").upsert(
          {
            workspace_id: workspaceId,
            conversation_id: conv.id,
            outcome: result.outcome,
            grounding_score: result.groundingScore,
            helpfulness_score: result.helpfulnessScore,
            objection_handling_score: result.objectionHandlingScore,
            overall_score: result.overallScore,
            failure_modes: result.failureModes,
            improvement_suggestion: result.improvementSuggestion,
            evaluated_at: new Date().toISOString(),
          },
          { onConflict: "workspace_id,conversation_id" }
        );
        evaluated += 1;
      }

      return NextResponse.json({ evaluated });
    }

    if (action === "run_test_suite") {
      const [assistantRes, settingsRes, profileRes, productsRes, servicesRes, faqsRes, sourcesRes, casesRes] =
        await Promise.all([
          supabase.from("assistants").select("*").eq("workspace_id", workspaceId).single(),
          supabase.from("assistant_settings").select("*").eq("workspace_id", workspaceId).single(),
          supabase.from("business_profiles").select("*").eq("workspace_id", workspaceId).maybeSingle(),
          supabase.from("products").select("*").eq("workspace_id", workspaceId).eq("is_active", true),
          supabase.from("services").select("*").eq("workspace_id", workspaceId).eq("is_active", true),
          supabase.from("faqs").select("*").eq("workspace_id", workspaceId).eq("is_active", true),
          supabase.from("knowledge_sources").select("*").eq("workspace_id", workspaceId),
          supabase.from("eval_test_cases").select("*").eq("workspace_id", workspaceId),
        ]);

      const assistant = assistantRes.data as Assistant | null;
      const settings = settingsRes.data as AssistantSettings | null;
      if (!assistant || !settings) {
        return NextResponse.json({ error: "Assistant not configured" }, { status: 400 });
      }

      const knowledge = {
        businessProfile: (profileRes.data as BusinessProfile | null) ?? null,
        products: (productsRes.data ?? []) as Product[],
        services: (servicesRes.data ?? []) as Service[],
        faqs: (faqsRes.data ?? []) as FaqItem[],
        knowledgeSources: (sourcesRes.data ?? []) as KnowledgeSource[],
        knowledgeChunks: [],
      };

      const results = [];
      for (const tc of (casesRes.data ?? []) as EvalTestCase[]) {
        const res = runEvalTestCase({
          testCase: tc,
          assistant,
          settings,
          knowledge,
        });
        await supabase
          .from("eval_test_cases")
          .update({
            last_pass: res.passed,
            last_score: res.score,
            last_reply: res.actualReply.slice(0, 500),
            last_run_at: new Date().toISOString(),
          })
          .eq("id", tc.id)
          .eq("workspace_id", workspaceId);
        results.push(res);
      }

      return NextResponse.json({
        total: results.length,
        passed: results.filter((r) => r.passed).length,
        results,
      });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Request failed" },
      { status: 500 }
    );
  }
}
