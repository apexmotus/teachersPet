-- ============================================================
-- Teacher's PET — Migration 003
-- School join approval, staff invite tokens, learner fields,
-- school directory search, rejected-account cleanup.
--
-- Spec: docs/spec-admin-onboarding-ux.md (sections 3, 5, 6)
-- Run in the Supabase SQL editor AFTER migration-002-phase2.sql.
-- Safe to re-run: every statement is idempotent.
--
-- Before running: enable pg_cron under Database → Extensions
-- (section 9 also tries to enable it, which works on most plans).
-- ============================================================


-- ============================================================
-- 1. PROFILES — membership status
-- Self-registered joiners start 'pending' until a Principal/DP approves.
-- Default is 'pending' so any path that forgets to set it fails closed.
-- Existing members are backfilled to 'approved' below.
-- ============================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS membership_status TEXT NOT NULL DEFAULT 'pending'
    CHECK (membership_status IN ('pending', 'approved', 'rejected')),
  ADD COLUMN IF NOT EXISTS requested_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS approved_by      UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at      TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejected_at      TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT;

-- Everyone already attached to a school keeps their access.
-- Guarded by approved_at IS NULL so a re-run never approves new pending users.
UPDATE public.profiles
SET membership_status = 'approved',
    approved_at       = COALESCE(approved_at, created_at, NOW())
WHERE school_id IS NOT NULL
  AND membership_status = 'pending'
  AND approved_at IS NULL
  AND requested_at IS NULL;

-- Approval queue lookups on the Staff page
CREATE INDEX IF NOT EXISTS idx_profiles_school_pending
  ON public.profiles (school_id, requested_at)
  WHERE membership_status = 'pending';

-- Nightly cleanup lookup
CREATE INDEX IF NOT EXISTS idx_profiles_rejected
  ON public.profiles (rejected_at)
  WHERE membership_status = 'rejected';


-- ============================================================
-- 2. HELPER FUNCTIONS — only approved members count as "in" a school
-- Every school-scoped RLS policy goes through get_my_school_id(), so this
-- single change locks pending/rejected users out of all school data.
-- ============================================================

CREATE OR REPLACE FUNCTION public.get_my_school_id()
RETURNS UUID LANGUAGE SQL SECURITY DEFINER STABLE
SET search_path = public AS $$
  SELECT school_id FROM public.profiles
  WHERE id = auth.uid() AND membership_status = 'approved';
$$;

CREATE OR REPLACE FUNCTION public.is_leadership()
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE
SET search_path = public AS $$
  SELECT COALESCE(
    (SELECT role IN ('dh', 'dp', 'principal') FROM public.profiles
     WHERE id = auth.uid() AND membership_status = 'approved'),
    FALSE
  );
$$;

-- Principal + Deputy Principal: approve joiners, add staff
CREATE OR REPLACE FUNCTION public.is_school_admin()
RETURNS BOOLEAN LANGUAGE SQL SECURITY DEFINER STABLE
SET search_path = public AS $$
  SELECT COALESCE(
    (SELECT role IN ('dp', 'principal') FROM public.profiles
     WHERE id = auth.uid() AND membership_status = 'approved'),
    FALSE
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_school_admin() TO authenticated;


-- ============================================================
-- 3. PROFILES — stop users editing privileged columns
-- profiles_update_own lets a user update their own row from the browser.
-- Without this guard they could set role = 'principal', switch school_id,
-- or approve themselves. Server actions use the service_role key, which
-- is not affected, so all legitimate changes go through the server.
-- ============================================================

CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
RETURNS TRIGGER LANGUAGE plpgsql
SET search_path = public AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') AND (
       NEW.role              IS DISTINCT FROM OLD.role
    OR NEW.school_id         IS DISTINCT FROM OLD.school_id
    OR NEW.membership_status IS DISTINCT FROM OLD.membership_status
    OR NEW.requested_at      IS DISTINCT FROM OLD.requested_at
    OR NEW.approved_by       IS DISTINCT FROM OLD.approved_by
    OR NEW.approved_at       IS DISTINCT FROM OLD.approved_at
    OR NEW.rejected_at       IS DISTINCT FROM OLD.rejected_at
    OR NEW.rejection_reason  IS DISTINCT FROM OLD.rejection_reason
  ) THEN
    RAISE EXCEPTION 'Not allowed to change role, school or membership status'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS protect_profile_privileged_columns ON public.profiles;
CREATE TRIGGER protect_profile_privileged_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged_columns();

-- Profiles are created by handle_new_user(); clients never need to insert
-- one, and this policy would let them insert a row with any school/role.
DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;


-- ============================================================
-- 4. STAFF INVITATIONS — 7-day "create your password" tokens
-- Supabase's own invite links expire with the project OTP expiry (max 24h),
-- so the app issues its own tokens. Only a SHA-256 hash is stored.
-- ============================================================

ALTER TABLE public.staff_invitations
  ADD COLUMN IF NOT EXISTS user_id    UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS token_hash TEXT,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

CREATE UNIQUE INDEX IF NOT EXISTS idx_invite_token_hash
  ON public.staff_invitations (token_hash)
  WHERE token_hash IS NOT NULL;

-- Revoke (spec 6.4) — the policy set from migration 002 had no DELETE
DROP POLICY IF EXISTS "inv_delete" ON public.staff_invitations;
CREATE POLICY "inv_delete" ON public.staff_invitations
  FOR DELETE USING (school_id = public.get_my_school_id() AND public.is_school_admin());


-- ============================================================
-- 5. handle_new_user — only trust an invitation, never sign-up metadata
-- Previously school_id and role were read straight from
-- raw_user_meta_data, which the person signing up controls: anyone could
-- call signUp({ data: { school_id, role: 'principal' } }) and join any
-- school as principal. Now school and role come from a matching,
-- unaccepted staff_invitations row; without one the user starts with no
-- school and picks one during onboarding (and waits for approval).
-- ============================================================

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_invite public.staff_invitations%ROWTYPE;
BEGIN
  IF NEW.email IS NOT NULL THEN
    SELECT * INTO v_invite
    FROM public.staff_invitations
    WHERE lower(email) = lower(NEW.email)
      AND accepted_at IS NULL
    ORDER BY created_at DESC
    LIMIT 1;
  END IF;

  IF v_invite.id IS NOT NULL THEN
    -- Invited by a school admin: pre-approved
    INSERT INTO public.profiles (id, school_id, role, membership_status, approved_by, approved_at)
    VALUES (NEW.id, v_invite.school_id, v_invite.role, 'approved', v_invite.invited_by, NOW())
    ON CONFLICT (id) DO NOTHING;

    UPDATE public.staff_invitations
    SET user_id = NEW.id
    WHERE id = v_invite.id;
  ELSE
    INSERT INTO public.profiles (id)
    VALUES (NEW.id)
    ON CONFLICT (id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

-- accepted_at is now set by the app when the invitee creates their
-- password (/set-password), not at user creation.


-- ============================================================
-- 6. LEARNERS — new fields (spec section 5)
-- ============================================================

ALTER TABLE public.learners
  ADD COLUMN IF NOT EXISTS gender        TEXT CHECK (gender IN ('male', 'female', 'other')),
  ADD COLUMN IF NOT EXISTS home_language TEXT,
  ADD COLUMN IF NOT EXISTS parent_name   TEXT,
  ADD COLUMN IF NOT EXISTS parent_email  TEXT;

-- Duplicate-ID checks during CSV import
CREATE INDEX IF NOT EXISTS idx_learners_school_id_number
  ON public.learners (school_id, id_number)
  WHERE id_number IS NOT NULL;


-- ============================================================
-- 7. NOTIFICATIONS — join request type
-- ============================================================

ALTER TYPE public.notification_type ADD VALUE IF NOT EXISTS 'staff_join_request';


-- ============================================================
-- 8. SCHOOL DIRECTORY SEARCH (register / onboarding)
-- schools RLS only lets members read their own school, so the directory
-- goes through this function. It never returns join_code. A school code
-- only matches exactly, so codes cannot be discovered by partial search.
-- ============================================================

CREATE OR REPLACE FUNCTION public.search_schools(q TEXT)
RETURNS TABLE (id UUID, name TEXT, address TEXT, emis_number TEXT)
LANGUAGE SQL SECURITY DEFINER STABLE
SET search_path = public AS $$
  SELECT s.id, s.name, s.address, s.emis_number
  FROM public.schools s
  WHERE length(trim(q)) >= 2
    AND (
         s.name        ILIKE '%' || trim(q) || '%'
      OR s.address     ILIKE '%' || trim(q) || '%'
      OR s.emis_number ILIKE trim(q) || '%'
      OR s.join_code   = upper(trim(q))
    )
  ORDER BY
    (s.join_code = upper(trim(q))) DESC,
    (s.name ILIKE trim(q) || '%') DESC,
    s.name
  LIMIT 10;
$$;

REVOKE ALL ON FUNCTION public.search_schools(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_schools(TEXT) TO authenticated;


-- ============================================================
-- 8b. ACCOUNT LOOKUP FOR STAFF IMPORT (spec 6.2)
-- Which of these emails already have an account? The Auth admin API
-- cannot search by email, so the "Add staff" CSV preview uses this.
-- Server-only: callable by service_role, never by browser clients.
-- ============================================================

-- signed_in = the account has been used at least once. Accounts created by an
-- invite that was never accepted have signed_in = false.
DROP FUNCTION IF EXISTS public.existing_account_emails(TEXT[]);
CREATE FUNCTION public.existing_account_emails(p_emails TEXT[])
RETURNS TABLE (id UUID, email TEXT, signed_in BOOLEAN)
LANGUAGE SQL SECURITY DEFINER STABLE
SET search_path = public, auth AS $$
  SELECT u.id, lower(u.email)::TEXT, (u.last_sign_in_at IS NOT NULL)
  FROM auth.users u
  WHERE lower(u.email) = ANY (SELECT lower(e) FROM unnest(p_emails) e);
$$;

REVOKE ALL ON FUNCTION public.existing_account_emails(TEXT[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.existing_account_emails(TEXT[]) TO service_role;


-- ============================================================
-- 9. CLEANUP — delete rejected accounts 5 days after rejection
-- Runs nightly at 00:00 UTC (02:00 SAST). Deleting the auth user
-- cascades to the profile and notifications.
-- ============================================================

CREATE EXTENSION IF NOT EXISTS pg_cron;

SELECT cron.unschedule('delete-rejected-accounts')
WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'delete-rejected-accounts');

SELECT cron.schedule(
  'delete-rejected-accounts',
  '0 0 * * *',
  $$
    DELETE FROM auth.users
    WHERE id IN (
      SELECT id FROM public.profiles
      WHERE membership_status = 'rejected'
        AND rejected_at < NOW() - INTERVAL '5 days'
    );
  $$
);


-- ============================================================
-- VERIFY (optional — run separately after the migration)
-- ============================================================
-- SELECT membership_status, count(*) FROM public.profiles GROUP BY 1;
-- SELECT * FROM public.search_schools('high');          -- as a logged-in user
-- SELECT jobname, schedule FROM cron.job;
