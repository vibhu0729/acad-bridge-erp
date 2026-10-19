/*
# Add teacher/student collaboration workflow

1. Modified tables
- `documents`: add `category` column to classify files (assignment, research_paper, notes, project, other).
- `documents`: add `feedback` column for teacher review notes on student submissions.
- `document_requests`: add `requester_email` column so teachers/students can see who submitted a request without joining profiles.
- `profiles`: relax SELECT policy so all authenticated users can see the people directory (name, role, department, email).

2. Modified functions
- `handle_new_user`: read `requested_role` from user metadata and assign it on profile creation (student or teacher only — admin is never assignable from signup).

3. Security
- Profiles SELECT is now open to all authenticated users so the People directory works for students and teachers.
- Document/request RLS policies are unchanged — teachers and admins see everything, students see their own.
- Role column on profiles remains NOT updatable by users (only via admin RPC `set_profile_role`).

4. Important notes
- Existing documents get category='other' and feedback='' by default.
- New signups can choose student or teacher; the trigger enforces only those two values.
- No data is lost; all new columns are nullable or have safe defaults.
*/

ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS category text NOT NULL DEFAULT 'other' CHECK (category IN ('assignment', 'research_paper', 'notes', 'project', 'other'));

ALTER TABLE public.documents
  ADD COLUMN IF NOT EXISTS feedback text NOT NULL DEFAULT '';

ALTER TABLE public.document_requests
  ADD COLUMN IF NOT EXISTS requester_email text NOT NULL DEFAULT '';

-- Allow all authenticated users to read profiles (people directory)
DROP POLICY IF EXISTS "profiles_select_self_or_staff" ON public.profiles;
CREATE POLICY "profiles_select_all_authenticated" ON public.profiles FOR SELECT TO authenticated USING (true);

-- Update trigger to respect requested_role from signup metadata
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
BEGIN
  v_role := COALESCE(new.raw_user_meta_data ->> 'requested_role', 'student');
  IF v_role NOT IN ('student', 'teacher') THEN
    v_role := 'student';
  END IF;
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (new.id, COALESCE(new.raw_user_meta_data ->> 'full_name', ''), v_role)
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;
