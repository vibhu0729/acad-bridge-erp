/*
# Lock Acad Bridge public grants

1. Modified access
- Remove inherited public and anonymous execution from role-sensitive functions.
- Remove anonymous table privileges from all private ERP tables.

2. Security
- Only authenticated users can call role lookup and role management functions.
- Only authenticated users can reach profile, document, request, and audit data through the Data API.
- Existing row-level policies remain the source of authorization.

3. Important notes
- No tables or user data are deleted or changed.
- The admin account still requires a password accepted by the authentication provider.
*/

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_user_role() FROM anon;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated;

REVOKE ALL ON FUNCTION public.set_profile_role(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.set_profile_role(uuid, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.set_profile_role(uuid, text) TO authenticated;

REVOKE ALL ON public.profiles FROM anon;
REVOKE ALL ON public.documents FROM anon;
REVOKE ALL ON public.document_requests FROM anon;
REVOKE ALL ON public.audit_logs FROM anon;
