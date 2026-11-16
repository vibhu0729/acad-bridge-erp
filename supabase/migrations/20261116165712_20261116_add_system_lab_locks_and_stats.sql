/*
# System Lab: lease-based lock manager + database introspection

1. New Tables
- `resource_locks`: lease-based locks on workspace documents, used to demonstrate mutual exclusion.
  - `id` (uuid, primary key)
  - `resource_type` (text, default 'document')
  - `resource_id` (uuid) — the document being locked
  - `resource_title` (text) — denormalized title for display
  - `holder_id` (uuid, defaults to the signed-in user)
  - `holder_name` (text) — denormalized name for display
  - `acquired_at` (timestamptz)
  - `lease_expires_at` (timestamptz, defaults to now() + 2 minutes) — lease duration
  - `status` (text: 'held' or 'released')
  - A partial unique index guarantees at most ONE held lock per resource: mutual exclusion is
    enforced by the database itself, not by the app.

2. New Functions (SECURITY DEFINER, executable by `authenticated` only)
- `acquire_resource_lock(p_resource_id uuid, p_resource_title text)`: expires stale leases, then
  inserts a lock. Raises 'LOCK_HELD' if another user currently holds the resource. Re-acquiring
  your own held lock extends the lease instead.
- `release_resource_lock(p_resource_id uuid)`: releases the caller's held lock on a resource.
- `expire_stale_locks()`: marks held locks whose lease has passed as released.
- `db_storage_stats()`: returns live row counts, sequential vs index scans, index counts and total
  sizes for every public table, read from the database's own statistics collector.

3. Security
- RLS enabled on `resource_locks`.
- All authenticated users can read locks; writes happen only through the SECURITY DEFINER
  functions, which validate the holder.
- EXECUTE on the new functions revoked from PUBLIC/anon and granted to `authenticated`.
- SELECT grant on `resource_locks` to `authenticated` only.

4. Important notes
- No existing tables or data are modified.
- Locks are advisory workspace locks for the teaching lab; lease expiry guarantees recovery even
  if a holder never releases (no deadlocks: single resource per request, ordered expiry).
*/

CREATE TABLE IF NOT EXISTS public.resource_locks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_type text NOT NULL DEFAULT 'document',
  resource_id uuid NOT NULL,
  resource_title text NOT NULL DEFAULT '',
  holder_id uuid NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  holder_name text NOT NULL DEFAULT '',
  acquired_at timestamptz NOT NULL DEFAULT now(),
  lease_expires_at timestamptz NOT NULL DEFAULT (now() + interval '2 minutes'),
  status text NOT NULL DEFAULT 'held' CHECK (status IN ('held', 'released')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS resource_locks_resource_idx ON public.resource_locks(resource_id);
CREATE UNIQUE INDEX IF NOT EXISTS one_active_lock_per_resource
  ON public.resource_locks(resource_id) WHERE status = 'held';

ALTER TABLE public.resource_locks ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.resource_locks TO authenticated;

DROP POLICY IF EXISTS "locks_select_authenticated" ON public.resource_locks;
CREATE POLICY "locks_select_authenticated" ON public.resource_locks FOR SELECT
TO authenticated USING (true);

CREATE OR REPLACE FUNCTION public.expire_stale_locks()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.resource_locks
  SET status = 'released'
  WHERE status = 'held' AND lease_expires_at < now();
$$;

CREATE OR REPLACE FUNCTION public.acquire_resource_lock(p_resource_id uuid, p_resource_title text)
RETURNS public.resource_locks
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_lock public.resource_locks;
BEGIN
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

CREATE OR REPLACE FUNCTION public.release_resource_lock(p_resource_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.resource_locks
  SET status = 'released'
  WHERE resource_id = p_resource_id AND holder_id = auth.uid() AND status = 'held';
$$;

CREATE OR REPLACE FUNCTION public.db_storage_stats()
RETURNS TABLE (
  table_name text,
  live_rows bigint,
  seq_scans bigint,
  index_scans bigint,
  index_count bigint,
  total_size text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    c.relname::text AS table_name,
    s.n_live_tup AS live_rows,
    s.seq_scan AS seq_scans,
    s.idx_scan AS index_scans,
    (SELECT count(*)::bigint FROM pg_index i WHERE i.indrelid = c.oid) AS index_count,
    pg_size_pretty(pg_total_relation_size(c.oid)) AS total_size
  FROM pg_stat_user_tables s
  JOIN pg_class c ON c.oid = s.relid
  WHERE s.schemaname = 'public'
  ORDER BY pg_total_relation_size(c.oid) DESC;
$$;

REVOKE EXECUTE ON FUNCTION public.expire_stale_locks() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.acquire_resource_lock(uuid, text) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.release_resource_lock(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.db_storage_stats() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.expire_stale_locks() TO authenticated;
GRANT EXECUTE ON FUNCTION public.acquire_resource_lock(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.release_resource_lock(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.db_storage_stats() TO authenticated;
