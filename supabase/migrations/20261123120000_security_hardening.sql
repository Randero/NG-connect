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
