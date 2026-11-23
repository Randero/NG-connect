-- ==============================================================================================
-- RUN THIS ONCE in the Supabase SQL editor (Dashboard -> SQL Editor -> New query -> paste -> Run).
-- It is the two migrations below, back to back, exactly as stored in supabase/migrations/.
-- Safe to run more than once. Follow RUN_GUIDE.md first (do Step 1 and Step 2 before this).
-- ==============================================================================================

-- ################ PART 1 of 2: 20261123120000_security_hardening.sql ################

-- Security hardening
--
-- Fixes found in the November 2026 code review:
--   1. Anyone could become admin: handle_new_user() copied `role` from signup metadata (which the
--      user controls) and the "update own profile" policy had no column restriction.
--   2. Users could insert their own posts as already-approved with arbitrary earnings.
--   3. Anonymous callers could use request_password_reset() to test which emails have accounts.
--
-- Safe to re-run: every statement is idempotent.
--
-- Bootstrapping an admin after this migration: run the UPDATE in the Supabase SQL editor, e.g.
--   UPDATE public.profiles SET role = 'admin' WHERE email = 'someone@example.com';
-- The SQL editor and the service role have no auth.uid(), which the guard triggers below allow.

-- ---------------------------------------------------------------------------------------------
-- 1. New accounts are always plain users. Roles are only granted by admins / the edge functions.
-- ---------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email, phone_number, role)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.email,
    NEW.raw_user_meta_data->>'phone_number',
    'user'
  );
  RETURN NEW;
END;
$function$;

-- ---------------------------------------------------------------------------------------------
-- 2. Profiles: only admins may change role, account status, email or ownership.
--    auth.uid() is NULL for the service role and the SQL editor, so trusted back-end code
--    (the admin edge functions) is not affected.
-- ---------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.account_status IS DISTINCT FROM OLD.account_status
     OR NEW.email IS DISTINCT FROM OLD.email
     OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Only administrators can change a profile''s role, account status or email'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS protect_profile_privileged_columns ON public.profiles;
CREATE TRIGGER protect_profile_privileged_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged_columns();

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- The admin dashboard edits profiles directly, so admins need an explicit policy.
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
CREATE POLICY "Admins can update all profiles"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- A user may only (re)create their own profile as an ordinary, active user. Without this, a user
-- whose profile row had been deleted could insert a new one with role = 'admin'.
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND role = 'user'
    AND COALESCE(account_status, 'active') = 'active'
  );

-- ---------------------------------------------------------------------------------------------
-- 3. Posts: supporters can only submit pending posts with no earnings; only staff can review.
-- ---------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_post_review_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL OR public.is_admin_or_manager_or_moderator() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending';
    NEW.earnings := 0;
    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.earnings IS DISTINCT FROM OLD.earnings
     OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Only staff can review posts or change earnings'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS protect_post_review_columns ON public.user_posts;
CREATE TRIGGER protect_post_review_columns
  BEFORE INSERT OR UPDATE ON public.user_posts
  FOR EACH ROW EXECUTE FUNCTION public.protect_post_review_columns();

DROP POLICY IF EXISTS "Users can insert their own posts" ON public.user_posts;
CREATE POLICY "Users can insert their own posts"
  ON public.user_posts FOR INSERT
  TO authenticated
  WITH CHECK (
    auth.uid() = user_id
    AND status = 'pending'
    AND COALESCE(earnings, 0) = 0
  );

-- ---------------------------------------------------------------------------------------------
-- 4. Contact form: visitors cannot pre-set a status.
-- ---------------------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Anyone can submit contact form" ON public.contact_submissions;
CREATE POLICY "Anyone can submit contact form"
  ON public.contact_submissions FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    public.is_valid_email(email)
    AND COALESCE(status, 'pending') = 'pending'
  );

-- ---------------------------------------------------------------------------------------------
-- 5. Remove RPCs that let anonymous callers probe for accounts. The app does not call them.
-- ---------------------------------------------------------------------------------------------
DO $$
BEGIN
  REVOKE ALL ON FUNCTION public.request_password_reset(text) FROM PUBLIC, anon, authenticated;
EXCEPTION WHEN undefined_function THEN
  NULL;
END
$$;

DO $$
BEGIN
  REVOKE ALL ON FUNCTION public.create_admin_user(text, text, text) FROM PUBLIC, anon, authenticated;
EXCEPTION WHEN undefined_function THEN
  NULL;
END
$$;


-- ################ PART 2 of 2: 20261123130000_correctness_rules.sql ################

-- Correctness rules enforced in the database (so they hold even if the client is bypassed).
--
--   1. One post per 24 hours per supporter (the site advertises this but nothing enforced it).
--   2. The same post link cannot be submitted twice.
--   3. Post links must really belong to the chosen platform (the old check matched
--      "facebook.com" anywhere in the URL, e.g. https://evil.example/?facebook.com).
--   4. Suspended / deactivated accounts cannot submit posts.
--   5. Contact form: at most 5 messages per hour per network address.
--   6. staff_dashboard_stats(): exact totals for the admin/moderator dashboards. Dashboard lists
--      used to be capped silently at 1,000 rows by PostgREST, which made the totals wrong.
--
-- Idempotent; safe to re-run. Apply after 20261123120000_security_hardening.sql.

-- ---------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT COALESCE(
    (SELECT account_status = 'active' FROM public.profiles WHERE user_id = auth.uid()),
    FALSE
  );
$function$;

-- Same signature as before. Compares the real host of the link, not the whole string.
CREATE OR REPLACE FUNCTION public.is_valid_post_url(url text, platform text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $function$
DECLARE
  host text;
BEGIN
  IF url IS NULL OR length(url) > 2048 OR url !~* '^https?://[^\s/$.?#][^\s]*$' THEN
    RETURN FALSE;
  END IF;

  -- host part, ignoring any user-info ("https://facebook.com@evil.example/") and port
  host := lower(substring(url from '^[hH][tT][tT][pP][sS]?://(?:[^@/?#]*@)?([^/?#:]+)'));
  IF host IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN CASE platform
    WHEN 'facebook'  THEN host ~ '(^|\.)(facebook\.com|fb\.com|fb\.watch)$'
    WHEN 'instagram' THEN host ~ '(^|\.)(instagram\.com|instagr\.am)$'
    WHEN 'twitter'   THEN host ~ '(^|\.)(x\.com|twitter\.com|t\.co)$'
    ELSE FALSE
  END;
END;
$function$;

-- Lookup indexes for the checks below.
CREATE INDEX IF NOT EXISTS idx_user_posts_user_created
  ON public.user_posts (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_user_posts_normalized_url
  ON public.user_posts ((lower(regexp_replace(split_part(post_url, '#', 1), '/+$', ''))));

CREATE INDEX IF NOT EXISTS idx_contact_submissions_ip_created
  ON public.contact_submissions (ip_address, created_at);

-- ---------------------------------------------------------------------------------------------
-- Posts: replaces the function from the security migration, keeping its review-column guard and
-- adding the submission rules for supporters. Staff and the service role are exempt.
-- ---------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_post_review_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  normalized_url text;
BEGIN
  IF auth.uid() IS NULL OR public.is_admin_or_manager_or_moderator() THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.status := 'pending';
    NEW.earnings := 0;

    IF NOT public.is_active_user() THEN
      RAISE EXCEPTION 'Your account is not active, so you cannot submit posts'
        USING ERRCODE = '42501';
    END IF;

    IF NOT public.is_valid_post_url(NEW.post_url, NEW.social_platform) THEN
      RAISE EXCEPTION 'That link is not a valid % post link', NEW.social_platform
        USING ERRCODE = '23514';
    END IF;

    -- Serialise concurrent submissions by the same user so two tabs cannot both pass the check.
    PERFORM pg_advisory_xact_lock(hashtext(NEW.user_id::text));

    IF EXISTS (
      SELECT 1 FROM public.user_posts p
      WHERE p.user_id = NEW.user_id
        AND p.status IN ('pending', 'approved')
        AND p.created_at > now() - interval '24 hours'
    ) THEN
      RAISE EXCEPTION 'You can only submit one post every 24 hours'
        USING ERRCODE = 'P0001';
    END IF;

    normalized_url := lower(regexp_replace(split_part(NEW.post_url, '#', 1), '/+$', ''));
    IF EXISTS (
      SELECT 1 FROM public.user_posts p
      WHERE lower(regexp_replace(split_part(p.post_url, '#', 1), '/+$', '')) = normalized_url
    ) THEN
      RAISE EXCEPTION 'This post link has already been submitted'
        USING ERRCODE = '23505';
    END IF;

    RETURN NEW;
  END IF;

  IF NEW.status IS DISTINCT FROM OLD.status
     OR NEW.earnings IS DISTINCT FROM OLD.earnings
     OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
    RAISE EXCEPTION 'Only staff can review posts or change earnings'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

-- ---------------------------------------------------------------------------------------------
-- Contact form rate limit (PostgREST exposes the caller's address in the request headers).
-- ---------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rate_limit_contact_submission()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  client_ip inet;
  recent integer;
BEGIN
  BEGIN
    client_ip := NULLIF(
      trim(split_part(COALESCE(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''), ',', 1)),
      ''
    )::inet;
  EXCEPTION WHEN others THEN
    client_ip := NULL;
  END;

  IF client_ip IS NOT NULL THEN
    SELECT count(*) INTO recent
    FROM public.contact_submissions
    WHERE ip_address = client_ip
      AND created_at > now() - interval '1 hour';

    IF recent >= 5 THEN
      RAISE EXCEPTION 'Too many messages from your network. Please wait before trying again.'
        USING ERRCODE = 'P0001';
    END IF;

    NEW.ip_address := client_ip;
  END IF;

  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS rate_limit_contact_before_insert ON public.contact_submissions;
CREATE TRIGGER rate_limit_contact_before_insert
  BEFORE INSERT ON public.contact_submissions
  FOR EACH ROW EXECUTE FUNCTION public.rate_limit_contact_submission();

-- ---------------------------------------------------------------------------------------------
-- Exact dashboard totals for staff.
-- ---------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.staff_dashboard_stats()
RETURNS json
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NOT public.is_admin_or_manager_or_moderator() THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  RETURN json_build_object(
    'total_users',      (SELECT count(*) FROM public.profiles),
    'new_users_week',   (SELECT count(*) FROM public.profiles WHERE created_at > now() - interval '7 days'),
    'total_posts',      (SELECT count(*) FROM public.user_posts),
    'pending_posts',    (SELECT count(*) FROM public.user_posts WHERE status = 'pending'),
    'approved_posts',   (SELECT count(*) FROM public.user_posts WHERE status = 'approved'),
    'rejected_posts',   (SELECT count(*) FROM public.user_posts WHERE status = 'rejected'),
    'total_earnings',   COALESCE((SELECT sum(earnings) FROM public.user_posts WHERE status = 'approved'), 0),
    'total_messages',   (SELECT count(*) FROM public.contact_submissions),
    'pending_messages', (SELECT count(*) FROM public.contact_submissions WHERE COALESCE(status, 'pending') = 'pending'),
    'total_images',     (SELECT count(*) FROM public.campaign_gallery),
    'active_images',    (SELECT count(*) FROM public.campaign_gallery WHERE is_active)
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.staff_dashboard_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_dashboard_stats() TO authenticated;
