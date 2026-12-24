-- Migration 006: Class teacher, Register No / Roll No separation, OD Requests, Notifications, Internship Applications

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS is_hod boolean DEFAULT false;
ALTER TABLE public.faculty ADD COLUMN IF NOT EXISTS is_hod boolean DEFAULT false;
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS class_teacher text;

-- Academic tables & views (idempotent)
CREATE TABLE IF NOT EXISTS public.academic_students (
  roll_no text PRIMARY KEY,
  reg_no text,
  user_id uuid UNIQUE REFERENCES public.users(id) ON DELETE SET NULL,
  umis_no text NOT NULL UNIQUE,
  name text NOT NULL,
  email text,
  class text,
  class_teacher text,
  batch text NOT NULL,
  institution_roll_no text,
  photo_path text NOT NULL DEFAULT '',
  pdf_page integer NOT NULL DEFAULT 1,
  identity_status text NOT NULL DEFAULT 'exact_name_match' CHECK (identity_status IN ('exact_name_match', 'review_required'))
);

ALTER TABLE public.academic_students ADD COLUMN IF NOT EXISTS reg_no text;
ALTER TABLE public.academic_students ADD COLUMN IF NOT EXISTS class_teacher text;
CREATE INDEX IF NOT EXISTS academic_students_class_batch ON public.academic_students (class, batch);
CREATE INDEX IF NOT EXISTS academic_students_reg_no ON public.academic_students (reg_no);

CREATE TABLE IF NOT EXISTS public.student_semester_results (
  roll_no text NOT NULL REFERENCES public.academic_students(roll_no) ON DELETE CASCADE,
  reg_no text,
  semester smallint NOT NULL CHECK (semester >= 1 AND semester <= 8),
  exam_session text NOT NULL,
  sgpa numeric(4,2) CHECK (sgpa >= 0 AND sgpa <= 10),
  cgpa numeric(4,2) NOT NULL CHECK (cgpa >= 0 AND cgpa <= 10),
  semester_credits integer,
  earned_credits integer,
  cumulative_credits integer,
  source text NOT NULL DEFAULT 'MARKS',
  source_rank integer,
  PRIMARY KEY (roll_no, semester, exam_session)
);
ALTER TABLE public.student_semester_results ADD COLUMN IF NOT EXISTS reg_no text;
CREATE INDEX IF NOT EXISTS student_semester_results_cgpa ON public.student_semester_results (semester, exam_session, cgpa DESC);

CREATE TABLE IF NOT EXISTS public.student_course_results (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  roll_no text NOT NULL REFERENCES public.academic_students(roll_no) ON DELETE CASCADE,
  reg_no text,
  course_semester smallint NOT NULL CHECK (course_semester >= 1 AND course_semester <= 8),
  exam_session text NOT NULL,
  course_code text NOT NULL,
  course_name text NOT NULL,
  credits integer NOT NULL DEFAULT 0 CHECK (credits >= 0),
  grade text NOT NULL,
  grade_points numeric(4,2) NOT NULL DEFAULT 0 CHECK (grade_points >= 0 AND grade_points <= 10),
  result text NOT NULL CHECK (result IN ('PASS', 'RA', 'RA*')),
  pdf_page integer NOT NULL DEFAULT 1,
  UNIQUE (roll_no, course_semester, exam_session, course_code)
);
ALTER TABLE public.student_course_results ADD COLUMN IF NOT EXISTS reg_no text;
CREATE UNIQUE INDEX IF NOT EXISTS idx_student_course_results_upsert ON public.student_course_results (roll_no, course_code, exam_session);

DROP VIEW IF EXISTS public.student_cgpa_leaderboard;
CREATE VIEW public.student_cgpa_leaderboard WITH (security_invoker = true) AS
SELECT
  s.roll_no,
  s.reg_no,
  s.user_id,
  s.name,
  s.class,
  s.class_teacher,
  s.batch,
  s.photo_path,
  s.identity_status,
  r.semester,
  r.exam_session,
  r.sgpa,
  r.cgpa,
  r.semester_credits,
  r.earned_credits,
  r.cumulative_credits,
  dense_rank() OVER (PARTITION BY s.batch, r.semester, r.exam_session ORDER BY r.cgpa DESC) AS batch_rank,
  CASE
    WHEN s.class IS NOT NULL THEN dense_rank() OVER (PARTITION BY s.batch, s.class, r.semester, r.exam_session ORDER BY r.cgpa DESC)
    ELSE NULL::bigint
  END AS class_rank
FROM public.academic_students s
JOIN public.student_semester_results r USING (roll_no);

-- OD Requests workflow table
CREATE TABLE IF NOT EXISTS public.od_requests (
  id text PRIMARY KEY,
  team_name text NOT NULL,
  event_name text NOT NULL,
  venue text DEFAULT '',
  college_name text DEFAULT '',
  start_date text NOT NULL,
  end_date text NOT NULL,
  members jsonb NOT NULL DEFAULT '[]'::jsonb,
  remarks text DEFAULT '',
  student_class text,
  student_batch text,
  submitted_by text,
  submitted_by_name text,
  submitted_by_role text,
  advisor_id text,
  advisor_name text,
  advisor_remarks text DEFAULT '',
  status text NOT NULL DEFAULT 'pending_advisor' CHECK (status IN ('pending_advisor', 'approved_by_advisor', 'rejected_by_advisor')),
  hod_status text CHECK (hod_status IS NULL OR hod_status IN ('pending', 'meet', 'no')),
  hod_remarks text DEFAULT '',
  hod_updated_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_od_requests_class ON public.od_requests (student_class, status);
CREATE INDEX IF NOT EXISTS idx_od_requests_created ON public.od_requests (created_at DESC);

-- Notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
  id text PRIMARY KEY,
  recipient_id text NOT NULL,
  title text NOT NULL,
  message text NOT NULL,
  type text DEFAULT 'od_update',
  related_id text,
  is_read boolean DEFAULT false,
  created_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notifications_recipient ON public.notifications (recipient_id, is_read, created_at DESC);

-- Student Internship Applications tracking
CREATE TABLE IF NOT EXISTS public.internship_applications (
  id text PRIMARY KEY,
  user_id text NOT NULL,
  roll_no text,
  student_name text,
  opportunity_id text NOT NULL,
  title text NOT NULL,
  company text DEFAULT '',
  type text DEFAULT 'internship',
  link text DEFAULT '',
  status text DEFAULT 'applied',
  applied_at timestamptz DEFAULT now(),
  UNIQUE (user_id, opportunity_id)
);

-- Updated RPC using reviewed_by (matches schema.sql)
CREATE OR REPLACE FUNCTION public.delete_faculty_member(p_target_user_id uuid)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_role text;
BEGIN
  SELECT role INTO v_role FROM public.users WHERE id = p_target_user_id;
  IF NOT FOUND THEN
    RETURN json_build_object('success', false, 'code', 'NOT_FOUND', 'message', 'Faculty user not found.');
  END IF;

  IF v_role = 'admin' THEN
    RETURN json_build_object('success', false, 'code', 'FORBIDDEN_ADMIN', 'message', 'Admin accounts cannot be deleted via the faculty endpoint.');
  END IF;

  IF v_role != 'faculty' THEN
    RETURN json_build_object('success', false, 'code', 'FORBIDDEN_NON_FACULTY', 'message', 'Only faculty accounts can be deleted via this endpoint.');
  END IF;

  UPDATE public.achievements SET reviewed_by = NULL WHERE reviewed_by = p_target_user_id;
  DELETE FROM public.faculty WHERE user_id = p_target_user_id;
  DELETE FROM public.users WHERE id = p_target_user_id;

  RETURN json_build_object('success', true, 'message', 'Faculty deleted successfully.');
END;
$$;

-- RLS & service_role access
ALTER TABLE public.academic_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_semester_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_course_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.od_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.internship_applications ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.academic_students FROM anon, authenticated;
REVOKE ALL ON public.student_semester_results FROM anon, authenticated;
REVOKE ALL ON public.student_course_results FROM anon, authenticated;
REVOKE ALL ON public.student_cgpa_leaderboard FROM anon, authenticated;
REVOKE ALL ON public.od_requests FROM anon, authenticated;
REVOKE ALL ON public.notifications FROM anon, authenticated;
REVOKE ALL ON public.internship_applications FROM anon, authenticated;

GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_faculty_member(uuid) TO service_role;
