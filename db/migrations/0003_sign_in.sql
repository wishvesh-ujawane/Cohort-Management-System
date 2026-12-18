-- Sign-in: invitation rights and policies, the two sign-in functions and the sign-in rate-limit
-- policy. Source: DATABASE §5.2, §8.6, §9.2, decision DB-7; ARCHITECTURE §9.1, §10.1.

ALTER TABLE app.invitation OWNER TO app_owner;

CREATE TRIGGER invitation_set_updated_at BEFORE UPDATE ON app.invitation FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

-- Staff pattern (DATABASE §9.2): any active colleague may read; writes need staff.manage.
GRANT SELECT, INSERT, UPDATE ON app.invitation TO app_user;
GRANT SELECT ON app.invitation TO app_system;

ALTER TABLE app.invitation ENABLE ROW LEVEL SECURITY;

CREATE POLICY invitation_user_select ON app.invitation FOR SELECT TO app_user
  USING (org_id = (SELECT app.current_org()) AND (SELECT app.is_active_staff()));
CREATE POLICY invitation_user_insert ON app.invitation FOR INSERT TO app_user
  WITH CHECK (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('staff.manage')));
CREATE POLICY invitation_user_update ON app.invitation FOR UPDATE TO app_user
  USING (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('staff.manage')))
  WITH CHECK (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('staff.manage')));
CREATE POLICY invitation_system_select ON app.invitation FOR SELECT TO app_system
  USING (org_id = (SELECT app.current_org()));

-- Sign-in functions (DATABASE §8.6). A sign-in has no organisation yet, so the server calls these
-- in a system transaction with no organisation set, where every table policy denies. They are the
-- only way that transaction reaches a table.

-- The staff record linked to a signed-in identity, active or not. The helper functions then decide
-- whether that person may do anything (DATABASE §8.2).
CREATE FUNCTION app.identity_staff(p_auth_user_id uuid)
RETURNS TABLE (org_id uuid, staff_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s.org_id, s.id FROM app.staff_user s WHERE s.auth_user_id = p_auth_user_id
$$;

-- Links a verified sign-in identity to its staff record, at most once. In order:
--   1. an identity already linked returns its staff record;
--   2. one open, unexpired invitation for the email is accepted: the staff record is created or
--      reactivated, the invited roles are granted and the invitation is closed;
--   3. otherwise one active staff record with that email and no linked identity is linked.
-- Anything else, including an email that matches in more than one organisation, returns no row.
-- The audit entry and event are written as the staff member who signed in.
CREATE FUNCTION app.accept_sign_in(p_auth_user_id uuid, p_email text, p_display_name text)
RETURNS TABLE (org_id uuid, staff_id uuid)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_email text := lower(trim(p_email));
  v_name text := coalesce(nullif(trim(p_display_name), ''), split_part(lower(trim(p_email)), '@', 1));
  v_linked app.staff_user%ROWTYPE;
  v_staff app.staff_user%ROWTYPE;
  v_invitation app.invitation%ROWTYPE;
  v_matches integer;
  v_action text;
  v_event text;
  v_data jsonb := '{}'::jsonb;
BEGIN
  IF p_auth_user_id IS NULL OR v_email !~ '^[^@]+@[^@]+$' THEN
    RETURN;
  END IF;

  SELECT * INTO v_linked FROM app.staff_user s WHERE s.auth_user_id = p_auth_user_id FOR UPDATE;

  SELECT count(*) INTO v_matches FROM app.invitation i
  WHERE i.email = v_email AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > now()
    AND (i.access_expires_at IS NULL OR i.access_expires_at > now());

  IF v_matches = 1 THEN
    SELECT * INTO v_invitation FROM app.invitation i
    WHERE i.email = v_email AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > now()
      AND (i.access_expires_at IS NULL OR i.access_expires_at > now())
    FOR UPDATE;

    SELECT * INTO v_staff FROM app.staff_user s
    WHERE s.org_id = v_invitation.org_id AND s.email = v_email FOR UPDATE;

    IF v_linked.id IS NOT NULL AND v_linked.id IS DISTINCT FROM v_staff.id THEN
      RETURN;
    END IF;
    IF v_staff.id IS NOT NULL AND v_staff.auth_user_id IS NOT NULL
       AND v_staff.auth_user_id <> p_auth_user_id THEN
      RETURN;
    END IF;

    IF v_staff.id IS NULL THEN
      INSERT INTO app.staff_user (org_id, auth_user_id, email, display_name, status, access_expires_at)
      VALUES (v_invitation.org_id, p_auth_user_id, v_email, v_name, 'active', v_invitation.access_expires_at)
      RETURNING * INTO v_staff;
    ELSE
      UPDATE app.staff_user s
      SET auth_user_id = p_auth_user_id, status = 'active', deactivated_at = NULL,
          access_expires_at = v_invitation.access_expires_at
      WHERE s.id = v_staff.id
      RETURNING * INTO v_staff;
    END IF;

    -- Only the organisation's own roles that are still in use are granted.
    INSERT INTO app.staff_role (org_id, staff_user_id, role_id, granted_by)
    SELECT v_invitation.org_id, v_staff.id, r.id, v_invitation.invited_by
    FROM app.role r
    WHERE r.id = ANY (v_invitation.role_ids) AND r.org_id = v_invitation.org_id AND r.archived_at IS NULL
    ON CONFLICT ON CONSTRAINT staff_role_pkey DO NOTHING;

    UPDATE app.invitation i SET accepted_at = now() WHERE i.id = v_invitation.id;

    v_action := 'signIn.acceptInvitation';
    v_event := 'invitation.accepted';
    v_data := jsonb_build_object('invitationId', v_invitation.id);
  ELSIF v_linked.id IS NOT NULL THEN
    RETURN QUERY SELECT v_linked.org_id, v_linked.id;
    RETURN;
  ELSE
    SELECT count(*) INTO v_matches FROM app.staff_user s
    WHERE s.email = v_email AND s.auth_user_id IS NULL AND s.status = 'active';
    IF v_matches <> 1 THEN
      RETURN;
    END IF;
    UPDATE app.staff_user s SET auth_user_id = p_auth_user_id
    WHERE s.email = v_email AND s.auth_user_id IS NULL AND s.status = 'active'
    RETURNING * INTO v_staff;

    v_action := 'signIn.linkIdentity';
    v_event := 'staff_user.linked';
  END IF;

  PERFORM
    set_config('app.org_id', v_staff.org_id::text, true),
    set_config('app.staff_id', v_staff.id::text, true),
    set_config('app.actor_kind', 'staff', true);
  PERFORM app.record_audit(v_action, 'ok', 'staff_user', v_staff.id);
  PERFORM app.record_event(v_event, 'staff_user', v_staff.id, v_data);

  RETURN QUERY SELECT v_staff.org_id, v_staff.id;
END
$$;

ALTER FUNCTION app.identity_staff(uuid) OWNER TO app_owner;
ALTER FUNCTION app.accept_sign_in(uuid, text, text) OWNER TO app_owner;

REVOKE ALL ON FUNCTION app.identity_staff(uuid), app.accept_sign_in(uuid, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.identity_staff(uuid), app.accept_sign_in(uuid, text, text) TO app_system;

-- Sign-in attempts are counted before any organisation is known (API §13). Without an
-- organisation the system may touch only the sign-in buckets.
CREATE POLICY rate_limit_counter_system_sign_in ON app.rate_limit_counter FOR ALL TO app_system
  USING ((SELECT app.current_org()) IS NULL AND starts_with(bucket, 'sign_in:'))
  WITH CHECK ((SELECT app.current_org()) IS NULL AND starts_with(bucket, 'sign_in:'));
