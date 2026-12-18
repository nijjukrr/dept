
-- Migration 007: Placement Preparation Tracker Progress

CREATE TABLE IF NOT EXISTS public.placement_prep_progress (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  company_id text NOT NULL,
  problem_id text NOT NULL,
  xp integer NOT NULL DEFAULT 10,
  solved_date text NOT NULL,
  solved_at timestamptz DEFAULT now(),
  UNIQUE (user_id, problem_id)
);

CREATE INDEX IF NOT EXISTS idx_placement_prep_user ON public.placement_prep_progress (user_id, solved_date);

ALTER TABLE public.placement_prep_progress ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.placement_prep_progress FROM anon, authenticated;
GRANT ALL ON public.placement_prep_progress TO service_role;
