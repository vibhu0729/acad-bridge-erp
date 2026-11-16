/*
# Admin approval gate for new signups

1. Modified tables
- `profiles`: new column `approval` (text: 'pending' | 'approved' | 'denied', default 'pending').
  All users existing before this migration are marked 'approved'.
- The signup trigger now honors the role a new user requested at signup ('student' or 'teacher')
  and leaves them 'pending' until an admin approves.

2. New functions (SECURITY DEFINER)
- `is_approved()`: true only when the signed-in user's profile is approved. Used inside row-level
  security policies so unapproved accounts cannot read or write workspace data.
- `set_user_approval(p_user_id, p_approval, p_role)`: admin-only; approves or denies an account and
  optionally sets its final role at approval time. Admins cannot deny themselves.

3. Security changes
- Every workspace data policy (documents, document_requests, file_requests, pbl_groups,
  pbl_messages, document_updates, academic-files storage) now additionally requires
  `is_approved()`. Pending/denied users can only see their own profile.
- Profile policies unchanged: users can still read/update their own profile (needed for the
  waiting screen), staff can read all profiles so admins can review pending accounts.
- `acquire_resource_lock` now refuses unapproved callers.

4. Important notes
- No existing rows are deleted or lost; existing users are all grandfathered in as approved.
- Denied users remain signed in but see a blocked screen and have no data access.
*/

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS approval text NOT NULL DEFAULT 'pending'
  CHECK (approval IN ('pending', 'approved', 'denied'));

UPDATE public.profiles SET approval = 'approved' WHERE approval = 'pending';

CREATE OR REPLACE FUNCTION public.is_approved()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE((SELECT approval = 'approved' FROM public.profiles WHERE id = auth.uid()), false);
$$;

REVOKE EXECUTE ON FUNCTION public.is_approved() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_approved() TO authenticated;

CREATE OR REPLACE FUNCTION public.set_user_approval(p_user_id uuid, p_approval text, p_role text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.current_user_role() <> 'admin' THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  IF p_approval NOT IN ('pending', 'approved', 'denied') THEN
    RAISE EXCEPTION 'Invalid approval state';
  END IF;
  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Admins cannot change their own approval state';
  END IF;
  IF p_role IS NOT NULL AND p_role NOT IN ('student', 'teacher', 'admin') THEN
    RAISE EXCEPTION 'Invalid role';
  END IF;
  UPDATE public.profiles
  SET approval = p_approval, role = COALESCE(p_role, role), updated_at = now()
  WHERE id = p_user_id;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.set_user_approval(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_user_approval(uuid, text, text) TO authenticated;

-- Signup trigger: honor the requested role, stay pending
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    new.id,
    COALESCE(new.raw_user_meta_data ->> 'full_name', ''),
    CASE
      WHEN new.raw_user_meta_data ->> 'requested_role' IN ('student', 'teacher')
        THEN new.raw_user_meta_data ->> 'requested_role'
      ELSE 'student'
    END
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN new;
END;
$$;

-- Documents
DROP POLICY IF EXISTS "documents_select_scoped" ON public.documents;
CREATE POLICY "documents_select_scoped" ON public.documents FOR SELECT TO authenticated
USING (public.is_approved() AND (owner_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin')));
DROP POLICY IF EXISTS "documents_insert_owner" ON public.documents;
CREATE POLICY "documents_insert_owner" ON public.documents FOR INSERT TO authenticated
WITH CHECK (public.is_approved() AND owner_id = auth.uid());
DROP POLICY IF EXISTS "documents_update_scoped" ON public.documents;
CREATE POLICY "documents_update_scoped" ON public.documents FOR UPDATE TO authenticated
USING (public.is_approved() AND (owner_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin')))
WITH CHECK (public.is_approved() AND (owner_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin')));
DROP POLICY IF EXISTS "documents_delete_scoped" ON public.documents;
CREATE POLICY "documents_delete_scoped" ON public.documents FOR DELETE TO authenticated
USING (public.is_approved() AND (owner_id = auth.uid() OR public.current_user_role() = 'admin'));

-- Document requests
DROP POLICY IF EXISTS "requests_select_scoped" ON public.document_requests;
CREATE POLICY "requests_select_scoped" ON public.document_requests FOR SELECT TO authenticated
USING (public.is_approved() AND (requester_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin')));
DROP POLICY IF EXISTS "requests_insert_self" ON public.document_requests;
CREATE POLICY "requests_insert_self" ON public.document_requests FOR INSERT TO authenticated
WITH CHECK (public.is_approved() AND requester_id = auth.uid());
DROP POLICY IF EXISTS "requests_update_scoped" ON public.document_requests;
CREATE POLICY "requests_update_scoped" ON public.document_requests FOR UPDATE TO authenticated
USING (public.is_approved() AND (requester_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin')))
WITH CHECK (public.is_approved() AND (requester_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin')));
DROP POLICY IF EXISTS "requests_delete_scoped" ON public.document_requests;
CREATE POLICY "requests_delete_scoped" ON public.document_requests FOR DELETE TO authenticated
USING (public.is_approved() AND (requester_id = auth.uid() OR public.current_user_role() = 'admin'));

-- File requests
DROP POLICY IF EXISTS "file_requests_select_scoped" ON public.file_requests;
CREATE POLICY "file_requests_select_scoped" ON public.file_requests FOR SELECT TO authenticated
USING (public.is_approved() AND (student_id = auth.uid() OR teacher_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin')));
DROP POLICY IF EXISTS "file_requests_insert_staff" ON public.file_requests;
CREATE POLICY "file_requests_insert_staff" ON public.file_requests FOR INSERT TO authenticated
WITH CHECK (public.is_approved() AND teacher_id = auth.uid() AND public.current_user_role() IN ('teacher', 'admin'));
DROP POLICY IF EXISTS "file_requests_update_scoped" ON public.file_requests;
CREATE POLICY "file_requests_update_scoped" ON public.file_requests FOR UPDATE TO authenticated
USING (public.is_approved() AND (student_id = auth.uid() OR teacher_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin')))
WITH CHECK (public.is_approved() AND (student_id = auth.uid() OR teacher_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin')));
DROP POLICY IF EXISTS "file_requests_delete_staff" ON public.file_requests;
CREATE POLICY "file_requests_delete_staff" ON public.file_requests FOR DELETE TO authenticated
USING (public.is_approved() AND (teacher_id = auth.uid() OR public.current_user_role() = 'admin'));

-- PBL groups and messages
DROP POLICY IF EXISTS "pbl_groups_select_all" ON public.pbl_groups;
CREATE POLICY "pbl_groups_select_all" ON public.pbl_groups FOR SELECT TO authenticated
USING (public.is_approved());
DROP POLICY IF EXISTS "pbl_groups_insert_staff" ON public.pbl_groups;
CREATE POLICY "pbl_groups_insert_staff" ON public.pbl_groups FOR INSERT TO authenticated
WITH CHECK (public.is_approved() AND public.current_user_role() IN ('teacher', 'admin'));
DROP POLICY IF EXISTS "pbl_groups_update_staff" ON public.pbl_groups;
CREATE POLICY "pbl_groups_update_staff" ON public.pbl_groups FOR UPDATE TO authenticated
USING (public.is_approved() AND public.current_user_role() IN ('teacher', 'admin'))
WITH CHECK (public.is_approved() AND public.current_user_role() IN ('teacher', 'admin'));
DROP POLICY IF EXISTS "pbl_groups_delete_staff" ON public.pbl_groups;
CREATE POLICY "pbl_groups_delete_staff" ON public.pbl_groups FOR DELETE TO authenticated
USING (public.is_approved() AND (public.current_user_role() IN ('teacher', 'admin') OR created_by = auth.uid()));

DROP POLICY IF EXISTS "pbl_messages_select_all" ON public.pbl_messages;
CREATE POLICY "pbl_messages_select_all" ON public.pbl_messages FOR SELECT TO authenticated
USING (public.is_approved());
DROP POLICY IF EXISTS "pbl_messages_insert_auth" ON public.pbl_messages;
CREATE POLICY "pbl_messages_insert_auth" ON public.pbl_messages FOR INSERT TO authenticated
WITH CHECK (public.is_approved() AND sender_id = auth.uid());
DROP POLICY IF EXISTS "pbl_messages_delete_own" ON public.pbl_messages;
CREATE POLICY "pbl_messages_delete_own" ON public.pbl_messages FOR DELETE TO authenticated
USING (public.is_approved() AND sender_id = auth.uid());

-- Document updates
DROP POLICY IF EXISTS "document_updates_select_scoped" ON public.document_updates;
CREATE POLICY "document_updates_select_scoped" ON public.document_updates FOR SELECT TO authenticated
USING (public.is_approved() AND EXISTS (
  SELECT 1 FROM public.documents d WHERE d.id = document_id AND (d.owner_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin'))));
DROP POLICY IF EXISTS "document_updates_insert_scoped" ON public.document_updates;
CREATE POLICY "document_updates_insert_scoped" ON public.document_updates FOR INSERT TO authenticated
WITH CHECK (public.is_approved() AND author_id = auth.uid() AND EXISTS (
  SELECT 1 FROM public.documents d WHERE d.id = document_id AND (d.owner_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin'))));
DROP POLICY IF EXISTS "document_updates_delete_own" ON public.document_updates;
CREATE POLICY "document_updates_delete_own" ON public.document_updates FOR DELETE TO authenticated
USING (public.is_approved() AND author_id = auth.uid());

-- Storage: unapproved users cannot read or upload files
DROP POLICY IF EXISTS "academic_files_select_own_or_staff" ON storage.objects;
CREATE POLICY "academic_files_select_own_or_staff" ON storage.objects FOR SELECT TO authenticated
USING (public.is_approved() AND bucket_id = 'academic-files' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.current_user_role() IN ('teacher', 'admin')));
DROP POLICY IF EXISTS "academic_files_insert_own" ON storage.objects;
CREATE POLICY "academic_files_insert_own" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (public.is_approved() AND bucket_id = 'academic-files' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "academic_files_update_own" ON storage.objects;
CREATE POLICY "academic_files_update_own" ON storage.objects FOR UPDATE TO authenticated
USING (public.is_approved() AND bucket_id = 'academic-files' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (public.is_approved() AND bucket_id = 'academic-files' AND (storage.foldername(name))[1] = auth.uid()::text);
DROP POLICY IF EXISTS "academic_files_delete_own" ON storage.objects;
CREATE POLICY "academic_files_delete_own" ON storage.objects FOR DELETE TO authenticated
USING (public.is_approved() AND bucket_id = 'academic-files' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.current_user_role() = 'admin'));

-- Lock acquisition: refuse unapproved callers
CREATE OR REPLACE FUNCTION public.acquire_resource_lock(p_resource_id uuid, p_resource_title text)
RETURNS public.resource_locks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_lock public.resource_locks;
BEGIN
  IF NOT public.is_approved() THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;
  PERFORM public.expire_stale_locks();

  UPDATE public.resource_locks
  SET lease_expires_at = now() + interval '2 minutes'
  WHERE resource_id = p_resource_id AND status = 'held' AND holder_id = auth.uid()
  RETURNING * INTO v_lock;

  IF v_lock.id IS NOT NULL THEN
    RETURN v_lock;
  END IF;

  INSERT INTO public.resource_locks (resource_id, resource_title, holder_id, holder_name)
  VALUES (
    p_resource_id,
    p_resource_title,
    auth.uid(),
    COALESCE((SELECT full_name FROM public.profiles WHERE id = auth.uid()), 'Unknown')
  )
  RETURNING * INTO v_lock;

  RETURN v_lock;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'LOCK_HELD: another user currently holds this resource';
END;
$$;
