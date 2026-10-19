/*
# Add PBL interaction, teacher file requests, and research paper updates

1. New tables
- `pbl_groups`: Project-Based Learning groups with a name, topic, and a teacher supervisor.
- `pbl_messages`: chat messages within a PBL group — students and teachers can interact.
- `file_requests`: teacher-initiated requests asking a specific student to upload a file (title, category, instructions). The student fulfills it by uploading.
- `document_updates`: a visible-to-both update/comment thread on a document (e.g. progress notes, revision notes, questions). Students and teachers can post.

2. Security
- All tables RLS-enabled.
- PBL groups: teachers/admins can create; authenticated users can see all groups; group members post messages.
- File requests: teachers/admins create and see all; students see requests directed at them; students update status to fulfilled by linking an uploaded document.
- Document updates: anyone who can see the document (owner or staff) can read; owner or staff can post updates.

3. Important notes
- No existing data is touched.
- File requests are separate from document_requests to keep the teacher->student upload workflow distinct from general help requests.
- document_updates gives both teacher and student a shared timeline on a research paper.
*/

CREATE TABLE IF NOT EXISTS public.pbl_groups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  topic text NOT NULL DEFAULT '',
  supervisor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_by uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.pbl_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id uuid NOT NULL REFERENCES public.pbl_groups(id) ON DELETE CASCADE,
  sender_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.file_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  teacher_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL DEFAULT 'research_paper' CHECK (category IN ('assignment', 'research_paper', 'notes', 'project', 'other')),
  instructions text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'fulfilled', 'cancelled')),
  fulfilled_doc_id uuid REFERENCES public.documents(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.document_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.documents(id) ON DELETE CASCADE,
  author_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS pbl_messages_group_id_idx ON public.pbl_messages(group_id, created_at);
CREATE INDEX IF NOT EXISTS file_requests_student_id_idx ON public.file_requests(student_id);
CREATE INDEX IF NOT EXISTS file_requests_teacher_id_idx ON public.file_requests(teacher_id);
CREATE INDEX IF NOT EXISTS file_requests_status_idx ON public.file_requests(status);
CREATE INDEX IF NOT EXISTS document_updates_document_id_idx ON public.document_updates(document_id, created_at);

ALTER TABLE public.pbl_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pbl_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.file_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_updates ENABLE ROW LEVEL SECURITY;

-- PBL groups: all authenticated can see; teachers/admins can create; creator or admin can delete
CREATE POLICY "pbl_groups_select_all" ON public.pbl_groups FOR SELECT TO authenticated USING (true);
CREATE POLICY "pbl_groups_insert_staff" ON public.pbl_groups FOR INSERT TO authenticated WITH CHECK (public.current_user_role() IN ('teacher', 'admin'));
CREATE POLICY "pbl_groups_update_staff" ON public.pbl_groups FOR UPDATE TO authenticated USING (public.current_user_role() IN ('teacher', 'admin')) WITH CHECK (public.current_user_role() IN ('teacher', 'admin'));
CREATE POLICY "pbl_groups_delete_staff" ON public.pbl_groups FOR DELETE TO authenticated USING (public.current_user_role() IN ('teacher', 'admin') OR created_by = auth.uid());

-- PBL messages: all authenticated can read; any authenticated can post
CREATE POLICY "pbl_messages_select_all" ON public.pbl_messages FOR SELECT TO authenticated USING (true);
CREATE POLICY "pbl_messages_insert_auth" ON public.pbl_messages FOR INSERT TO authenticated WITH CHECK (sender_id = auth.uid());
CREATE POLICY "pbl_messages_delete_own" ON public.pbl_messages FOR DELETE TO authenticated USING (sender_id = auth.uid());

-- File requests: teachers/admins see all; students see their own (by student_id or teacher_id)
CREATE POLICY "file_requests_select_scoped" ON public.file_requests FOR SELECT TO authenticated
  USING (student_id = auth.uid() OR teacher_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin'));
CREATE POLICY "file_requests_insert_staff" ON public.file_requests FOR INSERT TO authenticated
  WITH CHECK (teacher_id = auth.uid() AND public.current_user_role() IN ('teacher', 'admin'));
CREATE POLICY "file_requests_update_scoped" ON public.file_requests FOR UPDATE TO authenticated
  USING (student_id = auth.uid() OR teacher_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin'))
  WITH CHECK (student_id = auth.uid() OR teacher_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin'));
CREATE POLICY "file_requests_delete_staff" ON public.file_requests FOR DELETE TO authenticated
  USING (teacher_id = auth.uid() OR public.current_user_role() = 'admin');

-- Document updates: readable by anyone who can see the document (owner or staff)
CREATE POLICY "document_updates_select_scoped" ON public.document_updates FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.documents d WHERE d.id = document_id AND (d.owner_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin')))
  );
CREATE POLICY "document_updates_insert_scoped" ON public.document_updates FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid() AND
    EXISTS (SELECT 1 FROM public.documents d WHERE d.id = document_id AND (d.owner_id = auth.uid() OR public.current_user_role() IN ('teacher', 'admin')))
  );
CREATE POLICY "document_updates_delete_own" ON public.document_updates FOR DELETE TO authenticated USING (author_id = auth.uid());

-- Grant table privileges to authenticated
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pbl_groups TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.pbl_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.file_requests TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.document_updates TO authenticated;
