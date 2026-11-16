/*
# Timetable maker: sections, subjects, config, and generated entries

1. New Tables
- `tt_config`: one-row workspace configuration — working days per week and periods per day.
  - `id` (integer, primary key, always 1), `working_days` (int 1-6), `periods_per_day` (int 1-8)
- `tt_sections`: class sections (e.g. "Section A"). `id` uuid, `name` text unique, `created_by` uuid.
- `tt_subjects`: subjects with an assigned teacher and weekly session count.
  - `id` uuid, `name` text, `teacher_id` uuid references profiles, `sessions_per_week` int (1-10)
- `tt_entries`: generated timetable slots.
  - `id` uuid, `section_id`, `day` (0-5), `period` (0-7), `subject_id`, `teacher_id`
  - UNIQUE (section_id, day, period): a section can never be double-booked.
  - UNIQUE (teacher_id, day, period): a teacher can never teach two sections at once —
    the database itself enforces clash-free generation.

2. Security
- RLS enabled on all four tables.
- All authenticated users can read (timetables are shared department data).
- Only admins can create/update/delete (via current_user_role()).
- Grants match the policies: SELECT for authenticated; writes for authenticated (admin checked by RLS).

3. Important notes
- No existing tables or data are modified.
- Regenerating a timetable replaces entries; that replacement is the feature (admin-initiated).
*/

CREATE TABLE IF NOT EXISTS public.tt_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  working_days integer NOT NULL DEFAULT 5 CHECK (working_days BETWEEN 1 AND 6),
  periods_per_day integer NOT NULL DEFAULT 6 CHECK (periods_per_day BETWEEN 1 AND 8)
);

CREATE TABLE IF NOT EXISTS public.tt_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tt_subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  teacher_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sessions_per_week integer NOT NULL DEFAULT 3 CHECK (sessions_per_week BETWEEN 1 AND 10),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tt_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id uuid NOT NULL REFERENCES public.tt_sections(id) ON DELETE CASCADE,
  day integer NOT NULL CHECK (day BETWEEN 0 AND 5),
  period integer NOT NULL CHECK (period BETWEEN 0 AND 7),
  subject_id uuid NOT NULL REFERENCES public.tt_subjects(id) ON DELETE CASCADE,
  teacher_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tt_entries_section_idx ON public.tt_entries(section_id, day, period);
CREATE UNIQUE INDEX IF NOT EXISTS tt_entries_no_section_clash
  ON public.tt_entries(section_id, day, period);
CREATE UNIQUE INDEX IF NOT EXISTS tt_entries_no_teacher_clash
  ON public.tt_entries(teacher_id, day, period);

ALTER TABLE public.tt_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tt_sections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tt_subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tt_entries ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.tt_config, public.tt_sections, public.tt_subjects, public.tt_entries TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.tt_config, public.tt_sections, public.tt_subjects, public.tt_entries TO authenticated;

DROP POLICY IF EXISTS "tt_config_select_all" ON public.tt_config;
CREATE POLICY "tt_config_select_all" ON public.tt_config FOR SELECT
TO authenticated USING (true);
DROP POLICY IF EXISTS "tt_config_write_admin" ON public.tt_config;
CREATE POLICY "tt_config_write_admin" ON public.tt_config FOR INSERT
TO authenticated WITH CHECK (public.current_user_role() = 'admin');
DROP POLICY IF EXISTS "tt_config_update_admin" ON public.tt_config;
CREATE POLICY "tt_config_update_admin" ON public.tt_config FOR UPDATE
TO authenticated USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');
DROP POLICY IF EXISTS "tt_config_delete_admin" ON public.tt_config;
CREATE POLICY "tt_config_delete_admin" ON public.tt_config FOR DELETE
TO authenticated USING (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS "tt_sections_select_all" ON public.tt_sections;
CREATE POLICY "tt_sections_select_all" ON public.tt_sections FOR SELECT
TO authenticated USING (true);
DROP POLICY IF EXISTS "tt_sections_insert_admin" ON public.tt_sections;
CREATE POLICY "tt_sections_insert_admin" ON public.tt_sections FOR INSERT
TO authenticated WITH CHECK (public.current_user_role() = 'admin');
DROP POLICY IF EXISTS "tt_sections_update_admin" ON public.tt_sections;
CREATE POLICY "tt_sections_update_admin" ON public.tt_sections FOR UPDATE
TO authenticated USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');
DROP POLICY IF EXISTS "tt_sections_delete_admin" ON public.tt_sections;
CREATE POLICY "tt_sections_delete_admin" ON public.tt_sections FOR DELETE
TO authenticated USING (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS "tt_subjects_select_all" ON public.tt_subjects;
CREATE POLICY "tt_subjects_select_all" ON public.tt_subjects FOR SELECT
TO authenticated USING (true);
DROP POLICY IF EXISTS "tt_subjects_insert_admin" ON public.tt_subjects;
CREATE POLICY "tt_subjects_insert_admin" ON public.tt_subjects FOR INSERT
TO authenticated WITH CHECK (public.current_user_role() = 'admin');
DROP POLICY IF EXISTS "tt_subjects_update_admin" ON public.tt_subjects;
CREATE POLICY "tt_subjects_update_admin" ON public.tt_subjects FOR UPDATE
TO authenticated USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');
DROP POLICY IF EXISTS "tt_subjects_delete_admin" ON public.tt_subjects;
CREATE POLICY "tt_subjects_delete_admin" ON public.tt_subjects FOR DELETE
TO authenticated USING (public.current_user_role() = 'admin');

DROP POLICY IF EXISTS "tt_entries_select_all" ON public.tt_entries;
CREATE POLICY "tt_entries_select_all" ON public.tt_entries FOR SELECT
TO authenticated USING (true);
DROP POLICY IF EXISTS "tt_entries_insert_admin" ON public.tt_entries;
CREATE POLICY "tt_entries_insert_admin" ON public.tt_entries FOR INSERT
TO authenticated WITH CHECK (public.current_user_role() = 'admin');
DROP POLICY IF EXISTS "tt_entries_update_admin" ON public.tt_entries;
CREATE POLICY "tt_entries_update_admin" ON public.tt_entries FOR UPDATE
TO authenticated USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');
DROP POLICY IF EXISTS "tt_entries_delete_admin" ON public.tt_entries;
CREATE POLICY "tt_entries_delete_admin" ON public.tt_entries FOR DELETE
TO authenticated USING (public.current_user_role() = 'admin');
