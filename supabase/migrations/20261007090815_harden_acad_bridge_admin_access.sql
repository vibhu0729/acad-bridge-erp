/*
# Harden Acad Bridge administrator access

1. Modified access
- Remove anonymous execution from role lookup and role-management functions.
- Restrict profile updates so signed-in users can update only their own non-role details.

2. Security
- Keep role assignment in the admin-only security-definer function.
- Prevent users from changing their own role through direct table updates.
- Preserve all existing data and application tables.

3. Important notes
- The admin account is provisioned separately through the authenticated service setup.
- No password or credential is stored in application tables or browser code.
*/

REVOKE EXECUTE ON FUNCTION public.current_user_role() FROM anon;
REVOKE EXECUTE ON FUNCTION public.set_profile_role(uuid, text) FROM anon;

REVOKE UPDATE ON public.profiles FROM authenticated;
GRANT UPDATE (full_name, department, updated_at) ON public.profiles TO authenticated;

DROP POLICY IF EXISTS "profiles_update_self_details" ON public.profiles;
CREATE POLICY "profiles_update_self_details" ON public.profiles FOR UPDATE TO authenticated
USING (id = auth.uid())
WITH CHECK (id = auth.uid());
