-- Supabase only: applied by the provisioning workflow, never by local or CI runs (DATABASE §11.1).
-- The "before user created" sign-in hook (ARCHITECTURE §9.1, DATABASE §9.3). It rejects any new
-- Supabase Auth account whose email has no open invitation and no active staff record.
-- [VERIFY] ARCHITECTURE §20, item 4: prove on the preview deployment that an uninvited Google
-- account is rejected. Until then the callback removes such an account and ends its session.
--
-- Register it under Authentication > Hooks > Before User Created as the Postgres function
-- app.before_user_created.

CREATE OR REPLACE FUNCTION app.before_user_created(event jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_email text := lower(trim(coalesce(event -> 'user' ->> 'email', '')));
BEGIN
  IF v_email <> '' AND (
    EXISTS (
      SELECT 1 FROM app.invitation i
      WHERE i.email = v_email AND i.accepted_at IS NULL AND i.revoked_at IS NULL
        AND i.expires_at > now()
        AND (i.access_expires_at IS NULL OR i.access_expires_at > now())
    )
    OR EXISTS (
      SELECT 1 FROM app.staff_user s WHERE s.email = v_email AND s.status = 'active'
    )
  ) THEN
    RETURN '{}'::jsonb;
  END IF;
  RETURN jsonb_build_object(
    'error', jsonb_build_object('http_code', 403, 'message', 'not_invited')
  );
END
$$;

ALTER FUNCTION app.before_user_created(jsonb) OWNER TO app_owner;

-- Only Supabase Auth may run it. It gets no right on any table: the function reads them as their owner.
REVOKE ALL ON FUNCTION app.before_user_created(jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION app.before_user_created(jsonb) FROM anon, authenticated;
GRANT USAGE ON SCHEMA app TO supabase_auth_admin;
GRANT EXECUTE ON FUNCTION app.before_user_created(jsonb) TO supabase_auth_admin;
