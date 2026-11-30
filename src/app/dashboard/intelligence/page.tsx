"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Archive,
  BrainCircuit,
  CheckCircle2,
  ChevronDown,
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

const STAGE_LABELS: Record<string, string> = {
  awareness: "Just browsing",
  consideration: "Comparing options",
  decision: "Ready to buy",
  post_purchase: "Returning customer",
  at_risk: "Needs attention",
};

const SENSITIVITY_LABELS: Record<string, string> = {
  budget: "Looking for value",
  mid_range: "Balanced",
  premium: "Quality-focused",
  unknown: "Not clear yet",
};

const MEMORY_TYPE_LABELS: Record<string, string> = {
  preference: "Preference",
  budget: "Budget",
  need: "Need",
  objection: "Concern",
  product_interest: "Interested in",
  timeline: "Timing",
  personal_context: "Note",
};

const SIGNAL_CATEGORY_LABELS: Record<string, string> = {
  buying_signal: "Buying sign",
  objection: "Customer concern",
  upsell_opportunity: "Larger order",
  churn_risk: "Needs care",
};

const FOLLOWUP_STATUS_LABELS: Record<string, string> = {
  scheduled: "Scheduled",
  sent: "Sent",
  cancelled_replied: "Stopped — customer replied",
  cancelled_opted_out: "Stopped — opted out",
  cancelled_converted: "Stopped — order placed",
  stopped_max_attempts: "Stopped — limit reached",
  failed: "Could not send",
};

export default function CustomerInsightsPage() {
  const [tab, setTab] = useState<TabKey>("customer");
  const [data, setData] = useState<IntelligencePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Follow-up settings form state
  const [autoFollowup, setAutoFollowup] = useState(false);
  const [maxAttempts, setMaxAttempts] = useState(2);
  const [minDelayHours, setMinDelayHours] = useState(24);

  // Practice question form state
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
        setFeedback(String(json.error ?? "Something went wrong. Please try again."));
      } else {
        if (action === "run_evaluations") {
          setFeedback(`Checked ${json.evaluated ?? 0} recent customer chats.`);
        } else if (action === "run_test_suite") {
          setFeedback(`Quality check complete: ${json.passed ?? 0} of ${json.total ?? 0} passed.`);
        } else if (action === "update_followup_settings") {
          setFeedback("Follow-up rules saved.");
        } else if (action === "create_test_case") {
          setNewTitle("");
          setNewPrompt("");
          setNewFacts("");
          setFeedback("Practice question added.");
        } else {
          setFeedback("Updated.");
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

  const readyToBuyCount = (data?.profiles ?? []).filter((p) => p.buying_intent_score >= 65).length;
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
            Customer &amp; Sales Helper
          </p>
          <h1 className="mt-1 font-display text-3xl font-medium tracking-tight text-[#FAFAFA]">
            Customer Insights
          </h1>
          <p className="mt-1.5 text-sm text-[#A3A3A3]">
            See who is ready to buy, what HARMEK remembers about your customers, automatic
            follow-ups, and how well your assistant is answering questions.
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
            <span className="text-xs font-medium text-[#8F8F8F]">Ready-to-Buy Customers</span>
            <Target className="h-4 w-4 text-[#A3A3A3]" />
          </div>
          <p className="mt-3 font-display text-3xl font-medium tabular-nums text-[#FAFAFA]">
            {readyToBuyCount}
          </p>
          <p className="mt-1 text-xs text-[#8F8F8F]">
            {(data?.memories ?? []).length} customer details remembered
          </p>
        </Card>

        <Card className="border-[#262626] bg-[#121212] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#8F8F8F]">Sales Opportunities</span>
            <TrendingUp className="h-4 w-4 text-[#A3A3A3]" />
          </div>
          <p className="mt-3 font-display text-3xl font-medium tabular-nums text-[#FAFAFA]">
            {activeSignalsCount}
          </p>
          <p className="mt-1 text-xs text-[#8F8F8F]">Buying signs &amp; customer concerns</p>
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
            Auto follow-ups {autoFollowup ? "turned on" : "paused"}
          </p>
        </Card>

        <Card className="border-[#262626] bg-[#121212] p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#8F8F8F]">Reply Quality Score</span>
            <Activity className="h-4 w-4 text-[#A3A3A3]" />
          </div>
          <p className="mt-3 font-display text-3xl font-medium tabular-nums text-[#FAFAFA]">
            {avgScore !== null ? `${avgScore}%` : "—"}
          </p>
          <p className="mt-1 text-xs text-[#8F8F8F]">
            {(data?.testCases ?? []).length} practice questions saved
          </p>
        </Card>
      </div>

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#262626] pb-3">
        {(
          [
            { key: "customer", label: "Customers & Memory", icon: BrainCircuit },
            { key: "sales", label: "Buying Signs & Concerns", icon: TrendingUp },
            { key: "followups", label: "Auto Follow-Ups", icon: Clock },
            { key: "evaluations", label: "Reply Quality", icon: ShieldCheck },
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

      {/* TAB 1: Customers & Memory */}
      {tab === "customer" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="border-[#262626] bg-[#121212] p-6">
            <h2 className="font-display text-xl font-medium text-[#FAFAFA]">
              Who&apos;s Ready to Buy
            </h2>
            <p className="mt-1 text-xs text-[#8F8F8F]">
              HARMEK spots each customer&apos;s budget, preferences, and how close they are to
              buying.
            </p>
            <div className="mt-5 space-y-3">
              {(data?.profiles ?? []).length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#262626] p-6 text-center text-sm text-[#8F8F8F]">
                  No customer insights yet. They appear automatically as people chat with your
                  business.
                </p>
              ) : (
                (data?.profiles ?? []).map((profile) => (
                  <div
                    key={profile.id}
                    className="rounded-lg border border-[#262626] bg-[#0E0E0E] p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-xs text-[#A3A3A3]">
                        Customer #{profile.contact_id.slice(0, 6)}
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">
                          {STAGE_LABELS[profile.buying_stage] ?? profile.buying_stage}
                        </Badge>
                        <Badge variant="default">Interest {profile.buying_intent_score}%</Badge>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#A3A3A3]">
                      <span>
                        Budget:{" "}
                        <strong className="text-[#FAFAFA]">
                          {profile.budget_max
                            ? `${profile.budget_currency} ${Number(profile.budget_max).toLocaleString()}`
                            : "Not shared yet"}
                        </strong>
                      </span>
                      <span>
                        Style:{" "}
                        <strong className="text-[#FAFAFA]">
                          {SENSITIVITY_LABELS[profile.price_sensitivity] ??
                            profile.price_sensitivity}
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
              What HARMEK Remembers
            </h2>
            <p className="mt-1 text-xs text-[#8F8F8F]">
              Helpful details saved across chats so customers never have to repeat themselves.
            </p>
            <div className="mt-5 space-y-2.5">
              {(data?.memories ?? []).length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#262626] p-6 text-center text-sm text-[#8F8F8F]">
                  Nothing saved yet. Budgets, delivery cities, and preferences will show up here.
                </p>
              ) : (
                (data?.memories ?? []).slice(0, 20).map((mem) => (
                  <div
                    key={mem.id}
                    className="flex items-start justify-between gap-3 rounded-lg border border-[#262626] bg-[#0E0E0E] p-3.5"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#8F8F8F]">
                        {MEMORY_TYPE_LABELS[mem.memory_type] ?? mem.memory_type}
                      </span>
                      <p className="mt-1 text-sm text-[#FAFAFA]">{mem.memory_value}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void runAction("archive_memory", { memoryId: mem.id })}
                      className="rounded p-1.5 text-[#8F8F8F] transition-colors hover:bg-[#1C1C1C] hover:text-[#FAFAFA]"
                      title="Remove this detail"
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

      {/* TAB 2: Buying Signs & Concerns */}
      {tab === "sales" && (
        <Card className="border-[#262626] bg-[#121212] p-6">
          <h2 className="font-display text-xl font-medium text-[#FAFAFA]">
            Customer Buying Signs &amp; Concerns
          </h2>
          <p className="mt-1 text-xs text-[#8F8F8F]">
            Moments where a customer showed interest in buying, asked about bulk orders, or had a
            concern about price or trust.
          </p>
          <div className="mt-5 space-y-3">
            {(data?.salesSignals ?? []).length === 0 ? (
              <p className="rounded-lg border border-dashed border-[#262626] p-8 text-center text-sm text-[#8F8F8F]">
                No buying signs or concerns spotted yet.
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
                      <span className="text-sm font-medium capitalize text-[#FAFAFA]">
                        {sig.signal_type.replace(/_/g, " ")}
                      </span>
                      <Badge variant="outline">
                        {SIGNAL_CATEGORY_LABELS[sig.signal_category] ?? sig.signal_category}
                      </Badge>
                    </div>
                  </div>
                  {sig.excerpt && (
                    <p className="mt-2 text-xs italic text-[#A3A3A3]">&ldquo;{sig.excerpt}&rdquo;</p>
                  )}
                  <p className="mt-2 text-xs text-[#D4D4D4]">
                    <strong className="text-[#FAFAFA]">Suggested reply tip:</strong>{" "}
                    {sig.recommended_playbook}
                  </p>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {/* TAB 3: Auto Follow-Ups */}
      {tab === "followups" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="border-[#262626] bg-[#121212] p-6">
            <h2 className="font-display text-xl font-medium text-[#FAFAFA]">Follow-Up Rules</h2>
            <p className="mt-1 text-xs text-[#8F8F8F]">
              HARMEK gently checks back in with interested customers — and stops right away if they
              reply, ask to stop, or complete their order.
            </p>
            <div className="mt-5 space-y-4">
              <label className="flex items-center justify-between gap-3 rounded-lg border border-[#262626] bg-[#0E0E0E] px-3.5 py-3 text-sm text-[#FAFAFA]">
                <span>Turn on automatic follow-ups</span>
                <input
                  type="checkbox"
                  checked={autoFollowup}
                  onChange={(e) => setAutoFollowup(e.target.checked)}
                  className="h-4 w-4 accent-white"
                />
              </label>

              <div>
                <label className="block text-xs text-[#A3A3A3]">
                  Maximum follow-up messages per chat
                </label>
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
                <label className="block text-xs text-[#A3A3A3]">
                  Wait before following up (hours)
                </label>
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
                Save Follow-Up Rules
              </Button>
            </div>
          </Card>

          <Card className="border-[#262626] bg-[#121212] p-6 lg:col-span-2">
            <h2 className="font-display text-xl font-medium text-[#FAFAFA]">
              Upcoming &amp; Past Follow-Ups
            </h2>
            <div className="mt-5 space-y-3">
              {(data?.followups ?? []).length === 0 ? (
                <p className="rounded-lg border border-dashed border-[#262626] p-8 text-center text-sm text-[#8F8F8F]">
                  No follow-up messages scheduled yet.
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
                          {FOLLOWUP_STATUS_LABELS[f.status] ?? f.status.replace(/_/g, " ")}
                        </Badge>
                        <span className="font-mono text-xs text-[#8F8F8F]">
                          Message {f.attempt_number} of {f.max_attempts} · {f.channel}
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
                        ? f.stop_reason
                        : `Planned for ${new Date(f.scheduled_for).toLocaleString()}`}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: Reply Quality */}
      {tab === "evaluations" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#262626] bg-[#121212] p-5">
            <div>
              <h2 className="font-display text-xl font-medium text-[#FAFAFA]">
                Check &amp; Improve Reply Quality
              </h2>
              <p className="mt-1 text-xs text-[#8F8F8F]">
                Review how accurate and helpful HARMEK&apos;s replies were, and save practice
                questions to double-check future updates.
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
                Check Recent Chats
              </Button>
              <Button
                size="sm"
                disabled={busyAction === "run_test_suite"}
                onClick={() => void runAction("run_test_suite")}
              >
                <Play className="mr-1.5 h-4 w-4" />
                Run Practice Questions
              </Button>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* Chat Scorecards */}
            <Card className="border-[#262626] bg-[#121212] p-6">
              <h3 className="font-display text-lg font-medium text-[#FAFAFA]">Chat Scorecards</h3>
              <div className="mt-4 space-y-3">
                {(data?.evaluations ?? []).length === 0 ? (
                  <p className="rounded-lg border border-dashed border-[#262626] p-6 text-center text-sm text-[#8F8F8F]">
                    Click &ldquo;Check Recent Chats&rdquo; to see how your assistant is doing.
                  </p>
                ) : (
                  (data?.evaluations ?? []).map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-[#262626] bg-[#0E0E0E] p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Badge variant="outline" className="capitalize">
                          {ev.outcome}
                        </Badge>
                        <span className="font-mono text-sm font-medium text-[#FAFAFA]">
                          {ev.overall_score}/100
                        </span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-2 text-xs text-[#A3A3A3]">
                        <span>Accuracy: {ev.grounding_score}%</span>
                        <span>Helpful: {ev.helpfulness_score}%</span>
                        <span>Concerns: {ev.objection_handling_score}%</span>
                      </div>
                      <p className="mt-2.5 text-xs text-[#D4D4D4]">{ev.improvement_suggestion}</p>
                    </div>
                  ))
                )}
              </div>
            </Card>

            {/* Practice Questions */}
            <Card className="border-[#262626] bg-[#121212] p-6">
              <h3 className="font-display text-lg font-medium text-[#FAFAFA]">
                Practice Questions
              </h3>
              <p className="mt-1 text-xs text-[#8F8F8F]">
                Save common customer questions and the key details HARMEK should always include.
              </p>
              <div className="mt-4 space-y-3 rounded-lg border border-[#262626] bg-[#0E0E0E] p-4">
                <Input
                  placeholder="Short name (e.g. Delivery time check)"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                />
                <Input
                  placeholder="What a customer might ask (e.g. How fast do you deliver?)"
                  value={newPrompt}
                  onChange={(e) => setNewPrompt(e.target.value)}
                />
                <Input
                  placeholder="Words the reply must include (comma-separated, e.g. 24 hours, Lagos)"
                  value={newFacts}
                  onChange={(e) => setNewFacts(e.target.value)}
                />
                <Button
                  size="sm"
                  disabled={!newPrompt.trim() || busyAction === "create_test_case"}
                  onClick={() =>
                    void runAction("create_test_case", {
                      title: newTitle || "Customer question check",
                      customer_prompt: newPrompt,
                      expected_facts: newFacts
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                >
                  <Plus className="mr-1.5 h-4 w-4" />
                  Save Practice Question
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
                          {tc.last_pass
                            ? `Passed (${tc.last_score}%)`
                            : `Needs review (${tc.last_score}%)`}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#A3A3A3]">{tc.customer_prompt}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Quiet Advanced Developer Option */}
          <div className="rounded-xl border border-[#262626] bg-[#0E0E0E] px-5 py-3.5">
            <button
              type="button"
              onClick={() => setShowAdvanced((prev) => !prev)}
              className="flex w-full items-center justify-between text-left text-xs font-medium text-[#8F8F8F] transition-colors hover:text-[#D4D4D4]"
            >
              <span>Advanced options (for developers)</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${showAdvanced ? "rotate-180" : ""}`}
              />
            </button>
            {showAdvanced && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#262626] pt-3">
                <p className="text-xs text-[#8F8F8F]">
                  Export your saved practice questions as a Promptfoo YAML test file for automated
                  developer checks.
                </p>
                <a
                  href="/api/dashboard/intelligence?section=promptfoo"
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#383838] bg-[#1C1C1C] px-3 text-xs font-medium text-[#FAFAFA] transition-colors hover:bg-[#262626]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Promptfoo YAML
                </a>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
