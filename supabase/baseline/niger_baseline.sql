-- =====================================================================================
-- Niger SDP campaign: COMPLETE database setup for a brand-new, empty Supabase project.
--
-- Paste this whole file into  Supabase Dashboard > SQL Editor > New query  and press Run.
-- It is safe to run again (idempotent). It already includes everything from the older
-- migrations plus the security and correctness rules, and the new reward-availability switch.
--
-- DO NOT run the old files in supabase/migrations on the new project: they were written for the
-- first (Bauchi) project and cannot be replayed on an empty database.
-- =====================================================================================

-- ---------------------------------------------------------------------------------------------
-- 1. Tables
-- ---------------------------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id        uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name      text,
  email          text,
  phone_number   text,
  role           text DEFAULT 'user',
  account_status text DEFAULT 'active',
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT profiles_role_check CHECK (role IN ('user', 'moderator', 'manager', 'admin')),
  CONSTRAINT profiles_account_status_check CHECK (account_status IN ('active', 'suspended', 'deactivated', 'pending'))
);
CREATE INDEX IF NOT EXISTS idx_profiles_account_status ON public.profiles (account_status);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles (role);
CREATE INDEX IF NOT EXISTS idx_profiles_email ON public.profiles (email);

CREATE TABLE IF NOT EXISTS public.campaigns (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text NOT NULL,
  description text,
  is_active   boolean DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.campaign_gallery (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES public.campaigns(id) ON DELETE CASCADE,
  image_url   text NOT NULL,
  title       text,
  description text,
  caption     text,
  is_active   boolean DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT gallery_title_length_check CHECK (title IS NULL OR char_length(title) BETWEEN 3 AND 150),
  CONSTRAINT gallery_caption_length_check CHECK (caption IS NULL OR char_length(caption) BETWEEN 10 AND 500)
);

CREATE TABLE IF NOT EXISTS public.news (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title        text NOT NULL,
  content      text NOT NULL,
  excerpt      text,
  image_url    text,
  author_id    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  is_published boolean DEFAULT false,
  published_at timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT news_title_length_check CHECK (char_length(title) BETWEEN 5 AND 200),
  CONSTRAINT news_content_length_check CHECK (char_length(content) BETWEEN 50 AND 50000)
);

CREATE TABLE IF NOT EXISTS public.contact_submissions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name       text NOT NULL,
  email      text NOT NULL,
  phone      text,
  message    text NOT NULL,
  status     text DEFAULT 'pending',
  ip_address inet,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT contact_name_length_check CHECK (char_length(name) BETWEEN 2 AND 100),
  CONSTRAINT contact_message_length_check CHECK (char_length(message) BETWEEN 10 AND 2000),
  CONSTRAINT contact_phone_format_check CHECK (phone IS NULL OR phone ~ '^[\+]?[0-9\-\(\)\s]{7,20}$')
);
CREATE INDEX IF NOT EXISTS idx_contact_submissions_status ON public.contact_submissions (status);
CREATE INDEX IF NOT EXISTS idx_contact_submissions_ip_created ON public.contact_submissions (ip_address, created_at);

-- Kept for compatibility with the generated types; the live rate limit uses contact_submissions.
CREATE TABLE IF NOT EXISTS public.rate_limit_contact (
  ip_address        inet PRIMARY KEY,
  submission_count  integer DEFAULT 1,
  last_submission   timestamptz DEFAULT now(),
  reset_time        timestamptz DEFAULT (now() + interval '1 hour')
);

CREATE TABLE IF NOT EXISTS public.user_posts (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  social_platform text NOT NULL,
  post_url        text NOT NULL,
  status          text NOT NULL DEFAULT 'pending',
  earnings        numeric DEFAULT 0,
  reward_type     text NOT NULL DEFAULT 'airtime',
  selected_images text[] NOT NULL DEFAULT '{}',
  last_post_date  timestamptz DEFAULT now(),
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_posts_platform_check CHECK (social_platform IN ('facebook', 'instagram', 'twitter')),
  CONSTRAINT user_posts_status_check CHECK (status IN ('pending', 'approved', 'rejected')),
  CONSTRAINT user_posts_reward_type_check CHECK (reward_type IN ('airtime', 'data'))
);
CREATE INDEX IF NOT EXISTS idx_user_posts_user_created ON public.user_posts (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_user_posts_status ON public.user_posts (status);
CREATE INDEX IF NOT EXISTS idx_user_posts_normalized_url
  ON public.user_posts ((lower(regexp_replace(split_part(post_url, '#', 1), '/+$', ''))));

CREATE TABLE IF NOT EXISTS public.user_analytics (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id                  uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  total_posts              integer NOT NULL DEFAULT 0,
  total_earnings           numeric NOT NULL DEFAULT 0,
  posts_today              integer NOT NULL DEFAULT 0,
  posts_this_week          integer NOT NULL DEFAULT 0,
  posts_this_month         integer NOT NULL DEFAULT 0,
  earnings_today           numeric NOT NULL DEFAULT 0,
  earnings_this_week       numeric NOT NULL DEFAULT 0,
  earnings_this_month      numeric NOT NULL DEFAULT 0,
  last_post_time           timestamptz,
  next_eligible_post_time  timestamptz,
  total_visits             integer DEFAULT 0,
  last_visit_at            timestamptz,
  created_at               timestamptz NOT NULL DEFAULT now(),
  updated_at               timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_user_analytics_last_visit ON public.user_analytics (last_visit_at);

CREATE TABLE IF NOT EXISTS public.user_levels (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id              uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  current_level        integer NOT NULL DEFAULT 1,
  experience_points    integer NOT NULL DEFAULT 0,
  next_level_threshold integer NOT NULL DEFAULT 100,
  total_posts          integer NOT NULL DEFAULT 0,
  total_earnings       numeric NOT NULL DEFAULT 0,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

-- NEW: admin switch for each reward platform (Facebook / Instagram / X).
CREATE TABLE IF NOT EXISTS public.platform_settings (
  platform   text PRIMARY KEY,
  enabled    boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid,
  CONSTRAINT platform_settings_platform_check CHECK (platform IN ('facebook', 'instagram', 'twitter'))
);
INSERT INTO public.platform_settings (platform, enabled) VALUES
  ('facebook', true), ('instagram', true), ('twitter', true)
ON CONFLICT (platform) DO NOTHING;

-- ---------------------------------------------------------------------------------------------
-- 2. Helper functions
-- ---------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_current_user_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT role FROM public.profiles WHERE user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND role = 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_creating_user_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND role = 'admin');
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_manager()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND role IN ('admin', 'manager'));
$$;

CREATE OR REPLACE FUNCTION public.is_admin_or_manager_or_moderator()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = auth.uid() AND role IN ('admin', 'manager', 'moderator'));
$$;

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT COALESCE((SELECT account_status = 'active' FROM public.profiles WHERE user_id = auth.uid()), FALSE);
$$;

CREATE OR REPLACE FUNCTION public.is_valid_email(email text)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
BEGIN
  RETURN email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$';
END;
$$;

CREATE OR REPLACE FUNCTION public.sanitize_html(input_text text)
RETURNS text LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
BEGIN
  RETURN regexp_replace(
    regexp_replace(
      regexp_replace(input_text, '<script[^>]*>.*?</script>', '', 'gi'),
      '<[^>]*(javascript|onclick|onload|onerror)[^>]*>', '', 'gi'
    ),
    '(<|>|&lt;|&gt;)', '', 'g'
  );
END;
$$;

-- Compares the real host of the link, not the whole string.
CREATE OR REPLACE FUNCTION public.is_valid_post_url(url text, platform text)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE
  host text;
BEGIN
  IF url IS NULL OR length(url) > 2048 OR url !~* '^https?://[^\s/$.?#][^\s]*$' THEN
    RETURN FALSE;
  END IF;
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
$$;

CREATE OR REPLACE FUNCTION public.can_user_post(user_id uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  last_post_time timestamptz;
BEGIN
  SELECT MAX(created_at) INTO last_post_time FROM public.user_posts WHERE user_posts.user_id = $1;
  RETURN last_post_time IS NULL OR last_post_time < (now() - interval '24 hours');
END;
$$;

CREATE OR REPLACE FUNCTION public.calculate_user_level(user_id uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  total_exp integer;
  level_num integer := 1;
BEGIN
  SELECT COALESCE(
    (SELECT COUNT(*) * 10 FROM public.user_posts WHERE user_posts.user_id = $1 AND status = 'approved') +
    (SELECT COALESCE(SUM(earnings), 0) FROM public.user_posts WHERE user_posts.user_id = $1 AND status = 'approved')::integer,
    0
  ) INTO total_exp;
  WHILE total_exp >= (level_num * 100 + (level_num - 1) * level_num * 50) AND level_num < 10 LOOP
    level_num := level_num + 1;
  END LOOP;
  RETURN level_num;
END;
$$;

CREATE OR REPLACE FUNCTION public.check_contact_rate_limit(client_ip inet)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  current_count integer;
  last_reset timestamptz;
BEGIN
  SELECT submission_count, reset_time INTO current_count, last_reset
  FROM public.rate_limit_contact WHERE ip_address = client_ip;
  IF current_count IS NULL THEN
    INSERT INTO public.rate_limit_contact (ip_address, submission_count, last_submission, reset_time)
    VALUES (client_ip, 1, now(), now() + interval '1 hour');
    RETURN TRUE;
  END IF;
  IF now() > last_reset THEN
    UPDATE public.rate_limit_contact
    SET submission_count = 1, last_submission = now(), reset_time = now() + interval '1 hour'
    WHERE ip_address = client_ip;
    RETURN TRUE;
  END IF;
  IF current_count < 5 THEN
    UPDATE public.rate_limit_contact
    SET submission_count = submission_count + 1, last_submission = now()
    WHERE ip_address = client_ip;
    RETURN TRUE;
  END IF;
  RETURN FALSE;
END;
$$;
REVOKE ALL ON FUNCTION public.check_contact_rate_limit(inet) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 3. Triggers on auth.users (sign-up): profile + starting stats. Roles never come from the
--    sign-up form: every new account is a plain 'user'.
-- ---------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.profiles (user_id, full_name, email, phone_number, role)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    NEW.email,
    NEW.raw_user_meta_data->>'phone_number',
    'user'
  )
  ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.initialize_user_data()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  INSERT INTO public.user_levels (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  INSERT INTO public.user_analytics (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

DROP TRIGGER IF EXISTS on_auth_user_created_init_data ON auth.users;
CREATE TRIGGER on_auth_user_created_init_data
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.initialize_user_data();

-- ---------------------------------------------------------------------------------------------
-- 4. Guard triggers
-- ---------------------------------------------------------------------------------------------
-- 4a. Profiles: only admins may change role, account status, email or ownership.
--     auth.uid() is NULL for the service role and the SQL editor, so trusted back-end code
--     (the admin edge functions) is not affected.
CREATE OR REPLACE FUNCTION public.protect_profile_privileged_columns()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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
$$;

DROP TRIGGER IF EXISTS protect_profile_privileged_columns ON public.profiles;
CREATE TRIGGER protect_profile_privileged_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privileged_columns();

-- 4b. Posts: supporters can only submit pending posts with no earnings, on a platform that is
--     switched on, one per 24 hours, with a unique link that belongs to the platform. Only staff
--     can review posts or change earnings. Staff and the service role are exempt from the
--     submission rules.
CREATE OR REPLACE FUNCTION public.protect_post_review_columns()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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

    IF NOT COALESCE(
         (SELECT enabled FROM public.platform_settings WHERE platform = NEW.social_platform), TRUE) THEN
      RAISE EXCEPTION 'Rewards for % are not available right now', NEW.social_platform
        USING ERRCODE = 'P0001';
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
$$;

DROP TRIGGER IF EXISTS protect_post_review_columns ON public.user_posts;
CREATE TRIGGER protect_post_review_columns
  BEFORE INSERT OR UPDATE ON public.user_posts
  FOR EACH ROW EXECUTE FUNCTION public.protect_post_review_columns();

-- 4c. Contact form: clean the text and allow at most 5 messages per hour per network address.
CREATE OR REPLACE FUNCTION public.sanitize_contact_submission()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.name = public.sanitize_html(NEW.name);
  NEW.message = public.sanitize_html(NEW.message);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS sanitize_contact_before_insert ON public.contact_submissions;
CREATE TRIGGER sanitize_contact_before_insert
  BEFORE INSERT ON public.contact_submissions
  FOR EACH ROW EXECUTE FUNCTION public.sanitize_contact_submission();

CREATE OR REPLACE FUNCTION public.rate_limit_contact_submission()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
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
    WHERE ip_address = client_ip AND created_at > now() - interval '1 hour';
    IF recent >= 5 THEN
      RAISE EXCEPTION 'Too many messages from your network. Please wait before trying again.'
        USING ERRCODE = 'P0001';
    END IF;
    NEW.ip_address := client_ip;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS rate_limit_contact_before_insert ON public.contact_submissions;
CREATE TRIGGER rate_limit_contact_before_insert
  BEFORE INSERT ON public.contact_submissions
  FOR EACH ROW EXECUTE FUNCTION public.rate_limit_contact_submission();

-- 4d. Keep updated_at fresh.
DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_campaigns_updated_at ON public.campaigns;
CREATE TRIGGER update_campaigns_updated_at BEFORE UPDATE ON public.campaigns
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_campaign_gallery_updated_at ON public.campaign_gallery;
CREATE TRIGGER update_campaign_gallery_updated_at BEFORE UPDATE ON public.campaign_gallery
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_news_updated_at ON public.news;
CREATE TRIGGER update_news_updated_at BEFORE UPDATE ON public.news
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_user_posts_updated_at ON public.user_posts;
CREATE TRIGGER update_user_posts_updated_at BEFORE UPDATE ON public.user_posts
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_user_analytics_updated_at ON public.user_analytics;
CREATE TRIGGER update_user_analytics_updated_at BEFORE UPDATE ON public.user_analytics
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_user_levels_updated_at ON public.user_levels;
CREATE TRIGGER update_user_levels_updated_at BEFORE UPDATE ON public.user_levels
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_platform_settings_updated_at ON public.platform_settings;
CREATE TRIGGER update_platform_settings_updated_at BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------------------------------------------------------------------------------------------
-- 5. Exact dashboard totals for staff.
-- ---------------------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.staff_dashboard_stats()
RETURNS json LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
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
$$;
REVOKE ALL ON FUNCTION public.staff_dashboard_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.staff_dashboard_stats() TO authenticated;

-- ---------------------------------------------------------------------------------------------
-- 6. Row Level Security
-- ---------------------------------------------------------------------------------------------
ALTER TABLE public.profiles            ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaigns           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_gallery    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.news                ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rate_limit_contact  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_posts          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_analytics      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_levels         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings   ENABLE ROW LEVEL SECURITY;

-- profiles
DROP POLICY IF EXISTS "Users can read own profile or staff can read all" ON public.profiles;
CREATE POLICY "Users can read own profile or staff can read all"
  ON public.profiles FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_admin_or_manager_or_moderator());

DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;
CREATE POLICY "Users can update their own profile"
  ON public.profiles FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
CREATE POLICY "Admins can update all profiles"
  ON public.profiles FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
  ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND role = 'user' AND COALESCE(account_status, 'active') = 'active');

-- campaigns
DROP POLICY IF EXISTS "Anyone can view active campaigns" ON public.campaigns;
CREATE POLICY "Anyone can view active campaigns"
  ON public.campaigns FOR SELECT TO anon, authenticated USING (is_active = true);
DROP POLICY IF EXISTS "Admins can manage campaigns" ON public.campaigns;
CREATE POLICY "Admins can manage campaigns"
  ON public.campaigns FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- campaign_gallery
DROP POLICY IF EXISTS "Anyone can view active gallery images" ON public.campaign_gallery;
CREATE POLICY "Anyone can view active gallery images"
  ON public.campaign_gallery FOR SELECT TO anon, authenticated USING (is_active = true);
DROP POLICY IF EXISTS "Admins can manage gallery" ON public.campaign_gallery;
CREATE POLICY "Admins can manage gallery"
  ON public.campaign_gallery FOR ALL TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- news
DROP POLICY IF EXISTS "Anyone can view published news" ON public.news;
CREATE POLICY "Anyone can view published news"
  ON public.news FOR SELECT TO anon, authenticated USING (is_published = true);
DROP POLICY IF EXISTS "Admins can manage news" ON public.news;
CREATE POLICY "Admins can manage news"
  ON public.news FOR ALL TO authenticated
  USING (public.is_admin_or_manager()) WITH CHECK (public.is_admin_or_manager());

-- contact_submissions
DROP POLICY IF EXISTS "Anyone can submit contact form" ON public.contact_submissions;
CREATE POLICY "Anyone can submit contact form"
  ON public.contact_submissions FOR INSERT TO anon, authenticated
  WITH CHECK (public.is_valid_email(email) AND COALESCE(status, 'pending') = 'pending');
DROP POLICY IF EXISTS "Admins can view contact submissions" ON public.contact_submissions;
CREATE POLICY "Admins can view contact submissions"
  ON public.contact_submissions FOR SELECT TO authenticated
  USING (public.is_admin_or_manager());
DROP POLICY IF EXISTS "Admins can update contact submissions" ON public.contact_submissions;
CREATE POLICY "Admins can update contact submissions"
  ON public.contact_submissions FOR UPDATE TO authenticated
  USING (public.is_admin_or_manager()) WITH CHECK (public.is_admin_or_manager());
DROP POLICY IF EXISTS "Admins can delete contact submissions" ON public.contact_submissions;
CREATE POLICY "Admins can delete contact submissions"
  ON public.contact_submissions FOR DELETE TO authenticated
  USING (public.is_admin_or_manager());

-- user_posts
DROP POLICY IF EXISTS "Users can view their own posts" ON public.user_posts;
CREATE POLICY "Users can view their own posts"
  ON public.user_posts FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "Users can insert their own posts" ON public.user_posts;
CREATE POLICY "Users can insert their own posts"
  ON public.user_posts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'pending' AND COALESCE(earnings, 0) = 0);
DROP POLICY IF EXISTS "Staff can manage all posts" ON public.user_posts;
CREATE POLICY "Staff can manage all posts"
  ON public.user_posts FOR ALL TO authenticated
  USING (public.is_admin_or_manager_or_moderator())
  WITH CHECK (public.is_admin_or_manager_or_moderator());

-- user_analytics / user_levels
DROP POLICY IF EXISTS "Users can view their own analytics" ON public.user_analytics;
CREATE POLICY "Users can view their own analytics"
  ON public.user_analytics FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "System can insert user analytics" ON public.user_analytics;
CREATE POLICY "System can insert user analytics"
  ON public.user_analytics FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Staff can manage all analytics" ON public.user_analytics;
CREATE POLICY "Staff can manage all analytics"
  ON public.user_analytics FOR ALL TO authenticated
  USING (public.is_admin_or_manager_or_moderator())
  WITH CHECK (public.is_admin_or_manager_or_moderator());

DROP POLICY IF EXISTS "Users can view their own levels" ON public.user_levels;
CREATE POLICY "Users can view their own levels"
  ON public.user_levels FOR SELECT TO authenticated USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "System can insert user levels" ON public.user_levels;
CREATE POLICY "System can insert user levels"
  ON public.user_levels FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
DROP POLICY IF EXISTS "Staff can manage all levels" ON public.user_levels;
CREATE POLICY "Staff can manage all levels"
  ON public.user_levels FOR ALL TO authenticated
  USING (public.is_admin_or_manager_or_moderator())
  WITH CHECK (public.is_admin_or_manager_or_moderator());

-- platform_settings: everyone can read (the public page needs it); only admins and managers change it.
DROP POLICY IF EXISTS "Anyone can read platform settings" ON public.platform_settings;
CREATE POLICY "Anyone can read platform settings"
  ON public.platform_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "Admins can manage platform settings" ON public.platform_settings;
CREATE POLICY "Admins can manage platform settings"
  ON public.platform_settings FOR ALL TO authenticated
  USING (public.is_admin_or_manager()) WITH CHECK (public.is_admin_or_manager());

-- rate_limit_contact: no policies on purpose (only the SECURITY DEFINER functions touch it).

-- ---------------------------------------------------------------------------------------------
-- 7. Storage bucket for gallery and news images (public read, admin write)
-- ---------------------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public)
VALUES ('gallery-images', 'gallery-images', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Gallery images are publicly accessible" ON storage.objects;
CREATE POLICY "Gallery images are publicly accessible"
  ON storage.objects FOR SELECT USING (bucket_id = 'gallery-images');
DROP POLICY IF EXISTS "Admins can upload gallery images" ON storage.objects;
CREATE POLICY "Admins can upload gallery images"
  ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'gallery-images' AND public.is_admin());
DROP POLICY IF EXISTS "Admins can update gallery images" ON storage.objects;
CREATE POLICY "Admins can update gallery images"
  ON storage.objects FOR UPDATE USING (bucket_id = 'gallery-images' AND public.is_admin());
DROP POLICY IF EXISTS "Admins can delete gallery images" ON storage.objects;
CREATE POLICY "Admins can delete gallery images"
  ON storage.objects FOR DELETE USING (bucket_id = 'gallery-images' AND public.is_admin());

-- ---------------------------------------------------------------------------------------------
-- 8. Starting data: one active campaign (the admin gallery upload attaches images to it)
-- ---------------------------------------------------------------------------------------------
INSERT INTO public.campaigns (title, description, is_active)
SELECT 'Ndarani Connect: Niger State 2027',
       'SDP campaign for Mohammed Ndarani Mohammed, SAN, candidate for Governor of Niger State.',
       true
WHERE NOT EXISTS (SELECT 1 FROM public.campaigns);

-- ---------------------------------------------------------------------------------------------
-- 9. After you sign up on the site, make yourself the first admin by running (with YOUR email):
--      update public.profiles set role = 'admin' where email = 'you@example.com';
-- ---------------------------------------------------------------------------------------------
