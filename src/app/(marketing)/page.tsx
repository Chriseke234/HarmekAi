import Link from "next/link";
import Image from "next/image";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  BrainCircuit,
  Clock,
  Cpu,
  GitBranch,
  HelpCircle,
  MessageSquare,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  UserCheck,
  Users,
} from "lucide-react";
import { CinematicSignalCanvas } from "@/components/marketing/cinematic-canvas";
import { ScrollReveal } from "@/components/marketing/motion";
import { FloatingMascotChat } from "@/components/marketing/floating-mascot-chat";

const SIX_CAPABILITIES = [
  {
    icon: Target,
    num: "01",
    title: "Customer Intelligence",
    description:
      "Understands what customers want, their stated preferences, budget ceilings, and real-time buying intentions.",
  },
  {
    icon: BrainCircuit,
    num: "02",
    title: "Contextual Memory",
    description:
      "Remembers meaningful details across conversations with temporal history — never asking customers to repeat themselves.",
  },
  {
    icon: Sparkles,
    num: "03",
    title: "Predictive Recommendations",
    description:
      "Suggests verified products and services tailored to actual customer interests, budget fit, and interaction history.",
  },
  {
    icon: TrendingUp,
    num: "04",
    title: "Sales Intelligence",
    description:
      "Recognizes buying signals, price or trust objections, and upsell opportunities with grounded response playbooks.",
  },
  {
    icon: Clock,
    num: "05",
    title: "Autonomous Follow-Up",
    description:
      "Decides when to follow up, what to say, and when to stop — honoring opt-outs, replies, quiet hours, and attempt limits.",
  },
  {
    icon: Activity,
    num: "06",
    title: "Continuous Improvement",
    description:
      "Learns from successful and unsuccessful conversations using measurable evaluations and regression test suites.",
  },
];

const INTELLIGENCE_PILLARS = [
  {
    icon: Cpu,
    title: "Native HARMEK Intelligence Engine",
    description:
      "Operates out of the box with zero external LLM API required. Deterministic intent detection, BM25 catalog retrieval, entity extraction, and confidence thresholds work natively on your structured business data.",
    tag: "Default · Zero API Key",
  },
  {
    icon: Sparkles,
    title: "Optional Enhanced AI",
    description:
      "Connect OpenAI, Anthropic, or Google Gemini securely on the server side whenever you want deeper conversational nuance — protected by a post-generation fact verifier and automatic fallback to Native HARMEK.",
    tag: "Modular Add-On",
  },
  {
    icon: BookOpen,
    title: "Business-Specific Knowledge",
    description:
      "Grounds every answer in your verified products, services, prices, FAQs, policies, uploaded documents, and imported webpages — never guessing or inventing facts.",
    tag: "Verified Grounding",
  },
  {
    icon: UserCheck,
    title: "Intelligent Human Handoff",
    description:
      "Detects urgency, complex requests, or explicit requests for staff, then hands off seamlessly with a 3-point Agent Handoff Brief while pausing automated replies until control is returned.",
    tag: "Human-First Control",
  },
];

const CONVERSATION_STAGES = [
  {
    step: "01",
    title: "Respond to enquiries",
    description:
      "Greet website and messaging visitors immediately in your business's tone, day or night, with zero wait time.",
  },
  {
    step: "02",
    title: "Answer product and service questions",
    description:
      "Deliver exact catalog prices, availability, durations, delivery rules, and business policies directly from your verified records.",
  },
  {
    step: "03",
    title: "Capture leads",
    description:
      "Collect customer names, emails, and phone numbers naturally during high-intent buying or booking moments — always respecting consent.",
  },
  {
    step: "04",
    title: "Guide customer journeys",
    description:
      "Actively listen to customer challenges, compare options side-by-side, calculate verified subtotals, and suggest complementary items.",
  },
  {
    step: "05",
    title: "Escalate conversations to staff",
    description:
      "Hand off nuanced requests cleanly to your unified inbox, where staff can take over with one click and teach HARMEK from every resolution.",
  },
];

const BI_SIGNALS = [
  {
    icon: BarChart3,
    label: "Conversation analytics",
    detail:
      "Track real conversation volume, AI-handled vs. staff-handled ratios, and response times across custom date ranges.",
  },
  {
    icon: HelpCircle,
    label: "Knowledge gaps",
    detail:
      "Spot questions HARMEK could not answer with high confidence and turn them into verified FAQs in one click.",
  },
  {
    icon: GitBranch,
    label: "Customer enquiry patterns",
    detail:
      "Interpret recurring customer challenges and hesitations to uncover what drives demand across your catalog.",
  },
  {
    icon: Users,
    label: "Leads captured",
    detail:
      "Clearly separate conversations handled, issues resolved, leads captured, and staff-verified sales completed.",
  },
  {
    icon: MessageSquare,
    label: "Unanswered questions",
    detail:
      "Review every unmatched customer question transparently — never hidden, never fabricated.",
  },
];

export default function HomePage() {
  return (
    <div className="bg-[#0A0A0A] text-[#FAFAFA]">
      {/* =====================================================================
          CINEMATIC FULL-SCREEN HERO + LOWER HERO COMPOSITION
         ===================================================================== */}
      <section className="relative flex min-h-[100svh] flex-col justify-between overflow-hidden bg-[#0A0A0A] pt-24 pb-10 sm:pt-28 sm:pb-12">
        {/* Original Generated Architectural Portal Backdrop — Harmonized Monochrome Depth */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <Image
            src="/harmek-hero-portal.jpg"
            alt="Architectural portal representing HARMEK AI intelligent business communication"
            fill
            priority
            sizes="100vw"
            className="animate-harmek-drift object-cover object-center opacity-55 grayscale contrast-125"
          />
          <div className="animate-harmek-glow absolute left-1/2 top-[38%] h-[420px] w-[420px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/[0.06] blur-[110px]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_42%,rgba(10,10,10,0.28)_0%,rgba(10,10,10,0.72)_62%,rgba(10,10,10,0.96)_100%)]" />
          <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#0A0A0A]/85 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/80 to-transparent" />
        </div>

        {/* Restrained Floating Particles & Interconnected Signal Lines */}
        <CinematicSignalCanvas />

        {/* Central Hero Typography */}
        <div className="relative z-10 mx-auto my-auto flex max-w-4xl flex-col items-center px-4 py-12 text-center sm:px-6 lg:py-16">
          <ScrollReveal delayMs={40} yOffset={16}>
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.26em] text-[#A3A3A3] sm:text-xs">
              INTELLIGENCE THAT UNDERSTANDS YOUR BUSINESS
            </p>
          </ScrollReveal>

          <ScrollReveal delayMs={120} yOffset={20}>
            <h1 className="mt-5 font-display text-4xl font-medium tracking-tight text-[#FAFAFA] drop-shadow-[0_6px_28px_rgba(0,0,0,0.65)] sm:text-6xl lg:text-[4.65rem] lg:leading-[1.04]">
              Every Conversation
              <br />
              Opens an Opportunity.
            </h1>
          </ScrollReveal>

          <ScrollReveal delayMs={200} yOffset={18}>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-[#D4D4D4] sm:text-lg">
              Meet HARMEK AI. Your intelligent business communication platform, designed to
              understand your business, engage customers and turn enquiries into meaningful
              opportunities.
            </p>
          </ScrollReveal>

          <ScrollReveal delayMs={280} yOffset={16}>
            <div className="mt-9 flex flex-col items-center gap-3.5 sm:flex-row">
              <Link
                href="#discover"
                className="group relative inline-flex h-12 items-center justify-center gap-2 overflow-hidden rounded-lg bg-[#FFFFFF] px-6 text-sm font-semibold text-[#0A0A0A] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#E5E5E5] shadow-[0_10px_36px_rgba(255,255,255,0.14)]"
              >
                <span className="relative z-10">Start Exploring</span>
                <ArrowUpRight className="relative z-10 h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </Link>
              <Link
                href="/how-it-works"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-[#383838] bg-[#121212]/80 px-6 text-sm font-medium text-[#FAFAFA] backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[#FAFAFA]/50 hover:bg-[#1C1C1C]"
              >
                See How It Works
              </Link>
            </div>
          </ScrollReveal>
        </div>

        {/* Lower Hero Content — Bottom-Left & Bottom-Right Editorial Anchors */}
        <ScrollReveal
          delayMs={320}
          yOffset={16}
          className="relative z-10 mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6 lg:px-8"
        >
          <div className="grid items-end gap-8 border-t border-[#262626] pt-7 md:grid-cols-12">
            <div className="md:col-span-7">
              <div className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.22em] text-[#A3A3A3]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#FAFAFA]" aria-hidden="true" />
                THE POWER OF UNDERSTANDING
              </div>
              <h2 className="mt-2.5 font-display text-2xl font-medium tracking-tight text-[#FAFAFA] sm:text-3xl lg:text-[2.15rem]">
                Beyond Automated Replies.
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[#A3A3A3] sm:text-base">
                From understanding customer enquiries to helping businesses build meaningful
                relationships, HARMEK makes every interaction count.
              </p>
            </div>

            <div className="flex flex-col items-start md:col-span-5 md:items-end md:text-right">
              <p className="max-w-sm text-xs leading-relaxed text-[#A3A3A3] sm:text-sm">
                Powered by its native intelligence engine, HARMEK understands your business and
                helps you respond with confidence.
              </p>
              <Link
                href="#discover"
                className="group mt-4 inline-flex items-center gap-2 rounded-lg border border-[#262626] bg-[#121212]/85 px-4 py-2 text-xs font-medium text-[#FAFAFA] backdrop-blur-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-[#FAFAFA]/40 hover:bg-[#1C1C1C]"
              >
                Discover HARMEK
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-300 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* =====================================================================
          SECTION A: INTRODUCTION — "Your Business. Understood."
         ===================================================================== */}
      <section
        id="discover"
        className="relative border-t border-[#262626] bg-[#0A0A0A] py-24 sm:py-32"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <ScrollReveal className="lg:col-span-6">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#8F8F8F]">
              Business-Specific Grounding
            </p>
            <h2 className="mt-3 font-display text-3xl font-medium tracking-tight text-[#FAFAFA] sm:text-5xl">
              Your Business. Understood.
            </h2>
            <p className="mt-6 text-base leading-relaxed text-[#D4D4D4] sm:text-lg">
              Most chat tools treat every business the same. HARMEK learns your exact products,
              services, pricing, operating hours, policies, and preferred tone of voice — turning
              your everyday business knowledge into calm, accurate customer conversations.
            </p>
            <p className="mt-4 text-sm leading-relaxed text-[#A3A3A3] sm:text-base">
              Set up in plain language without writing code or fragile prompts. Update a price,
              upload a CSV catalog, or import a webpage — and HARMEK reflects it immediately.
            </p>
            <div className="mt-8 flex flex-wrap gap-6 border-t border-[#262626] pt-6 text-xs text-[#D4D4D4]">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#FAFAFA]" />
                Grounded in your verified records
              </span>
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#FAFAFA]" />
                Never invents prices or policies
              </span>
            </div>
          </ScrollReveal>

          <ScrollReveal delayMs={140} className="lg:col-span-6">
            <div className="group relative overflow-hidden rounded-2xl border border-[#262626] bg-[#121212] p-6 transition-all duration-500 hover:border-[#383838] sm:p-8">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px overflow-hidden">
                <div className="animate-harmek-beam h-full w-1/2 bg-gradient-to-r from-transparent via-white/40 to-transparent" />
              </div>
              <div className="space-y-5">
                <div className="flex items-center justify-between border-b border-[#262626] pb-4">
                  <span className="font-mono text-xs uppercase tracking-widest text-[#A3A3A3]">
                    Live Business Signal
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#383838] bg-[#1C1C1C] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#FAFAFA]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#FAFAFA]" />
                    Native Engine Active
                  </span>
                </div>

                <div className="space-y-4 text-sm">
                  <div className="rounded-xl border border-[#262626] bg-[#0E0E0E] p-4 transition-transform duration-300 group-hover:translate-x-0.5">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#8F8F8F]">
                      Customer asks
                    </p>
                    <p className="mt-1.5 text-[#FAFAFA]">
                      &ldquo;My skin has been feeling dry lately — what do you recommend, and do
                      you deliver today?&rdquo;
                    </p>
                  </div>

                  <div className="rounded-xl border border-[#383838] bg-[#1C1C1C] p-4 transition-transform duration-300 group-hover:-translate-x-0.5">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#A3A3A3]">
                      HARMEK AI responds
                    </p>
                    <p className="mt-1.5 leading-relaxed text-[#D4D4D4]">
                      &ldquo;I understand how frustrating dry skin can be. From our catalog,{" "}
                      <span className="font-medium text-[#FAFAFA]">
                        Hydra Barrier Cream ($42.00)
                      </span>{" "}
                      is formulated for deep hydration and is currently in stock. Same-day courier
                      delivery is available for orders placed before 2 PM.&rdquo;
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* =====================================================================
          SIX CAPABILITIES SHOWCASE — Animated Editorial Grid
         ===================================================================== */}
      <section className="relative border-t border-[#262626] bg-[#0E0E0E] py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-[#8F8F8F]">
              Adaptive Intelligence Architecture
            </p>
            <h2 className="mt-3 font-display text-3xl font-medium tracking-tight text-[#FAFAFA] sm:text-5xl">
              Six Capabilities Built Into Every Conversation.
            </h2>
            <p className="mt-5 text-base leading-relaxed text-[#A3A3A3] sm:text-lg">
              From cross-session memory to autonomous follow-ups and measurable evaluations,
              HARMEK turns every interaction into durable commercial intelligence.
            </p>
          </ScrollReveal>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {SIX_CAPABILITIES.map((cap, idx) => {
              const Icon = cap.icon;
              return (
                <ScrollReveal key={cap.title} delayMs={idx * 70}>
                  <div className="group relative h-full overflow-hidden rounded-2xl border border-[#262626] bg-[#121212] p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[#383838] hover:bg-[#161616]">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#262626] bg-[#1C1C1C] text-[#FAFAFA] transition-transform duration-300 group-hover:scale-105">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="font-mono text-xs text-[#8F8F8F]">{cap.num}</span>
                    </div>
                    <h3 className="mt-5 font-display text-xl font-medium text-[#FAFAFA]">
                      {cap.title}
                    </h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#A3A3A3]">
                      {cap.description}
                    </p>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION B: INTELLIGENCE — "Intelligence That Works Your Way."
         ===================================================================== */}
      <section className="relative border-t border-[#262626] bg-[#0A0A0A] py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="max-w-3xl">
            <h2 className="font-display text-3xl font-medium tracking-tight text-[#FAFAFA] sm:text-5xl">
              Intelligence That Works Your Way.
            </h2>
            <p className="mt-5 text-base leading-relaxed text-[#A3A3A3] sm:text-lg">
              HARMEK operates reliably without requiring an external LLM API. Start immediately
              with the Native HARMEK Intelligence Engine, and optionally connect an external AI
              provider only if and when your business wants it.
            </p>
          </ScrollReveal>

          <div className="mt-14 divide-y divide-[#262626] border-y border-[#262626]">
            {INTELLIGENCE_PILLARS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <ScrollReveal key={item.title} delayMs={idx * 70}>
                  <div className="grid gap-4 py-8 transition-colors duration-300 hover:bg-white/[0.02] md:grid-cols-12 md:items-baseline">
                    <div className="flex items-center gap-3 md:col-span-4">
                      <Icon className="h-5 w-5 shrink-0 text-[#FAFAFA]" />
                      <h3 className="font-display text-xl font-medium text-[#FAFAFA]">
                        {item.title}
                      </h3>
                    </div>
                    <div className="md:col-span-6">
                      <p className="text-sm leading-relaxed text-[#A3A3A3]">{item.description}</p>
                    </div>
                    <div className="md:col-span-2 md:text-right">
                      <span className="font-mono text-xs text-[#D4D4D4]">{item.tag}</span>
                    </div>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION C: CUSTOMER CONVERSATIONS — "Every Interaction Has Potential."
         ===================================================================== */}
      <section className="relative border-t border-[#262626] bg-[#0E0E0E] py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid gap-14 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <ScrollReveal className="lg:sticky lg:top-28">
                <h2 className="font-display text-3xl font-medium tracking-tight text-[#FAFAFA] sm:text-5xl">
                  Every Interaction Has Potential.
                </h2>
                <p className="mt-5 text-base leading-relaxed text-[#A3A3A3]">
                  Move beyond static FAQ widgets. HARMEK guides each visitor through discovery,
                  answers real catalog questions, captures qualified leads, and escalates
                  seamlessly to your human team when personal attention matters most.
                </p>
                <div className="mt-8">
                  <Link
                    href="/features"
                    className="group inline-flex items-center gap-2 text-sm font-medium text-[#FAFAFA] transition-colors hover:text-[#D4D4D4]"
                  >
                    Explore all platform capabilities
                    <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
                  </Link>
                </div>
              </ScrollReveal>
            </div>

            <div className="lg:col-span-7">
              <ol className="space-y-5">
                {CONVERSATION_STAGES.map((stage, idx) => (
                  <ScrollReveal key={stage.step} delayMs={idx * 70}>
                    <li className="group relative flex gap-5 rounded-2xl border border-[#262626] bg-[#121212] p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#383838]">
                      <span className="font-mono text-sm font-medium text-[#8F8F8F] transition-colors group-hover:text-[#FAFAFA]">
                        {stage.step}
                      </span>
                      <div>
                        <h3 className="font-display text-xl font-medium text-[#FAFAFA]">
                          {stage.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#A3A3A3]">
                          {stage.description}
                        </p>
                      </div>
                    </li>
                  </ScrollReveal>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION D: BUSINESS INTELLIGENCE — "Understand What Your Customers Are Asking."
         ===================================================================== */}
      <section className="relative border-t border-[#262626] bg-[#0A0A0A] py-24 sm:py-32">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal className="max-w-3xl">
            <h2 className="font-display text-3xl font-medium tracking-tight text-[#FAFAFA] sm:text-5xl">
              Understand What Your Customers Are Asking.
            </h2>
            <p className="mt-5 text-base leading-relaxed text-[#A3A3A3] sm:text-lg">
              Every metric in HARMEK comes directly from real database records — never invented
              benchmarks or inflated projections. See what customers need and where your knowledge
              can grow.
            </p>
          </ScrollReveal>

          <div className="mt-14 grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {BI_SIGNALS.map((sig, idx) => {
              const Icon = sig.icon;
              return (
                <ScrollReveal key={sig.label} delayMs={idx * 60}>
                  <div className="border-t border-[#262626] pt-6 transition-colors duration-300 hover:border-[#FAFAFA]/50">
                    <div className="flex items-center gap-2.5 text-[#FAFAFA]">
                      <Icon className="h-4 w-4 text-[#D4D4D4]" />
                      <h3 className="font-display text-lg font-medium text-[#FAFAFA]">
                        {sig.label}
                      </h3>
                    </div>
                    <p className="mt-2.5 text-sm leading-relaxed text-[#A3A3A3]">{sig.detail}</p>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* =====================================================================
          SECTION E: FINAL CTA — "Let Every Conversation Take You Further."
         ===================================================================== */}
      <section className="relative overflow-hidden border-t border-[#262626] bg-[#0E0E0E] py-24 sm:py-32">
        <div className="animate-harmek-glow pointer-events-none absolute left-1/2 top-1/2 h-72 w-[540px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-white/[0.04] blur-3xl" />
        <ScrollReveal className="relative z-10 mx-auto max-w-3xl px-4 text-center sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl font-medium tracking-tight text-[#FAFAFA] sm:text-5xl">
            Let Every Conversation Take You Further.
          </h2>
          <p className="mt-5 text-base text-[#A3A3A3] sm:text-lg">
            Discover a smarter way to manage customer communication.
          </p>
          <div className="mt-9 flex flex-col items-center justify-center gap-3.5 sm:flex-row">
            <Link
              href="/get-started"
              className="group inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#FFFFFF] px-7 text-sm font-semibold text-[#0A0A0A] transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#E5E5E5] shadow-[0_10px_36px_rgba(255,255,255,0.14)]"
            >
              Start Your 14-Day Free Trial
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex h-12 items-center justify-center rounded-lg border border-[#383838] bg-[#121212] px-6 text-sm font-medium text-[#FAFAFA] transition-all duration-300 hover:-translate-y-0.5 hover:border-[#FAFAFA]/50 hover:bg-[#1C1C1C]"
            >
              View Pricing
            </Link>
          </div>
          <p className="mt-6 text-xs text-[#8F8F8F]">
            No credit card required. Your 14-day trial begins only when you activate your assistant.
          </p>
        </ScrollReveal>
      </section>

      {/* Floating Mascot Chat Widget */}
      <FloatingMascotChat />
    </div>
  );
}
