-- =============================================================================
-- HARMEK AI — Six-Capability Intelligence Upgrade Migration
-- 1. Customer Intelligence (customer_intelligence_profiles)
-- 2. Contextual Memory (contact_memories — Mem0/Graphiti-inspired temporal memory)
-- 3. Predictive Recommendations (product_affinities)
-- 4. Sales Intelligence (sales_signals)
-- 5. Autonomous Follow-Up (followup_schedules + assistant_settings guardrails)
-- 6. Continuous Improvement (conversation_evaluations & eval_test_cases)
-- =============================================================================

-- Extend assistant_settings with Autonomous Follow-Up Guardrails
ALTER TABLE public.assistant_settings
  ADD COLUMN IF NOT EXISTS auto_followup_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS followup_max_attempts INTEGER NOT NULL DEFAULT 2,
  ADD COLUMN IF NOT EXISTS followup_min_delay_hours INTEGER NOT NULL DEFAULT 24,
  ADD COLUMN IF NOT EXISTS followup_quiet_hours JSONB NOT NULL DEFAULT '{"start": 21, "end": 8}'::jsonb;

-- 1. Customer Intelligence Profiles
CREATE TABLE IF NOT EXISTS public.customer_intelligence_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  budget_min NUMERIC(12, 2),
  budget_max NUMERIC(12, 2),
  budget_currency TEXT NOT NULL DEFAULT 'USD',
  price_sensitivity TEXT NOT NULL DEFAULT 'unknown'
    CHECK (price_sensitivity IN ('budget', 'mid_range', 'premium', 'unknown')),
  buying_intent_score INTEGER NOT NULL DEFAULT 0
    CHECK (buying_intent_score BETWEEN 0 AND 100),
  buying_stage TEXT NOT NULL DEFAULT 'awareness'
    CHECK (buying_stage IN ('awareness', 'consideration', 'decision', 'post_purchase', 'at_risk')),
  stated_preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  primary_goals TEXT[] NOT NULL DEFAULT '{}',
  last_analyzed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, contact_id)
);

-- 2. Contextual Memory (Temporal Memory with Superseding)
CREATE TABLE IF NOT EXISTS public.contact_memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  source_conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  memory_type TEXT NOT NULL
    CHECK (memory_type IN ('preference', 'budget', 'need', 'objection', 'product_interest', 'timeline', 'personal_context')),
  memory_key TEXT NOT NULL,
  memory_value TEXT NOT NULL,
  structured_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  confidence NUMERIC(4, 3) NOT NULL DEFAULT 0.800,
  valid_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  superseded_by UUID REFERENCES public.contact_memories(id) ON DELETE SET NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Predictive Recommendations (Contact-Item Affinity Matrix)
CREATE TABLE IF NOT EXISTS public.product_affinities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  item_type TEXT NOT NULL CHECK (item_type IN ('product', 'service')),
  item_id UUID NOT NULL,
  item_name TEXT NOT NULL,
  interaction_count INTEGER NOT NULL DEFAULT 1,
  affinity_score NUMERIC(6, 2) NOT NULL DEFAULT 10.00,
  last_signal_type TEXT NOT NULL DEFAULT 'viewed'
    CHECK (last_signal_type IN ('viewed', 'asked_price', 'compared', 'requested_order', 'objected_price')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, contact_id, item_type, item_id)
);

-- 4. Sales Intelligence Signals
CREATE TABLE IF NOT EXISTS public.sales_signals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  message_id UUID REFERENCES public.messages(id) ON DELETE SET NULL,
  signal_category TEXT NOT NULL
    CHECK (signal_category IN ('buying_signal', 'objection', 'upsell_opportunity', 'churn_risk')),
  signal_type TEXT NOT NULL,
  strength INTEGER NOT NULL DEFAULT 50 CHECK (strength BETWEEN 1 AND 100),
  excerpt TEXT NOT NULL DEFAULT '',
  recommended_playbook TEXT NOT NULL DEFAULT '',
  resolved BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Autonomous Follow-Up Schedules
CREATE TABLE IF NOT EXISTS public.followup_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  contact_id UUID REFERENCES public.contacts(id) ON DELETE SET NULL,
  channel TEXT NOT NULL DEFAULT 'website'
    CHECK (channel IN ('website', 'whatsapp', 'email')),
  trigger_reason TEXT NOT NULL
    CHECK (trigger_reason IN ('abandoned_high_intent', 'unanswered_quote', 'post_objection_checkin', 'restock_alert')),
  scheduled_for TIMESTAMPTZ NOT NULL,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  max_attempts INTEGER NOT NULL DEFAULT 2,
  draft_message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled'
    CHECK (status IN ('scheduled', 'sent', 'cancelled_replied', 'cancelled_opted_out', 'cancelled_converted', 'stopped_max_attempts', 'failed')),
  stop_reason TEXT,
  sent_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6A. Continuous Improvement: Conversation Evaluations
CREATE TABLE IF NOT EXISTS public.conversation_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  outcome TEXT NOT NULL DEFAULT 'unresolved'
    CHECK (outcome IN ('converted', 'resolved', 'escalated', 'abandoned', 'unresolved')),
  grounding_score INTEGER NOT NULL DEFAULT 0 CHECK (grounding_score BETWEEN 0 AND 100),
  helpfulness_score INTEGER NOT NULL DEFAULT 0 CHECK (helpfulness_score BETWEEN 0 AND 100),
  objection_handling_score INTEGER NOT NULL DEFAULT 100 CHECK (objection_handling_score BETWEEN 0 AND 100),
  overall_score INTEGER NOT NULL DEFAULT 0 CHECK (overall_score BETWEEN 0 AND 100),
  failure_modes TEXT[] NOT NULL DEFAULT '{}',
  improvement_suggestion TEXT NOT NULL DEFAULT '',
  evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (workspace_id, conversation_id)
);

-- 6B. Continuous Improvement: Regression Evaluation Test Cases (Promptfoo-compatible)
CREATE TABLE IF NOT EXISTS public.eval_test_cases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workspace_id UUID NOT NULL REFERENCES public.workspaces(id) ON DELETE CASCADE,
  source_conversation_id UUID REFERENCES public.conversations(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  customer_prompt TEXT NOT NULL,
  expected_intent TEXT NOT NULL DEFAULT 'general_enquiry',
  expected_facts TEXT[] NOT NULL DEFAULT '{}',
  forbidden_claims TEXT[] NOT NULL DEFAULT '{}',
  last_pass BOOLEAN,
  last_score INTEGER CHECK (last_score IS NULL OR last_score BETWEEN 0 AND 100),
  last_reply TEXT,
  last_run_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast multi-tenant queries
CREATE INDEX IF NOT EXISTS idx_customer_intel_ws_contact
  ON public.customer_intelligence_profiles(workspace_id, contact_id);
CREATE INDEX IF NOT EXISTS idx_contact_memories_ws_contact_active
  ON public.contact_memories(workspace_id, contact_id, is_active);
CREATE INDEX IF NOT EXISTS idx_contact_memories_ws_key
  ON public.contact_memories(workspace_id, contact_id, memory_key) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_product_affinities_ws_contact
  ON public.product_affinities(workspace_id, contact_id, affinity_score DESC);
CREATE INDEX IF NOT EXISTS idx_sales_signals_ws_conv
  ON public.sales_signals(workspace_id, conversation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_followup_schedules_due
  ON public.followup_schedules(status, scheduled_for) WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS idx_followup_schedules_ws_conv
  ON public.followup_schedules(workspace_id, conversation_id);
CREATE INDEX IF NOT EXISTS idx_conv_evaluations_ws_score
  ON public.conversation_evaluations(workspace_id, overall_score ASC);
CREATE INDEX IF NOT EXISTS idx_eval_test_cases_ws
  ON public.eval_test_cases(workspace_id, created_at DESC);

-- Enable Row Level Security on all new tables
ALTER TABLE public.customer_intelligence_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_affinities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales_signals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.followup_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.eval_test_cases ENABLE ROW LEVEL SECURITY;

-- Workspace-scoped RLS Policies (idempotent)
DROP POLICY IF EXISTS "customer_intel_workspace_access" ON public.customer_intelligence_profiles;
CREATE POLICY "customer_intel_workspace_access" ON public.customer_intelligence_profiles
  FOR ALL USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "contact_memories_workspace_access" ON public.contact_memories;
CREATE POLICY "contact_memories_workspace_access" ON public.contact_memories
  FOR ALL USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "product_affinities_workspace_access" ON public.product_affinities;
CREATE POLICY "product_affinities_workspace_access" ON public.product_affinities
  FOR ALL USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "sales_signals_workspace_access" ON public.sales_signals;
CREATE POLICY "sales_signals_workspace_access" ON public.sales_signals
  FOR ALL USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "followup_schedules_workspace_access" ON public.followup_schedules;
CREATE POLICY "followup_schedules_workspace_access" ON public.followup_schedules
  FOR ALL USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "conv_evaluations_workspace_access" ON public.conversation_evaluations;
CREATE POLICY "conv_evaluations_workspace_access" ON public.conversation_evaluations
  FOR ALL USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));

DROP POLICY IF EXISTS "eval_test_cases_workspace_access" ON public.eval_test_cases;
CREATE POLICY "eval_test_cases_workspace_access" ON public.eval_test_cases
  FOR ALL USING (public.is_workspace_member(workspace_id))
  WITH CHECK (public.is_workspace_member(workspace_id));
