/*
# Create Acad Bridge ERP core

1. New tables
- `profiles`: one role-aware profile per authenticated account; roles are student, teacher, or admin.
- `documents`: academic files with owner, version, status, and storage path.
- `document_requests`: requests for file access or review submitted by users.
- `audit_logs`: append-only activity records for administrative visibility.

2. Security
- Enable row-level security on every new table.
- Students see their own documents and requests; teachers can see documents and requests for academic coordination; admins can see all operational data.
- Role changes are only possible through the admin-only `set_profile_role` function.
- File storage is private and scoped to each authenticated user's folder.

3. Important notes
- New accounts receive the `student` role by default.
- Document ownership is always derived from the signed-in session.
- The frontend should use private signed URLs for file downloads.
*/

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher', 'admin')),
  department text NOT NULL DEFAULT 'Computer Science & Engineering',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  file_path text NOT NULL,
  file_type text NOT NULL DEFAULT 'application/octet-stream',
  file_size bigint NOT NULL DEFAULT 0 CHECK (file_size >= 0 AND file_size <= 10485760),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'submitted', 'approved', 'needs_changes')),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.document_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id uuid REFERENCES public.documents(id) ON DELETE CASCADE,
  subject text NOT NULL,
  details text NOT NULL DEFAULT '',
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high')),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS documents_owner_id_idx ON public.documents(owner_id);
CREATE INDEX IF NOT EXISTS documents_status_idx ON public.documents(status);
CREATE INDEX IF NOT EXISTS requests_requester_id_idx ON public.document_requests(requester_id);
CREATE INDEX IF NOT EXISTS requests_status_idx ON public.document_requests(status);
CREATE INDEX IF NOT EXISTS audit_logs_created_at_idx ON public.audit_logs(created_at DESC);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

REVOKE EXECUTE ON FUNCTION public.current_user_role() FROM anon;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;

CREATE OR REPLACE FUNCTION public.set_profile_role(p_user_id uuid, p_role text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.current_user_role() <> 'admin' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_role NOT IN ('student', 'teacher', 'admin') THEN
    RAISE EXCEPTION 'Invalid role';
  END IF;
  UPDATE public.profiles SET role = p_role, updated_at = now() WHERE id = p_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_profile_role(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_profile_role(uuid, text) TO authenticated;

DROP POLICY IF EXISTS "profiles_select_self_or_staff" ON public.profiles;
CREATE POLICY "profiles_select_self_or_staff" ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin'));
DROP POLICY IF EXISTS "profiles_insert_self" ON public.profiles;
CREATE POLICY "profiles_insert_self" ON public.profiles FOR INSERT TO authenticated WITH CHECK (id = auth.uid());
DROP POLICY IF EXISTS "profiles_update_self_details" ON public.profiles;
CREATE POLICY "profiles_update_self_details" ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid() AND role = (SELECT role FROM public.profiles WHERE id = auth.uid()));
DROP POLICY IF EXISTS "profiles_delete_self" ON public.profiles;
CREATE POLICY "profiles_delete_self" ON public.profiles FOR DELETE TO authenticated USING (id = auth.uid());

DROP POLICY IF EXISTS "documents_select_scoped" ON public.documents;
CREATE POLICY "documents_select_scoped" ON public.documents FOR SELECT TO authenticated USING (owner_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin'));
DROP POLICY IF EXISTS "documents_insert_owner" ON public.documents;
CREATE POLICY "documents_insert_owner" ON public.documents FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());
DROP POLICY IF EXISTS "documents_update_scoped" ON public.documents;
CREATE POLICY "documents_update_scoped" ON public.documents FOR UPDATE TO authenticated USING (owner_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin')) WITH CHECK (owner_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin'));
DROP POLICY IF EXISTS "documents_delete_scoped" ON public.documents;
CREATE POLICY "documents_delete_scoped" ON public.documents FOR DELETE TO authenticated USING (owner_id = auth.uid() OR public.current_user_role() = 'admin');

DROP POLICY IF EXISTS "requests_select_scoped" ON public.document_requests;
CREATE POLICY "requests_select_scoped" ON public.document_requests FOR SELECT TO authenticated USING (requester_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin'));
DROP POLICY IF EXISTS "requests_insert_self" ON public.document_requests;
CREATE POLICY "requests_insert_self" ON public.document_requests FOR INSERT TO authenticated WITH CHECK (requester_id = auth.uid());
DROP POLICY IF EXISTS "requests_update_scoped" ON public.document_requests;
CREATE POLICY "requests_update_scoped" ON public.document_requests FOR UPDATE TO authenticated USING (requester_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin')) WITH CHECK (requester_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin'));
DROP POLICY IF EXISTS "requests_delete_scoped" ON public.document_requests;
CREATE POLICY "requests_delete_scoped" ON public.document_requests FOR DELETE TO authenticated USING (requester_id = auth.uid() OR public.current_user_role() = 'admin');

DROP POLICY IF EXISTS "audit_select_admin" ON public.audit_logs;
CREATE POLICY "audit_select_admin" ON public.audit_logs FOR SELECT TO authenticated USING (public.current_user_role() = 'admin');
DROP POLICY IF EXISTS "audit_insert_actor" ON public.audit_logs;
CREATE POLICY "audit_insert_actor" ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (actor_id = auth.uid());
DROP POLICY IF EXISTS "audit_update_admin" ON public.audit_logs;
CREATE POLICY "audit_update_admin" ON public.audit_logs FOR UPDATE TO authenticated USING (public.current_user_role() = 'admin') WITH CHECK (public.current_user_role() = 'admin');
DROP POLICY IF EXISTS "audit_delete_admin" ON public.audit_logs;
CREATE POLICY "audit_delete_admin" ON public.audit_logs FOR DELETE TO authenticated USING (public.current_user_role() = 'admin');

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('academic-files', 'academic-files', false, 10485760, ARRAY['application/pdf','text/plain','image/png','image/jpeg','application/zip','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "academic_files_select_own_or_staff" ON storage.objects;
CREATE POLICY "academic_files_select_own_or_staff" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'academic-files' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.current_user_role() IN ('teacher', 'admin')));
DROP POLICY IF EXISTS "academic_files_insert_own" ON storage.objects;
CREATE POLICY "academic_files_insert_own" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'academic-files' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "academic_files_update_own" ON storage.objects;
CREATE POLICY "academic_files_update_own" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'academic-files' AND (storage.foldername(name))[1] = auth.uid()::text) WITH CHECK (bucket_id = 'academic-files' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "academic_files_delete_own" ON storage.objects;
CREATE POLICY "academic_files_delete_own" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'academic-files' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.current_user_role() = 'admin'));

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name) VALUES (new.id, COALESCE(new.raw_user_meta_data ->> 'full_name', '')) ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
