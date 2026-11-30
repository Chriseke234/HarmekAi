"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, HelpCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

interface AnalyticsPayload {
  summary: {
    totalConversations: number;
    aiHandledConversations: number;
    humanHandledConversations: number;
    escalatedConversations: number;
    resolvedConversations: number;
    leadsCaptured: number;
    salesCompleted: number;
    verifiedRevenueTotal?: number;
    unansweredCount: number;
    avgFirstResponseMs: number | null;
    nativeMessagesUsed: number;
    enhancedMessagesUsed: number;
  };
  dailySeries: Array<{ date: string; ai: number; human: number }>;
  unansweredQuestions: Array<{
    id: string;
    question: string;
    detected_intent: string | null;
    confidence: number | null;
    status: string;
  }>;
  customerInsights?: Array<{
    theme: string;
    mentions: number;
    businessOutcomeRecommendation: string;
    sampleCustomerQuote: string;
  }>;
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<AnalyticsPayload | null>(null);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/analytics?days=${days}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [days]);

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center text-[#A3A3A3]">
        <Loader2 className="h-5 w-5 animate-spin" />
      </div>
    );
  }

  const s = data?.summary;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-3xl font-medium tracking-tight text-white">Analytics</h1>
          <p className="mt-1 text-sm text-[#A3A3A3]">
            See how HARMEK is helping customers, capturing leads, and supporting your sales.
          </p>
        </div>
        <div className="flex gap-2">
          {[7, 30, 90].map((d) => (
            <Button
              key={d}
              size="sm"
              variant={days === d ? "default" : "secondary"}
              onClick={() => setDays(d)}
            >
              Last {d} days
            </Button>
          ))}
        </div>
      </div>

      {/* Distinct Outcome Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {[
          { label: "Chats Handled by HARMEK", value: String(s?.aiHandledConversations ?? 0) },
          { label: "Chats Resolved", value: String(s?.resolvedConversations ?? 0) },
          { label: "New Leads", value: String(s?.leadsCaptured ?? 0) },
          { label: "Confirmed Sales", value: String(s?.salesCompleted ?? 0) },
          {
            label: "Confirmed Revenue",
            value: `$${(s?.verifiedRevenueTotal ?? 0).toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`,
          },
        ].map((m) => (
          <Card key={m.label}>
            <CardContent className="p-5">
              <p className="text-xs font-medium text-[#A3A3A3]">{m.label}</p>
              <p className="mt-1.5 text-2xl font-bold text-white">{m.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-[#A3A3A3]">Average Reply Speed</p>
            <p className="mt-1 text-xl font-semibold text-white">
              {s?.avgFirstResponseMs ? `${(s.avgFirstResponseMs / 1000).toFixed(2)}s` : "No data yet"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-[#A3A3A3]">Built-In AI Replies</p>
            <p className="mt-1 text-xl font-semibold text-white">
              {s?.nativeMessagesUsed ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-[#A3A3A3]">Extra AI Replies</p>
            <p className="mt-1 text-xl font-semibold text-white">
              {s?.enhancedMessagesUsed ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Chats: HARMEK vs. Your Team</CardTitle>
          <CardDescription>How many chats HARMEK answered compared to your staff each day.</CardDescription>
        </CardHeader>
        <CardContent>
          {!data?.dailySeries || data.dailySeries.length === 0 ? (
            <EmptyState
              icon={<BarChart3 className="h-5 w-5" />}
              title="No chats recorded in this period"
              description="This chart fills in automatically as customers message your business."
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.dailySeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#262626" />
                  <XAxis dataKey="date" stroke="#94A3B8" fontSize={12} />
                  <YAxis stroke="#94A3B8" fontSize={12} allowDecimals={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#121212",
                      borderColor: "#262626",
                      color: "#F8FAFC",
                    }}
                  />
                  <Bar dataKey="ai" name="HARMEK" fill="#FFFFFF" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="human" name="Your Team" fill="#D4D4D4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Customer Themes & Growth Tips */}
      <Card>
        <CardHeader>
          <CardTitle>What Customers Care About Most</CardTitle>
          <CardDescription>
            Common topics and concerns from customer chats, with simple ways to win more sales.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!data?.customerInsights || data.customerInsights.length === 0 ? (
            <EmptyState
              icon={<BarChart3 className="h-5 w-5" />}
              title="No common customer themes yet"
              description="As customers ask questions or share concerns in chat, HARMEK summarizes the patterns and suggests helpful improvements here."
            />
          ) : (
            <div className="space-y-3">
              {data.customerInsights.map((ins) => (
                <div
                  key={ins.theme}
                  className="rounded-lg border border-[#262626] bg-[#0E0E0E] p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#FAFAFA]">{ins.theme}</h3>
                    <Badge variant="default">
                      {ins.mentions} mention{ins.mentions === 1 ? "" : "s"}
                    </Badge>
                  </div>
                  <p className="mt-1.5 text-xs italic text-[#8F8F8F]">
                    &ldquo;{ins.sampleCustomerQuote}&rdquo;
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-[#D4D4D4]">
                    <strong className="text-[#FAFAFA]">Suggested action:</strong>{" "}
                    {ins.businessOutcomeRecommendation}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Missing Answers Report */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Questions Missing an Answer</CardTitle>
              <CardDescription>
                Real questions customers asked that aren&apos;t in your business info yet.
              </CardDescription>
            </div>
            <Link href="/dashboard/knowledge">
              <Button size="sm" variant="secondary">
                Add Business Info
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {!data?.unansweredQuestions || data.unansweredQuestions.length === 0 ? (
            <EmptyState
              icon={<HelpCircle className="h-5 w-5" />}
              title="No unanswered questions"
              description="Whenever a customer asks something outside your saved business info, it will appear here."
            />
          ) : (
            <div className="space-y-2.5">
              {data.unansweredQuestions.map((q) => (
                <div
                  key={q.id}
                  className="flex items-center justify-between rounded-lg border border-[#262626] bg-[#0E0E0E] px-4 py-3 text-sm"
                >
                  <span className="text-[#FAFAFA]">{q.question}</span>
                  <Badge variant="warning">
                    {q.detected_intent?.replace(/_/g, " ") || "Needs answer"}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
