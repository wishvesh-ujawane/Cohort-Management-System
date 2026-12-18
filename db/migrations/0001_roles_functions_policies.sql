-- Roles, ownership, triggers, helper and kernel functions, row-level security, grants and the
-- permission catalogue for the Phase 0 tables. Source: DATABASE §2, §3, §6.3, §8, §9.

-- Database roles (DATABASE §2.2). The login role gets its password at provisioning, never here.
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_owner') THEN
    CREATE ROLE app_owner NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_server') THEN
    CREATE ROLE app_server LOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user NOLOGIN;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_system') THEN
    CREATE ROLE app_system NOLOGIN;
  END IF;
END
$$;

GRANT app_user, app_system TO app_server;
GRANT app_owner TO CURRENT_USER;

ALTER SCHEMA app OWNER TO app_owner;
ALTER TABLE app.organisation OWNER TO app_owner;
ALTER TABLE app.permission OWNER TO app_owner;
ALTER TABLE app.team OWNER TO app_owner;
ALTER TABLE app.staff_user OWNER TO app_owner;
ALTER TABLE app.role OWNER TO app_owner;
ALTER TABLE app.role_permission OWNER TO app_owner;
ALTER TABLE app.staff_role OWNER TO app_owner;
ALTER TABLE app.event OWNER TO app_owner;
ALTER TABLE app.job OWNER TO app_owner;
ALTER TABLE app.idempotency_record OWNER TO app_owner;
ALTER TABLE app.audit_entry OWNER TO app_owner;
ALTER TABLE app.rate_limit_counter OWNER TO app_owner;

REVOKE ALL ON SCHEMA app FROM PUBLIC;
GRANT USAGE ON SCHEMA app TO app_user, app_system;

-- Shared trigger: updated_at on every update (DATABASE §3.1).
CREATE FUNCTION app.set_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END
$$;

CREATE TRIGGER organisation_set_updated_at BEFORE UPDATE ON app.organisation FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
CREATE TRIGGER team_set_updated_at BEFORE UPDATE ON app.team FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
CREATE TRIGGER staff_user_set_updated_at BEFORE UPDATE ON app.staff_user FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
CREATE TRIGGER role_set_updated_at BEFORE UPDATE ON app.role FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
CREATE TRIGGER job_set_updated_at BEFORE UPDATE ON app.job FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();
CREATE TRIGGER idempotency_record_set_updated_at BEFORE UPDATE ON app.idempotency_record FOR EACH ROW EXECUTE FUNCTION app.set_updated_at();

-- Append-only tables reject update, delete and truncate, even from a superuser (DATABASE §6.3).
CREATE FUNCTION app.reject_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'app.% is append-only', TG_TABLE_NAME USING ERRCODE = 'P0001';
END
$$;

CREATE TRIGGER audit_entry_append_only BEFORE UPDATE OR DELETE ON app.audit_entry FOR EACH ROW EXECUTE FUNCTION app.reject_change();
CREATE TRIGGER audit_entry_no_truncate BEFORE TRUNCATE ON app.audit_entry FOR EACH STATEMENT EXECUTE FUNCTION app.reject_change();
CREATE TRIGGER event_append_only BEFORE UPDATE OR DELETE ON app.event FOR EACH ROW EXECUTE FUNCTION app.reject_change();
CREATE TRIGGER event_no_truncate BEFORE TRUNCATE ON app.event FOR EACH STATEMENT EXECUTE FUNCTION app.reject_change();

-- A scoped permission needs a scope on every grant; an unscoped one must not have one (DATABASE §5.2).
CREATE FUNCTION app.check_role_permission_scope() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE
  v_scoped boolean;
BEGIN
  SELECT p.scoped INTO v_scoped FROM app.permission p WHERE p.key = NEW.permission_key;
  IF v_scoped AND NEW.scope IS NULL THEN
    RAISE EXCEPTION 'permission % needs a scope', NEW.permission_key USING ERRCODE = '23514';
  END IF;
  IF NOT v_scoped AND NEW.scope IS NOT NULL THEN
    RAISE EXCEPTION 'permission % takes no scope', NEW.permission_key USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER role_permission_scope BEFORE INSERT OR UPDATE ON app.role_permission FOR EACH ROW EXECUTE FUNCTION app.check_role_permission_scope();

-- Helper functions (DATABASE §8.2). Settings are read with nullif(..., ''): once a transaction
-- has set a value, Postgres reports an empty string on that connection, never null (DATABASE §2.3).
CREATE FUNCTION app.current_org() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT nullif(current_setting('app.org_id', true), '')::uuid
$$;

CREATE FUNCTION app.current_staff() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT nullif(current_setting('app.staff_id', true), '')::uuid
$$;

CREATE FUNCTION app.actor_kind() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT nullif(current_setting('app.actor_kind', true), '')
$$;

CREATE FUNCTION app.aal() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT nullif(current_setting('app.aal', true), '')
$$;

CREATE FUNCTION app.is_active_staff() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1 FROM app.staff_user s
    WHERE s.id = app.current_staff()
      AND s.org_id = app.current_org()
      AND s.status = 'active'
      AND (s.access_expires_at IS NULL OR s.access_expires_at > now())
  )
$$;

-- The widest scope across the staff member's active roles, or null when not granted.
CREATE FUNCTION app.scope_for(p_permission text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE max(CASE rp.scope WHEN 'all' THEN 3 WHEN 'team' THEN 2 WHEN 'own' THEN 1 END)
           WHEN 3 THEN 'all' WHEN 2 THEN 'team' WHEN 1 THEN 'own'
         END
  FROM app.staff_role sr
  JOIN app.role r ON r.id = sr.role_id AND r.org_id = sr.org_id AND r.archived_at IS NULL
  JOIN app.role_permission rp ON rp.role_id = r.id AND rp.permission_key = p_permission
  WHERE sr.staff_user_id = app.current_staff()
    AND sr.org_id = app.current_org()
    AND app.is_active_staff()
$$;

-- True for a scoped permission with any scope, or an unscoped permission that is granted.
CREATE FUNCTION app.has_perm(p_permission text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1
    FROM app.staff_role sr
    JOIN app.role r ON r.id = sr.role_id AND r.org_id = sr.org_id AND r.archived_at IS NULL
    JOIN app.role_permission rp ON rp.role_id = r.id AND rp.permission_key = p_permission
    WHERE sr.staff_user_id = app.current_staff()
      AND sr.org_id = app.current_org()
      AND app.is_active_staff()
  )
$$;

CREATE FUNCTION app.in_scope(p_permission text, p_owner_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT CASE app.scope_for(p_permission)
    WHEN 'all' THEN true
    WHEN 'own' THEN p_owner_id IS NOT NULL AND p_owner_id = app.current_staff()
    WHEN 'team' THEN p_owner_id IS NOT NULL AND (
      p_owner_id = app.current_staff()
      OR EXISTS (
        SELECT 1
        FROM app.staff_user owner_row
        JOIN app.staff_user me ON me.id = app.current_staff()
        WHERE owner_row.id = p_owner_id
          AND owner_row.org_id = app.current_org()
          AND owner_row.team_id IS NOT NULL
          AND owner_row.team_id = me.team_id
      )
    )
    ELSE false
  END
$$;

-- Kernel functions (DATABASE §8.5). Organisation and actor come from the transaction settings,
-- never from arguments.
CREATE FUNCTION app.require_actor() RETURNS uuid
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_org uuid := app.current_org();
BEGIN
  IF v_org IS NULL
     OR app.actor_kind() IS NULL
     OR nullif(current_setting('app.interface', true), '') IS NULL THEN
    RAISE EXCEPTION 'no actor in this transaction' USING ERRCODE = '42501';
  END IF;
  IF app.actor_kind() = 'staff' AND NOT app.is_active_staff() THEN
    RAISE EXCEPTION 'staff actor is not active' USING ERRCODE = '42501';
  END IF;
  RETURN v_org;
END
$$;

CREATE FUNCTION app.record_audit(
  p_action_name text,
  p_outcome text,
  p_subject_type text DEFAULT NULL,
  p_subject_id uuid DEFAULT NULL,
  p_reason text DEFAULT NULL,
  p_before jsonb DEFAULT NULL,
  p_after jsonb DEFAULT NULL,
  p_client_hash bytea DEFAULT NULL
) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_org uuid := app.require_actor();
  v_id bigint;
BEGIN
  INSERT INTO app.audit_entry (
    org_id, at, actor_kind, actor_staff_id, interface, action_name, subject_type, subject_id,
    outcome, reason, before, after, request_id, client_hash
  ) VALUES (
    v_org, now(), app.actor_kind(), app.current_staff(), current_setting('app.interface', true),
    p_action_name, p_subject_type, p_subject_id, p_outcome, p_reason, p_before, p_after,
    nullif(current_setting('app.request_id', true), ''), p_client_hash
  ) RETURNING id INTO v_id;
  RETURN v_id;
END
$$;

CREATE FUNCTION app.record_event(
  p_type text,
  p_subject_type text,
  p_subject_id uuid,
  p_data jsonb DEFAULT '{}'::jsonb,
  p_is_silent boolean DEFAULT false
) RETURNS bigint
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_org uuid := app.require_actor();
  v_id bigint;
BEGIN
  INSERT INTO app.event (
    org_id, type, occurred_at, actor_kind, actor_staff_id, interface, subject_type, subject_id,
    data, is_silent
  ) VALUES (
    v_org, p_type, now(), app.actor_kind(), app.current_staff(),
    current_setting('app.interface', true), p_subject_type, p_subject_id, p_data, p_is_silent
  ) RETURNING id INTO v_id;
  RETURN v_id;
END
$$;

-- A repeated idempotency key returns the existing job, so a retry never queues a second one.
CREATE FUNCTION app.enqueue_job(
  p_kind text,
  p_payload jsonb,
  p_idempotency_key text,
  p_due_at timestamptz,
  p_max_attempts integer,
  p_cause_event_id bigint DEFAULT NULL
) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_org uuid := app.require_actor();
  v_id uuid;
BEGIN
  INSERT INTO app.job (org_id, kind, payload, due_at, max_attempts, idempotency_key, cause_event_id)
  VALUES (v_org, p_kind, p_payload, p_due_at, p_max_attempts, p_idempotency_key, p_cause_event_id)
  ON CONFLICT ON CONSTRAINT job_org_id_idempotency_key_key DO NOTHING
  RETURNING id INTO v_id;
  IF v_id IS NULL THEN
    SELECT j.id INTO v_id FROM app.job j WHERE j.org_id = v_org AND j.idempotency_key = p_idempotency_key;
  END IF;
  RETURN v_id;
END
$$;

-- Returns 'claimed' (run the action), 'replay' (return the stored result) or 'conflict' (the
-- same key with a different request). A claim rolls back with its transaction, so a failed
-- action leaves nothing behind and can be retried.
CREATE FUNCTION app.idempotency_begin(p_scope text, p_key text, p_request_hash bytea)
RETURNS TABLE (state text, result jsonb)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_org uuid := app.require_actor();
  v_id uuid;
  v_row app.idempotency_record%ROWTYPE;
BEGIN
  INSERT INTO app.idempotency_record (org_id, scope, key, request_hash, result, expires_at)
  VALUES (v_org, p_scope, p_key, p_request_hash, '{}'::jsonb, now() + interval '7 days')
  ON CONFLICT ON CONSTRAINT idempotency_record_org_id_scope_key_key DO NOTHING
  RETURNING id INTO v_id;
  IF v_id IS NOT NULL THEN
    RETURN QUERY SELECT 'claimed'::text, NULL::jsonb;
    RETURN;
  END IF;

  SELECT * INTO v_row FROM app.idempotency_record r
  WHERE r.org_id = v_org AND r.scope = p_scope AND r.key = p_key
  FOR UPDATE;

  IF v_row.expires_at <= now() THEN
    UPDATE app.idempotency_record
    SET request_hash = p_request_hash, result = '{}'::jsonb, expires_at = now() + interval '7 days'
    WHERE id = v_row.id;
    RETURN QUERY SELECT 'claimed'::text, NULL::jsonb;
  ELSIF v_row.request_hash <> p_request_hash THEN
    RETURN QUERY SELECT 'conflict'::text, NULL::jsonb;
  ELSE
    RETURN QUERY SELECT 'replay'::text, v_row.result;
  END IF;
END
$$;

CREATE FUNCTION app.idempotency_finish(p_scope text, p_key text, p_result jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  v_org uuid := app.require_actor();
BEGIN
  UPDATE app.idempotency_record
  SET result = p_result
  WHERE org_id = v_org AND scope = p_scope AND key = p_key;
END
$$;

ALTER FUNCTION app.set_updated_at() OWNER TO app_owner;
ALTER FUNCTION app.reject_change() OWNER TO app_owner;
ALTER FUNCTION app.check_role_permission_scope() OWNER TO app_owner;
ALTER FUNCTION app.current_org() OWNER TO app_owner;
ALTER FUNCTION app.current_staff() OWNER TO app_owner;
ALTER FUNCTION app.actor_kind() OWNER TO app_owner;
ALTER FUNCTION app.aal() OWNER TO app_owner;
ALTER FUNCTION app.is_active_staff() OWNER TO app_owner;
ALTER FUNCTION app.scope_for(text) OWNER TO app_owner;
ALTER FUNCTION app.has_perm(text) OWNER TO app_owner;
ALTER FUNCTION app.in_scope(text, uuid) OWNER TO app_owner;
ALTER FUNCTION app.require_actor() OWNER TO app_owner;
ALTER FUNCTION app.record_audit(text, text, text, uuid, text, jsonb, jsonb, bytea) OWNER TO app_owner;
ALTER FUNCTION app.record_event(text, text, uuid, jsonb, boolean) OWNER TO app_owner;
ALTER FUNCTION app.enqueue_job(text, jsonb, text, timestamptz, integer, bigint) OWNER TO app_owner;
ALTER FUNCTION app.idempotency_begin(text, text, bytea) OWNER TO app_owner;
ALTER FUNCTION app.idempotency_finish(text, text, jsonb) OWNER TO app_owner;

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA app FROM PUBLIC;
GRANT EXECUTE ON FUNCTION
  app.current_org(), app.current_staff(), app.actor_kind(), app.aal(), app.is_active_staff(),
  app.scope_for(text), app.has_perm(text), app.in_scope(text, uuid),
  app.record_audit(text, text, text, uuid, text, jsonb, jsonb, bytea),
  app.record_event(text, text, uuid, jsonb, boolean),
  app.enqueue_job(text, jsonb, text, timestamptz, integer, bigint),
  app.idempotency_begin(text, text, bytea),
  app.idempotency_finish(text, text, jsonb)
TO app_user, app_system;

-- Table rights (DATABASE §8.4). Audit, events, jobs and idempotency records are written only
-- through the kernel functions; staff get no direct rights on them except reading audit and events.
GRANT SELECT ON app.organisation, app.permission, app.team, app.staff_user, app.role,
  app.role_permission, app.staff_role, app.audit_entry, app.event TO app_user;
GRANT INSERT, UPDATE ON app.team, app.staff_user, app.role, app.staff_role TO app_user;
GRANT INSERT ON app.role_permission TO app_user;

GRANT SELECT ON app.organisation, app.permission, app.team, app.staff_user, app.role,
  app.role_permission, app.staff_role, app.audit_entry, app.event TO app_system;
GRANT SELECT, INSERT, UPDATE ON app.job TO app_system;
GRANT SELECT, INSERT, UPDATE, DELETE ON app.idempotency_record, app.rate_limit_counter TO app_system;

-- Row-level security (DATABASE §9): on for every table, default deny, organisation in every policy.
ALTER TABLE app.organisation ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.permission ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.team ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.staff_user ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.role ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.role_permission ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.staff_role ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.event ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.job ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.idempotency_record ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.audit_entry ENABLE ROW LEVEL SECURITY;
ALTER TABLE app.rate_limit_counter ENABLE ROW LEVEL SECURITY;

-- organisation and permission have no org_id: the organisation is the row itself, and the
-- permission catalogue is product data readable inside an organisation context.
CREATE POLICY organisation_user_select ON app.organisation FOR SELECT TO app_user
  USING (id = (SELECT app.current_org()) AND (SELECT app.is_active_staff()));
CREATE POLICY organisation_system_select ON app.organisation FOR SELECT TO app_system
  USING (id = (SELECT app.current_org()));

CREATE POLICY permission_user_select ON app.permission FOR SELECT TO app_user
  USING ((SELECT app.is_active_staff()));
CREATE POLICY permission_system_select ON app.permission FOR SELECT TO app_system
  USING ((SELECT app.current_org()) IS NOT NULL);

-- Staff pattern: any active colleague may read names; writes need staff.manage.
CREATE POLICY staff_user_user_select ON app.staff_user FOR SELECT TO app_user
  USING (org_id = (SELECT app.current_org()) AND (SELECT app.is_active_staff()));
CREATE POLICY staff_user_user_insert ON app.staff_user FOR INSERT TO app_user
  WITH CHECK (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('staff.manage')));
CREATE POLICY staff_user_user_update ON app.staff_user FOR UPDATE TO app_user
  USING (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('staff.manage')))
  WITH CHECK (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('staff.manage')));
CREATE POLICY staff_user_system_select ON app.staff_user FOR SELECT TO app_system
  USING (org_id = (SELECT app.current_org()));

CREATE POLICY staff_role_user_select ON app.staff_role FOR SELECT TO app_user
  USING (org_id = (SELECT app.current_org()) AND (SELECT app.is_active_staff()));
CREATE POLICY staff_role_user_insert ON app.staff_role FOR INSERT TO app_user
  WITH CHECK (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('staff.manage')));
CREATE POLICY staff_role_user_update ON app.staff_role FOR UPDATE TO app_user
  USING (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('staff.manage')))
  WITH CHECK (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('staff.manage')));
CREATE POLICY staff_role_system_select ON app.staff_role FOR SELECT TO app_system
  USING (org_id = (SELECT app.current_org()));

-- Permission-only pattern.
CREATE POLICY team_user_select ON app.team FOR SELECT TO app_user
  USING (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('staff.read')));
CREATE POLICY team_user_insert ON app.team FOR INSERT TO app_user
  WITH CHECK (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('staff.manage')));
CREATE POLICY team_user_update ON app.team FOR UPDATE TO app_user
  USING (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('staff.manage')))
  WITH CHECK (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('staff.manage')));
CREATE POLICY team_system_select ON app.team FOR SELECT TO app_system
  USING (org_id = (SELECT app.current_org()));

CREATE POLICY role_user_select ON app.role FOR SELECT TO app_user
  USING (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('roles.manage')));
CREATE POLICY role_user_insert ON app.role FOR INSERT TO app_user
  WITH CHECK (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('roles.manage')));
CREATE POLICY role_user_update ON app.role FOR UPDATE TO app_user
  USING (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('roles.manage')))
  WITH CHECK (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('roles.manage')));
CREATE POLICY role_system_select ON app.role FOR SELECT TO app_system
  USING (org_id = (SELECT app.current_org()));

-- Child of role: the parent's organisation decides.
CREATE POLICY role_permission_user_select ON app.role_permission FOR SELECT TO app_user
  USING (
    (SELECT app.has_perm('roles.manage'))
    AND EXISTS (SELECT 1 FROM app.role r WHERE r.id = role_id AND r.org_id = (SELECT app.current_org()))
  );
CREATE POLICY role_permission_user_insert ON app.role_permission FOR INSERT TO app_user
  WITH CHECK (
    (SELECT app.has_perm('roles.manage'))
    AND EXISTS (SELECT 1 FROM app.role r WHERE r.id = role_id AND r.org_id = (SELECT app.current_org()))
  );
CREATE POLICY role_permission_system_select ON app.role_permission FOR SELECT TO app_system
  USING (EXISTS (SELECT 1 FROM app.role r WHERE r.id = role_id AND r.org_id = (SELECT app.current_org())));

-- Control: audit and events are read with audit.read and written only through kernel functions.
CREATE POLICY audit_entry_user_select ON app.audit_entry FOR SELECT TO app_user
  USING (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('audit.read')));
CREATE POLICY audit_entry_system_select ON app.audit_entry FOR SELECT TO app_system
  USING (org_id = (SELECT app.current_org()));
CREATE POLICY event_user_select ON app.event FOR SELECT TO app_user
  USING (org_id = (SELECT app.current_org()) AND (SELECT app.has_perm('audit.read')));
CREATE POLICY event_system_select ON app.event FOR SELECT TO app_system
  USING (org_id = (SELECT app.current_org()));

-- System only: no app_user policy.
CREATE POLICY job_system_all ON app.job FOR ALL TO app_system
  USING (org_id = (SELECT app.current_org()))
  WITH CHECK (org_id = (SELECT app.current_org()));
CREATE POLICY idempotency_record_system_all ON app.idempotency_record FOR ALL TO app_system
  USING (org_id = (SELECT app.current_org()))
  WITH CHECK (org_id = (SELECT app.current_org()));
-- No org_id by design (DATABASE §5.12); an organisation context is still required.
CREATE POLICY rate_limit_counter_system_all ON app.rate_limit_counter FOR ALL TO app_system
  USING ((SELECT app.current_org()) IS NOT NULL)
  WITH CHECK ((SELECT app.current_org()) IS NOT NULL);

-- The permission catalogue (DATABASE §11.2): product data, the same in every deployment.
-- Each later phase adds the keys its actions and policies use.
INSERT INTO app.permission (key, module, risk_class, scoped, requires_aal2, description) VALUES
  ('staff.read', 'staff', 'read', false, false, 'See colleagues'' contact details and teams'),
  ('staff.manage', 'staff', 'access', false, true, 'Invite and deactivate staff and change their roles'),
  ('roles.manage', 'roles', 'access', false, true, 'Create and change roles and their permissions'),
  ('audit.read', 'audit', 'read', false, false, 'Read the audit log and business events');
