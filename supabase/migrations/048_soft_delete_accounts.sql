BEGIN;

-- 1. Soft-delete marker. CRM data and auth users remain untouched.
ALTER TABLE public.accounts
  ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ;

-- 2. Central active-account and role check.
CREATE OR REPLACE FUNCTION public.is_account_member(
  target_account_id UUID,
  min_role public.account_role_enum DEFAULT 'viewer'
) RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.accounts a ON a.id = p.account_id
    WHERE p.user_id = auth.uid()
      AND p.account_id = target_account_id
      AND a.deleted_at IS NULL
      AND CASE p.account_role
        WHEN 'owner' THEN 4
        WHEN 'admin' THEN 3
        WHEN 'agent' THEN 2
        WHEN 'viewer' THEN 1
      END >= CASE min_role
        WHEN 'owner' THEN 4
        WHEN 'admin' THEN 3
        WHEN 'agent' THEN 2
        WHEN 'viewer' THEN 1
      END
  );
$$;

ALTER FUNCTION public.is_account_member(UUID, public.account_role_enum)
  OWNER TO postgres;

GRANT EXECUTE ON FUNCTION public.is_account_member(UUID, public.account_role_enum)
  TO authenticated, service_role;

-- 3. Block profile updates for deactivated accounts.
DROP POLICY IF EXISTS profiles_update ON public.profiles;

CREATE POLICY profiles_update ON public.profiles
FOR UPDATE
USING (
  auth.uid() = user_id
  AND public.is_account_member(account_id)
)
WITH CHECK (
  auth.uid() = user_id
  AND public.is_account_member(account_id)
);

-- 4. Preserve existing owner-only clinic access, but require active account.
DO $$
DECLARE
  policy_record RECORD;
BEGIN
  FOR policy_record IN
    SELECT *
    FROM (VALUES
      ('clinics', 'Users can manage own clinics'),
      ('clinic_doctors', 'Users can manage own clinic doctors'),
      ('clinic_services', 'Users can manage own clinic services'),
      ('clinic_working_hours', 'Users can manage own clinic working hours'),
      ('clinic_appointment_settings', 'Users can manage own appointment settings'),
      ('clinic_bot_settings', 'Users can manage own bot settings'),
      ('clinic_knowledge_base', 'Users can manage own knowledge base')
    ) AS policies(table_name, policy_name)
  LOOP
    EXECUTE format(
      'DROP POLICY IF EXISTS %I ON public.%I',
      policy_record.policy_name,
      policy_record.table_name
    );

    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR ALL
       USING (
         auth.uid() = user_id
         AND public.is_account_member(
           (SELECT p.account_id FROM public.profiles p WHERE p.user_id = auth.uid())
         )
       )
       WITH CHECK (
         auth.uid() = user_id
         AND public.is_account_member(
           (SELECT p.account_id FROM public.profiles p WHERE p.user_id = auth.uid())
         )
       )',
      policy_record.policy_name,
      policy_record.table_name
    );
  END LOOP;
END $$;

-- 5. Clinic payment settings: preserve owner-only access.
DROP POLICY IF EXISTS "Users can manage own clinic payment settings"
  ON public.clinic_payment_settings;

CREATE POLICY "Users can manage own clinic payment settings"
ON public.clinic_payment_settings
FOR ALL
USING (
  auth.uid() = user_id
  AND public.is_account_member(
    (SELECT p.account_id FROM public.profiles p WHERE p.user_id = auth.uid())
  )
  AND EXISTS (
    SELECT 1
    FROM public.clinics c
    WHERE c.id = clinic_payment_settings.clinic_id
      AND c.user_id = auth.uid()
  )
)
WITH CHECK (
  auth.uid() = user_id
  AND public.is_account_member(
    (SELECT p.account_id FROM public.profiles p WHERE p.user_id = auth.uid())
  )
  AND EXISTS (
    SELECT 1
    FROM public.clinics c
    WHERE c.id = clinic_payment_settings.clinic_id
      AND c.user_id = auth.uid()
  )
);

-- 6. Notifications must belong to an active account.
DROP POLICY IF EXISTS notifications_select ON public.notifications;
DROP POLICY IF EXISTS notifications_update ON public.notifications;

CREATE POLICY notifications_select ON public.notifications
FOR SELECT
USING (
  auth.uid() = user_id
  AND public.is_account_member(account_id)
);

CREATE POLICY notifications_update ON public.notifications
FOR UPDATE
USING (
  auth.uid() = user_id
  AND public.is_account_member(account_id)
)
WITH CHECK (
  auth.uid() = user_id
  AND public.is_account_member(account_id)
);

-- 7. Protect SECURITY DEFINER member-management RPCs.
CREATE OR REPLACE FUNCTION public.set_member_role(
  p_user_id UUID,
  p_new_role public.account_role_enum
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_account_id UUID;
  v_caller_role public.account_role_enum;
  v_target_account_id UUID;
  v_target_role public.account_role_enum;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  SELECT account_id, account_role
  INTO v_caller_account_id, v_caller_role
  FROM public.profiles
  WHERE user_id = auth.uid();

  IF v_caller_account_id IS NULL
     OR NOT public.is_account_member(v_caller_account_id, 'admin') THEN
    RAISE EXCEPTION 'CRM account is deactivated or access is denied'
      USING ERRCODE = '42501';
  END IF;

  IF v_caller_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'This action requires the admin role or higher'
      USING ERRCODE = '42501';
  END IF;

  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Cannot change your own role' USING ERRCODE = '22023';
  END IF;

  SELECT account_id, account_role
  INTO v_target_account_id, v_target_role
  FROM public.profiles
  WHERE user_id = p_user_id;

  IF v_target_account_id IS NULL THEN
    RAISE EXCEPTION 'Target user not found' USING ERRCODE = '22023';
  END IF;

  IF v_target_account_id <> v_caller_account_id THEN
    RAISE EXCEPTION 'Target user is not a member of your account'
      USING ERRCODE = '42501';
  END IF;

  IF v_target_role = 'owner' THEN
    RAISE EXCEPTION 'Use transfer_account_ownership to demote an owner'
      USING ERRCODE = '22023';
  END IF;

  IF p_new_role = 'owner' THEN
    RAISE EXCEPTION 'Use transfer_account_ownership to promote to owner'
      USING ERRCODE = '22023';
  END IF;

  UPDATE public.profiles
  SET account_role = p_new_role
  WHERE user_id = p_user_id;
END;
$$;

ALTER FUNCTION public.set_member_role(UUID, public.account_role_enum)
  OWNER TO postgres;
REVOKE ALL ON FUNCTION public.set_member_role(UUID, public.account_role_enum)
  FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_member_role(UUID, public.account_role_enum)
  TO authenticated;

CREATE OR REPLACE FUNCTION public.remove_account_member(
  p_user_id UUID
) RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_account_id UUID;
  v_caller_role public.account_role_enum;
  v_target_account_id UUID;
  v_target_role public.account_role_enum;
  v_target_name TEXT;
  v_target_email TEXT;
  v_new_account_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  SELECT account_id, account_role
  INTO v_caller_account_id, v_caller_role
  FROM public.profiles
  WHERE user_id = auth.uid();

  IF v_caller_account_id IS NULL
     OR NOT public.is_account_member(v_caller_account_id, 'admin') THEN
    RAISE EXCEPTION 'CRM account is deactivated or access is denied'
      USING ERRCODE = '42501';
  END IF;

  IF v_caller_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'This action requires the admin role or higher'
      USING ERRCODE = '42501';
  END IF;

  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Cannot remove yourself; transfer ownership or leave the account instead'
      USING ERRCODE = '22023';
  END IF;

  SELECT account_id, account_role, full_name, email
  INTO v_target_account_id, v_target_role, v_target_name, v_target_email
  FROM public.profiles
  WHERE user_id = p_user_id;

  IF v_target_account_id IS NULL THEN
    RAISE EXCEPTION 'Target user not found' USING ERRCODE = '22023';
  END IF;

  IF v_target_account_id <> v_caller_account_id THEN
    RAISE EXCEPTION 'Target user is not a member of your account'
      USING ERRCODE = '42501';
  END IF;

  IF v_target_role = 'owner' THEN
    RAISE EXCEPTION 'Cannot remove the account owner; transfer ownership first'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.accounts (name, owner_user_id)
  VALUES (
    COALESCE(NULLIF(v_target_name, ''), v_target_email, 'My account'),
    p_user_id
  )
  RETURNING id INTO v_new_account_id;

  UPDATE public.profiles
  SET account_id = v_new_account_id,
      account_role = 'owner'
  WHERE user_id = p_user_id;

  RETURN v_new_account_id;
END;
$$;

ALTER FUNCTION public.remove_account_member(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.remove_account_member(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.remove_account_member(UUID) TO authenticated;

CREATE OR REPLACE FUNCTION public.transfer_account_ownership(
  p_new_owner_user_id UUID
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_account_id UUID;
  v_caller_role public.account_role_enum;
  v_target_account_id UUID;
  v_target_role public.account_role_enum;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  SELECT account_id, account_role
  INTO v_caller_account_id, v_caller_role
  FROM public.profiles
  WHERE user_id = auth.uid();

  IF v_caller_account_id IS NULL
     OR NOT public.is_account_member(v_caller_account_id, 'owner') THEN
    RAISE EXCEPTION 'CRM account is deactivated or only the owner can transfer ownership'
      USING ERRCODE = '42501';
  END IF;

  IF v_caller_role <> 'owner' THEN
    RAISE EXCEPTION 'Only the account owner can transfer ownership'
      USING ERRCODE = '42501';
  END IF;

  IF p_new_owner_user_id = auth.uid() THEN
    RAISE EXCEPTION 'You are already the owner' USING ERRCODE = '22023';
  END IF;

  SELECT account_id, account_role
  INTO v_target_account_id, v_target_role
  FROM public.profiles
  WHERE user_id = p_new_owner_user_id;

  IF v_target_account_id IS NULL THEN
    RAISE EXCEPTION 'Target user not found' USING ERRCODE = '22023';
  END IF;

  IF v_target_account_id <> v_caller_account_id THEN
    RAISE EXCEPTION 'Target user is not a member of your account'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.profiles
  SET account_role = 'admin'
  WHERE user_id = auth.uid();

  UPDATE public.profiles
  SET account_role = 'owner'
  WHERE user_id = p_new_owner_user_id;

  UPDATE public.accounts
  SET owner_user_id = p_new_owner_user_id
  WHERE id = v_caller_account_id;
END;
$$;

ALTER FUNCTION public.transfer_account_ownership(UUID) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.transfer_account_ownership(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.transfer_account_ownership(UUID) TO authenticated;

-- 8. Block presence heartbeat writes for deactivated accounts.
CREATE OR REPLACE FUNCTION public.touch_presence(
  p_status TEXT DEFAULT 'online'
) RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_account_id UUID;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Unauthorized' USING ERRCODE = '42501';
  END IF;

  IF p_status NOT IN ('online', 'away') THEN
    RAISE EXCEPTION 'Invalid presence status: %', p_status
      USING ERRCODE = '22023';
  END IF;

  SELECT account_id
  INTO v_account_id
  FROM public.profiles
  WHERE user_id = auth.uid();

  IF v_account_id IS NULL
     OR NOT public.is_account_member(v_account_id) THEN
    RAISE EXCEPTION 'CRM account is deactivated'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.member_presence (user_id, account_id, status, last_seen_at)
  VALUES (auth.uid(), v_account_id, p_status, now())
  ON CONFLICT (user_id) DO UPDATE
  SET status = EXCLUDED.status,
      last_seen_at = now(),
      account_id = EXCLUDED.account_id;
END;
$$;

ALTER FUNCTION public.touch_presence(TEXT) OWNER TO postgres;
GRANT EXECUTE ON FUNCTION public.touch_presence(TEXT) TO authenticated;




-- DEACTIVATION_STORAGE_WRITE_GUARDS
-- Preserve existing folder conventions while blocking inactive accounts.

DO $$
DECLARE
  r RECORD;
  access_check TEXT;
  clause TEXT;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('avatars', 'Users can upload their own avatar', 'INSERT'),
      ('avatars', 'Users can update their own avatar', 'UPDATE'),
      ('avatars', 'Users can delete their own avatar', 'DELETE'),
      ('doctor-photos', 'Users can upload doctor photos', 'INSERT'),
      ('doctor-photos', 'Users can update doctor photos', 'UPDATE'),
      ('doctor-photos', 'Users can delete doctor photos', 'DELETE')
    ) AS x(bucket_name, policy_name, operation)
  LOOP
    access_check := format(
      'bucket_id = %L
       AND auth.uid()::text = (storage.foldername(name))[1]
       AND public.is_account_member(
         (SELECT p.account_id FROM public.profiles p WHERE p.user_id = auth.uid())
       )',
      r.bucket_name
    );

    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', r.policy_name);

    IF r.operation = 'INSERT' THEN
      clause := format('WITH CHECK (%s)', access_check);
    ELSIF r.operation = 'UPDATE' THEN
      clause := format('USING (%s) WITH CHECK (%s)', access_check, access_check);
    ELSE
      clause := format('USING (%s)', access_check);
    END IF;

    EXECUTE format(
      'CREATE POLICY %I ON storage.objects FOR %s %s',
      r.policy_name, r.operation, clause
    );
  END LOOP;
END $$;

-- Flow media supports both account-scoped and legacy user-scoped paths.
DO $$
DECLARE
  r RECORD;
  access_check TEXT;
  clause TEXT;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('Members can upload flow media', 'INSERT'),
      ('Members can update flow media', 'UPDATE'),
      ('Members can delete flow media', 'DELETE')
    ) AS x(policy_name, operation)
  LOOP
    access_check := $check$
      bucket_id = 'flow-media'
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND public.is_account_member(p.account_id)
          AND (
            ('account-' || p.account_id::text) = (storage.foldername(name))[1]
            OR auth.uid()::text = (storage.foldername(name))[1]
          )
      )
    $check$;

    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', r.policy_name);

    IF r.operation = 'INSERT' THEN
      clause := format('WITH CHECK (%s)', access_check);
    ELSIF r.operation = 'UPDATE' THEN
      clause := format('USING (%s) WITH CHECK (%s)', access_check, access_check);
    ELSE
      clause := format('USING (%s)', access_check);
    END IF;

    EXECUTE format(
      'CREATE POLICY %I ON storage.objects FOR %s %s',
      r.policy_name, r.operation, clause
    );
  END LOOP;
END $$;

-- Remove obsolete pre-account-scoping flow-media policy names.
DROP POLICY IF EXISTS "Users can upload their own flow media" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own flow media" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own flow media" ON storage.objects;

-- Chat media account-folder writes.
DO $$
DECLARE
  r RECORD;
  access_check TEXT;
  clause TEXT;
BEGIN
  FOR r IN
    SELECT * FROM (VALUES
      ('Members can upload chat media', 'INSERT'),
      ('Members can update chat media', 'UPDATE'),
      ('Members can delete chat media', 'DELETE')
    ) AS x(policy_name, operation)
  LOOP
    access_check := $check$
      bucket_id = 'chat-media'
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.user_id = auth.uid()
          AND ('account-' || p.account_id::text) = (storage.foldername(name))[1]
          AND public.is_account_member(p.account_id)
      )
    $check$;

    EXECUTE format('DROP POLICY IF EXISTS %I ON storage.objects', r.policy_name);

    IF r.operation = 'INSERT' THEN
      clause := format('WITH CHECK (%s)', access_check);
    ELSIF r.operation = 'UPDATE' THEN
      clause := format('USING (%s) WITH CHECK (%s)', access_check, access_check);
    ELSE
      clause := format('USING (%s)', access_check);
    END IF;

    EXECUTE format(
      'CREATE POLICY %I ON storage.objects FOR %s %s',
      r.policy_name, r.operation, clause
    );
  END LOOP;
END $$;


-- Block customer deletion RPC for deactivated accounts.
CREATE OR REPLACE FUNCTION public.delete_customers_with_appointments(
  p_contact_ids UUID[]
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_account_id UUID;
  v_account_role TEXT;
  v_clinic_id UUID;
  v_owned_count BIGINT;
  v_unique_count BIGINT;
  v_deleted_appointments BIGINT := 0;
  v_deleted_contacts BIGINT := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Please sign in again.' USING ERRCODE = '42501';
  END IF;

  IF p_contact_ids IS NULL
     OR cardinality(p_contact_ids) = 0
     OR cardinality(p_contact_ids) > 100
     OR array_position(p_contact_ids, NULL::UUID) IS NOT NULL THEN
    RAISE EXCEPTION 'Invalid customer selection.' USING ERRCODE = '22023';
  END IF;

  SELECT COUNT(DISTINCT selected_id)
    INTO v_unique_count
  FROM unnest(p_contact_ids) AS selected(selected_id);

  IF v_unique_count <> cardinality(p_contact_ids) THEN
    RAISE EXCEPTION 'Duplicate customer selection.' USING ERRCODE = '22023';
  END IF;

  SELECT p.account_id, p.account_role
    INTO v_account_id, v_account_role
  FROM public.profiles p
  WHERE p.user_id = v_user_id;

  IF v_account_id IS NULL THEN
    RAISE EXCEPTION 'Your workspace could not be verified.' USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_account_member(v_account_id) THEN
    RAISE EXCEPTION 'Your workspace is deactivated or access is denied.'
      USING ERRCODE = '42501';
  END IF;

  IF v_account_role IS NULL
     OR v_account_role NOT IN ('owner', 'admin', 'agent') THEN
    RAISE EXCEPTION 'You do not have permission to delete customers.' USING ERRCODE = '42501';
  END IF;

  SELECT c.id
    INTO v_clinic_id
  FROM public.clinics c
  WHERE c.user_id = v_user_id
  ORDER BY c.created_at DESC
  LIMIT 1;

  IF v_clinic_id IS NULL THEN
    RAISE EXCEPTION 'Your clinic could not be verified.' USING ERRCODE = '42501';
  END IF;

  PERFORM c.id
  FROM public.contacts c
  WHERE c.account_id = v_account_id
    AND c.id = ANY (p_contact_ids)
  FOR UPDATE;

  SELECT COUNT(*)
    INTO v_owned_count
  FROM public.contacts c
  WHERE c.account_id = v_account_id
    AND c.id = ANY (p_contact_ids);

  IF v_owned_count <> cardinality(p_contact_ids) THEN
    RAISE EXCEPTION 'Some customers were not found in your workspace.' USING ERRCODE = 'P0002';
  END IF;

  DELETE FROM public.appointments a
  WHERE a.clinic_id = v_clinic_id
    AND a.contact_id IN (
      SELECT selected_id::TEXT
      FROM unnest(p_contact_ids) AS selected(selected_id)
    );
  GET DIAGNOSTICS v_deleted_appointments = ROW_COUNT;

  DELETE FROM public.contacts c
  WHERE c.account_id = v_account_id
    AND c.id = ANY (p_contact_ids);
  GET DIAGNOSTICS v_deleted_contacts = ROW_COUNT;

  IF v_deleted_contacts <> cardinality(p_contact_ids) THEN
    RAISE EXCEPTION 'Not all selected customers could be deleted.' USING ERRCODE = '40001';
  END IF;

  RETURN jsonb_build_object(
    'success', TRUE,
    'deletedCount', v_deleted_contacts,
    'deletedAppointmentsCount', v_deleted_appointments
  );
END;
$$;

REVOKE ALL ON FUNCTION public.delete_customers_with_appointments(UUID[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.delete_customers_with_appointments(UUID[]) FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_customers_with_appointments(UUID[]) TO authenticated;

COMMIT;
