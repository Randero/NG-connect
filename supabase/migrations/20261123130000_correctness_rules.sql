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
