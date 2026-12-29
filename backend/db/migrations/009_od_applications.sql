CREATE TABLE IF NOT EXISTS public.od_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.users(id),
  student_name text NOT NULL,
  roll_no text NOT NULL,
  section text NOT NULL,
  batch text NOT NULL,
  event text NOT NULL,
  institution text NOT NULL,
  venue text NOT NULL,
  starts date NOT NULL,
  ends date NOT NULL,
  proof text NOT NULL,
  status text NOT NULL DEFAULT 'Pending advisor',
  advisor_id uuid REFERENCES public.users(id),
  hod_id uuid REFERENCES public.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (status IN ('Pending advisor','Pending HOD','Meet HOD','Approved','Rejected')),
  UNIQUE(student_id,event,starts)
);
ALTER TABLE public.od_applications ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.od_applications FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.od_applications TO service_role;
