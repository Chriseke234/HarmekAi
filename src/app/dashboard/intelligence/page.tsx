"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Archive,
  BrainCircuit,
  CheckCircle2,
  Clock,
  Download,
  PauseCircle,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type {
  ContactMemory,
  ConversationEvaluation,
  CustomerIntelligenceProfile,
  EvalTestCase,
  FollowupSchedule,
  SalesSignal,
} from "@/types/database";

type TabKey = "customer" | "sales" | "followups" | "evaluations";

interface IntelligencePayload {
  profiles: CustomerIntelligenceProfile[];
  memories: ContactMemory[];
  salesSignals: SalesSignal[];
  followups: FollowupSchedule[];
  evaluations: ConversationEvaluation[];
  testCases: EvalTestCase[];
  followupSettings: {
    auto_followup_enabled: boolean;
    followup_max_attempts: number;
    followup_min_delay_hours: number;
    followup_quiet_hours: { start: number; end: number };
  };
}

export default function IntelligenceHubPage() {
  const [tab, setTab] = useState<TabKey>("customer");
  const [data, setData] = useState<IntelligencePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Follow-up settings form state
  const [autoFollowup, setAutoFollowup] = useState(false);
  const [maxAttempts, setMaxAttempts] = useState(2);
  const [minDelayHours, setMinDelayHours] = useState(24);

  // New eval test case form state
  const [newTitle, setNewTitle] = useState("");
  const [newPrompt, setNewPrompt] = useState("");
  const [newFacts, setNewFacts] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard/intelligence");
      if (res.ok) {
        const json = (await res.json()) as IntelligencePayload;
        setData(json);
        setAutoFollowup(Boolean(json.followupSettings?.auto_followup_enabled));
        setMaxAttempts(json.followupSettings?.followup_max_attempts ?? 2);
        setMinDelayHours(json.followupSettings?.followup_min_delay_hours ?? 24);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function runAction(action: string, payload: Record<string, unknown> = {}) {
    setBusyAction(action);
    setFeedback(null);
    try {
      const res = await fetch("/api/dashboard/intelligence", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const json = (await res.json()) as Record<string, unknown>;
      if (!res.ok) {
        setFeedback(String(json.error ?? "Action failed."));
      } else {
        if (action === "run_evaluations") {
          setFeedback(`Evaluated ${json.evaluated ?? 0} recent conversations.`);
        } else if (action === "run_test_suite") {
          setFeedback(`Regression suite complete: ${json.passed ?? 0}/${json.total ?? 0} passed.`);
        } else if (action === "update_followup_settings") {
          setFeedback("Autonomous follow-up guardrails saved.");
        } else if (action === "create_test_case") {
          setNewTitle("");
          setNewPrompt("");
          setNewFacts("");
          setFeedback("Regression test case added.");
        } else {
          setFeedback("Updated successfully.");
        }
        await loadData();
      }
    } finally {
      setBusyAction(null);
    }
  }

  const avgScore =
    data && data.evaluations.length > 0
      ? Math.round(
          data.evaluations.reduce((acc, e) => acc + e.overall_score, 0) / data.evaluations.length
        )
      : null;

  const highIntentCount = (data?.profiles ?? []).filter((p) => p.buying_intent_score >= 65).length;
  const activeSignalsCount = (data?.salesSignals ?? []).filter((s) => !s.resolved).length;
  const scheduledFollowupsCount = (data?.followups ?? []).filter(
    (f) => f.status === "scheduled"
  ).length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[#8F8F8F]">
            Six-Capability Engine
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-tight text-[#FAFAFA]">
            Intelligence Hub
          </h1>
          <p className="mt-1.5 text-sm text-[#A3A3A3]">
            Customer intelligence, cross-session contextual memory, sales signals, autonomous
            follow-ups, and continuous evaluation — all running natively on your verified knowledge.
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void loadData()}
          disabled={loading}
          className="self-start sm:self-auto"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {feedback && (
        <div className="flex items-center gap-2.5 rounded-lg border border-[#383838] bg-[#1C1C1C] px-4 py-3 text-sm text-[#FAFAFA]">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FAFAFA]" />
          <span>{feedback}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-[#262626] bg-[#121212] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#8F8F8F]">High-Intent Customers</span>
            <Target className="h-4 w-4 text-[#A3A3A3]" />
          </div>
          <p className="mt-3 font-display text-3xl font-medium tabular-nums text-[#FAFAFA]">
            {highIntentCount}
          </p>
          <p className="mt-1 text-xs text-[#8F8F8F]">
            {(data?.memories ?? []).length} active contextual memories
          </p>
        </Card>

        <Card className="border-[#262626] bg-[#121212] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#8F8F8F]">Active Sales Signals</span>
            <TrendingUp className="h-4 w-4 text-[#A3A3A3]" />
          </div>
          <p className="mt-3 font-display text-3xl font-medium tabular-nums text-[#FAFAFA]">
            {activeSignalsCount}
          </p>
          <p className="mt-1 text-xs text-[#8F8F8F]">Buying signals, objections & upsells</p>
        </Card>

        <Card className="border-[#262626] bg-[#121212] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#8F8F8F]">Scheduled Follow-Ups</span>
            <Clock className="h-4 w-4 text-[#A3A3A3]" />
          </div>
          <p className="mt-3 font-display text-3xl font-medium tabular-nums text-[#FAFAFA]">
            {scheduledFollowupsCount}
          </p>
          <p className="mt-1 text-xs text-[#8F8F8F]">
            Auto-follow-up {autoFollowup ? "enabled" : "paused"}
          </p>
        </Card>

        <Card className="border-[#262626] bg-[#121212] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#8F8F8F]">Avg Evaluation Score</span>
            <Activity className="h-4 w-4 text-[#A3A3A3]" />
          </div>
          <p className="mt-3 font-display text-3xl font-medium tabular-nums text-[#FAFAFA]">
            {avgScore !== null ? `${avgScore}%` : "—"}
          </p>
          <p className="mt-1 text-xs text-[#8F8F8F]">
            {(data?.testCases ?? []).length} regression test cases
          </p>
        </Card>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#262626] pb-3">
        {(
          [
            { key: "customer", label: "Customer & Memory", icon: BrainCircuit },
            { key: "sales", label: "Sales Signals", icon: TrendingUp },
            { key: "followups", label: "Autonomous Follow-Ups", icon: Clock },
            { key: "evaluations", label: "Continuous Improvement", icon: ShieldCheck },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                active
                  ? "bg-[#FAFAFA] text-[#0A0A0A]"
                  : "border border-[#262626] bg-[#121212] text-[#A3A3A3] hover:text-[#FAFAFA]"
              }`}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Customer Intelligence & Contextual Memory */}
      {tab === "customer" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-[#262626] bg-[#121212] p-6">
            <h2 className="font-display text-xl font-medium text-[#FAFAFA]">
              Customer Intelligence Profiles
            </h2>
            <p className="mt-1 text-xs text-[#8F8F8F]">
              Automatically inferred budget ceilings, buying stages, and intent scores.
            </p>
            <div className="mt-5 space-y-3">
              {(data?.profiles ?? []).length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#262626] p-6 text-center text-sm text-[#8F8F8F]">
                  No customer profiles analyzed yet. They populate automatically as customers chat.
                </p>
              ) : (
                (data?.profiles ?? []).map((profile) => (
                  <div
                    key={profile.id}
                    className="rounded-lg border border-[#262626] bg-[#0E0E0E] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs text-[#A3A3A3]">
                        Contact {profile.contact_id.slice(0, 8)}
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{profile.buying_stage.replace("_", " ")}</Badge>
                        <Badge variant="default">Intent {profile.buying_intent_score}/100</Badge>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#A3A3A3]">
                      <span>
                        Budget:{" "}
                        <strong className="text-[#FAFAFA]">
                          {profile.budget_max
                            ? `${profile.budget_currency} ${Number(profile.budget_max).toLocaleString()}`
                            : "Not stated"}
                        </strong>
                      </span>
                      <span>
                        Sensitivity:{" "}
                        <strong className="text-[#FAFAFA]">
                          {profile.price_sensitivity.replace("_", " ")}
                        </strong>
                      </span>
                    </div>
                    {profile.primary_goals.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {profile.primary_goals.map((goal) => (
                          <span
                            key={goal}
                            className="rounded border border-[#262626] bg-[#1C1C1C] px-2 py-0.5 text-[11px] text-[#D4D4D4]"
                          >
                            {goal}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </Card>

          <Card className="border-[#262626] bg-[#121212] p-6">
            <h2 className="font-display text-xl font-medium text-[#FAFAFA]">
              Contextual Memory Timeline
            </h2>
            <p className="mt-1 text-xs text-[#8F8F8F]">
              Durable facts remembered across conversations with temporal superseding.
            </p>
            <div className="mt-5 space-y-2.5">
              {(data?.memories ?? []).length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#262626] p-6 text-center text-sm text-[#8F8F8F]">
                  No active memories stored yet.
                </p>
              ) : (
                (data?.memories ?? []).slice(0, 20).map((mem) => (
                  <div
                    key={mem.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-[#262626] bg-[#0E0E0E] p-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-[#8F8F8F]">
                          {mem.memory_type}
                        </span>
                        <span className="text-[11px] text-[#8F8F8F]">
                          · {Math.round(Number(mem.confidence) * 100)}% conf
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[#FAFAFA]">{mem.memory_value}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void runAction("archive_memory", { memoryId: mem.id })}
                      className="rounded p-1.5 text-[#8F8F8F] transition-colors hover:bg-[#1C1C1C] hover:text-[#FAFAFA]"
                      title="Archive memory"
                    >
                      <Archive className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: Sales Intelligence Signals */}
      {tab === "sales" && (
        <Card className="border-[#262626] bg-[#121212] p-6">
          <h2 className="font-display text-xl font-medium text-[#FAFAFA]">
            Detected Buying Signals, Objections & Opportunities
          </h2>
          <p className="mt-1 text-xs text-[#8F8F8F]">
            Real-time commercial signals captured from live customer conversations with verified
            response playbooks.
          </p>
          <div className="mt-5 space-y-3">
            {(data?.salesSignals ?? []).length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#262626] p-8 text-center text-sm text-[#8F8F8F]">
                No sales signals recorded yet.
              </p>
            ) : (
              (data?.salesSignals ?? []).map((sig) => (
                <div
                  key={sig.id}
                  className="rounded-lg border border-[#262626] bg-[#0E0E0E] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {sig.signal_category === "objection" || sig.signal_category === "churn_risk" ? (
                        <AlertTriangle className="h-4 w-4 text-[#D4D4D4]" />
                      ) : (
                        <Sparkles className="h-4 w-4 text-[#FAFAFA]" />
                      )}
                      <span className="text-sm font-medium text-[#FAFAFA]">
                        {sig.signal_type.replace(/_/g, " ")}
                      </span>
                      <Badge variant="outline">{sig.signal_category.replace(/_/g, " ")}</Badge>
                    </div>
                    <span className="font-mono text-xs text-[#8F8F8F]">
                      Strength {sig.strength}/100
                    </span>
                  </div>
                  {sig.excerpt && (
                    <p className="mt-2 text-xs italic text-[#A3A3A3]">&ldquo;{sig.excerpt}&rdquo;</p>
                  )}
                  <p className="mt-2 text-xs text-[#D4D4D4]">
                    <strong className="text-[#FAFAFA]">Playbook:</strong> {sig.recommended_playbook}
                  </p>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {/* TAB 3: Autonomous Follow-Ups */}
      {tab === "followups" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="border-[#262626] bg-[#121212] p-6">
            <h2 className="font-display text-xl font-medium text-[#FAFAFA]">
              Follow-Up Guardrails
            </h2>
            <p className="mt-1 text-xs text-[#8F8F8F]">
              HARMEK automatically stops following up when a customer replies, opts out, converts,
              or reaches your max attempt limit.
            </p>
            <div className="mt-5 space-y-4">
              <label className="flex items-center justify-between gap-3 rounded-lg border border-[#262626] bg-[#0E0E0E] px-3.5 py-3 text-sm text-[#FAFAFA]">
                <span>Enable autonomous follow-ups</span>
                <input
                  type="checkbox"
                  checked={autoFollowup}
                  onChange={(e) => setAutoFollowup(e.target.checked)}
                  className="h-4 w-4 accent-white"
                />
              </label>

              <div>
                <label className="block text-xs text-[#A3A3A3]">Max attempts per conversation</label>
                <Input
                  type="number"
                  min={1}
                  max={5}
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(Number(e.target.value))}
                  className="mt-1.5"
                />
              </div>

              <div>
                <label className="block text-xs text-[#A3A3A3]">Minimum delay (hours)</label>
                <Input
                  type="number"
                  min={1}
                  max={168}
                  value={minDelayHours}
                  onChange={(e) => setMinDelayHours(Number(e.target.value))}
                  className="mt-1.5"
                />
              </div>

              <Button
                className="w-full"
                disabled={busyAction === "update_followup_settings"}
                onClick={() =>
                  void runAction("update_followup_settings", {
                    auto_followup_enabled: autoFollowup,
                    followup_max_attempts: maxAttempts,
                    followup_min_delay_hours: minDelayHours,
                  })
                }
              >
                Save Guardrails
              </Button>
            </div>
          </Card>

          <Card className="border-[#262626] bg-[#121212] p-6 lg:col-span-2">
            <h2 className="font-display text-xl font-medium text-[#FAFAFA]">
              Follow-Up Queue & Stop Audit
            </h2>
            <div className="mt-5 space-y-3">
              {(data?.followups ?? []).length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#262626] p-8 text-center text-sm text-[#8F8F8F]">
                  No autonomous follow-ups scheduled yet.
                </p>
              ) : (
                (data?.followups ?? []).map((f) => (
                  <div
                    key={f.id}
                    className="rounded-lg border border-[#262626] bg-[#0E0E0E] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant={f.status === "scheduled" ? "default" : "outline"}>
                          {f.status.replace(/_/g, " ")}
                        </Badge>
                        <span className="font-mono text-xs text-[#8F8F8F]">
                          Attempt {f.attempt_number}/{f.max_attempts} · {f.channel}
                        </span>
                      </div>
                      {f.status === "scheduled" && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => void runAction("cancel_followup", { followupId: f.id })}
                        >
                          <PauseCircle className="mr-1.5 h-3.5 w-3.5" />
                          Cancel
                        </Button>
                      )}
                    </div>
                    <p className="mt-2.5 text-sm text-[#D4D4D4]">{f.draft_message}</p>
                    <p className="mt-2 text-xs text-[#8F8F8F]">
                      {f.stop_reason
                        ? `Stopped: ${f.stop_reason}`
                        : `Scheduled for ${new Date(f.scheduled_for).toLocaleString()}`}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: Continuous Improvement & Evaluations */}
      {tab === "evaluations" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#262626] bg-[#121212] p-5">
            <div>
              <h2 className="font-display text-xl font-medium text-[#FAFAFA]">
                Measurable Evaluation & Regression Suite
              </h2>
              <p className="mt-1 text-xs text-[#8F8F8F]">
                Score live conversations, track grounding & objection handling, and export
                Promptfoo-compatible YAML suites for CI.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={busyAction === "run_evaluations"}
                onClick={() => void runAction("run_evaluations")}
              >
                <Activity className="mr-1.5 h-4 w-4" />
                Evaluate Conversations
              </Button>
              <Button
                size="sm"
                disabled={busyAction === "run_test_suite"}
                onClick={() => void runAction("run_test_suite")}
              >
                <Play className="mr-1.5 h-4 w-4" />
                Run Regression Suite
              </Button>
              <a
                href="/api/dashboard/intelligence?section=promptfoo"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#383838] bg-[#1C1C1C] px-3 text-xs font-medium text-[#FAFAFA] transition-colors hover:bg-[#262626]"
              >
                <Download className="h-3.5 w-3.5" />
                Export Promptfoo YAML
              </a>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Conversation Evaluations */}
            <Card className="border-[#262626] bg-[#121212] p-6">
              <h3 className="font-display text-lg font-medium text-[#FAFAFA]">
                Conversation Scorecards
              </h3>
              <div className="mt-4 space-y-3">
                {(data?.evaluations ?? []).length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#262626] p-6 text-center text-sm text-[#8F8F8F]">
                    Click &ldquo;Evaluate Conversations&rdquo; to score recent threads.
                  </p>
                ) : (
                  (data?.evaluations ?? []).map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-[#262626] bg-[#0E0E0E] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline">{ev.outcome}</Badge>
                        <span className="font-mono text-sm font-medium text-[#FAFAFA]">
                          {ev.overall_score}/100
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs text-[#A3A3A3]">
                        <span>Grounding: {ev.grounding_score}%</span>
                        <span>Helpful: {ev.helpfulness_score}%</span>
                        <span>Objections: {ev.objection_handling_score}%</span>
                      </div>
                      <p className="mt-2.5 text-xs text-[#D4D4D4]">{ev.improvement_suggestion}</p>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* Regression Test Cases */}
            <Card className="border-[#262626] bg-[#121212] p-6">
              <h3 className="font-display text-lg font-medium text-[#FAFAFA]">
                Regression Test Cases
              </h3>
              <div className="mt-4 space-y-3 rounded-lg border border-[#262626] bg-[#0E0E0E] p-4">
                <Input
                  placeholder="Test title (e.g. Delivery turnaround accuracy)"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
                <Input
                  placeholder="Customer prompt (e.g. How long does delivery take?)"
                  value={newPrompt}
                  onChange={(e) => setNewPrompt(e.target.value)}
                />
                <Input
                  placeholder="Expected facts (comma-separated, e.g. 24 hours, Lagos)"
                  value={newFacts}
                  onChange={(e) => setNewFacts(e.target.value)}
                />
                <Button
                  size="sm"
                  disabled={!newPrompt.trim() || busyAction === "create_test_case"}
                  onClick={() =>
                    void runAction("create_test_case", {
                      title: newTitle || "Customer prompt check",
                      customer_prompt: newPrompt,
                      expected_facts: newFacts
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Add Test Case
                </Button>
              </div>

              <div className="mt-4 space-y-2.5">
                {(data?.testCases ?? []).map((tc) => (
                  <div
                    key={tc.id}
                    className="rounded-lg border border-[#262626] bg-[#0E0E0E] p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#FAFAFA]">{tc.title}</span>
                      {tc.last_pass !== null && (
                        <Badge variant={tc.last_pass ? "default" : "outline"}>
                          {tc.last_pass ? `PASS (${tc.last_score}%)` : `FAIL (${tc.last_score}%)`}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#A3A3A3]">{tc.customer_prompt}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
