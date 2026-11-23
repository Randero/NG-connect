# Run guide: what to run, in what order

Everything you need to put the security, correctness and news changes live. Do the steps **in order**.
Allow 30–45 minutes. Nothing here deletes your data; the SQL only adds rules and replaces old ones.

**Your Supabase project:** `parerglgduqtyiopkjlq` (the one the app's code connects to)
**Your GitHub branch:** `security-and-content-fixes` (merge it in Step 8, *after* Steps 1–7)

> Why the order matters: the new website code calls database functions and edge functions that don't
> exist yet. If you merge first, the admin pages will show zeros and admin actions will fail until Steps 3–5 are done.

---

## Step 0 — Before you start

- Open the Supabase dashboard: <https://supabase.com/dashboard> and open the project `parerglgduqtyiopkjlq`.
- If your plan has backups (Dashboard → **Database → Backups**), confirm a recent one exists.
- All "SQL Editor" steps below: left sidebar → **SQL Editor** → **New query** → paste → **Run**.

---

## Step 1 — Preflight check (read-only, changes nothing)

This confirms your live database has the pieces the new SQL builds on. Paste and run:

```sql
select 'function' as kind, f as name,
       exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
               where n.nspname = 'public' and p.proname = f) as present
from unnest(array['is_admin','is_admin_or_manager_or_moderator','is_valid_email']) as f
union all
select 'table', t, to_regclass('public.' || t) is not null
from unnest(array['profiles','user_posts','contact_submissions','campaign_gallery','news']) as t
union all
select 'column', c, exists (select 1 from information_schema.columns
                            where table_schema = 'public' and table_name || '.' || column_name = c)
from unnest(array['profiles.account_status','profiles.role','profiles.email','user_posts.status',
                  'user_posts.earnings','user_posts.post_url','user_posts.social_platform',
                  'contact_submissions.ip_address','contact_submissions.status']) as c
order by 1, 2;
```

**Expected:** 17 rows, and the `present` column is `true` on every row.

- All `true` → go to Step 2.
- `is_admin_or_manager_or_moderator` is `false` → run this once, then re-run the check above:

  ```sql
  create or replace function public.is_admin_or_manager_or_moderator()
  returns boolean language sql stable security definer set search_path to ''
  as $$
    select exists (
      select 1 from public.profiles
      where user_id = auth.uid() and role in ('admin', 'manager', 'moderator')
    );
  $$;
  ```
- Anything else `false` → **stop** and tell me which row; don't continue.

---

## Step 2 — Check who has special access (read-only)

The "anyone can make themselves admin" hole was open until now, so confirm nobody abused it:

```sql
select email, role, account_status, created_at
from public.profiles
where role <> 'user'
order by created_at;
```

Read the list. Every admin, manager and moderator should be someone you know.

If you see someone you don't recognise:
1. Demote them (works from the SQL editor even after Step 3):
   ```sql
   update public.profiles set role = 'user' where email = 'PUT-THEIR-EMAIL-HERE';
   ```
2. Then go to **Authentication → Users**, find them and **Delete user** (or reset their password), since they may already have used admin powers.

---

## Step 3 — Apply the database changes (one paste)

1. Open the file **`supabase/RUN_IN_SQL_EDITOR.sql`** in this project (about 400 lines).
   It is the two migrations back to back:
   - `20261123120000_security_hardening.sql` — stops users choosing their own role, protects reward fields, closes account-probing functions.
   - `20261123130000_correctness_rules.sql` — one post per 24 h, duplicate-link and fake-link checks, suspended accounts, contact-form rate limit, exact dashboard totals.
2. Select all, copy, paste into a **new SQL query**, press **Run**.
3. If Supabase warns that the query "contains destructive operations": that's expected. It re-creates a few policies and triggers (`DROP POLICY IF EXISTS`, then `CREATE`). No table data is dropped. Choose **Run this query**.

**Expected:** `Success. No rows returned.`
It is safe to run twice, so if you're unsure whether it finished, run it again.

---

## Step 4 — Verify the database changes

Run this:

```sql
select 'trigger' as kind, tgname::text as name from pg_trigger
  where not tgisinternal
    and tgname in ('protect_profile_privileged_columns','protect_post_review_columns','rate_limit_contact_before_insert')
union all
select 'function', p.proname::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('is_active_user','staff_dashboard_stats','is_valid_post_url','handle_new_user')
union all
select 'policy', policyname::text from pg_policies
  where schemaname = 'public'
    and policyname in ('Admins can update all profiles','Users can update their own profile',
                       'Users can insert their own profile','Users can insert their own posts',
                       'Anyone can submit contact form')
order by 1, 2;
```

**Expected: exactly 12 rows** (3 triggers, 4 functions, 5 policies). Then run:

```sql
select public.is_valid_post_url('https://evil.example/?facebook.com', 'facebook') as spoofed_link,
       public.is_valid_post_url('https://www.facebook.com/someone/posts/1', 'facebook') as real_link;
```

**Expected:** `spoofed_link = false`, `real_link = true`.

---

## Step 5 — Deploy the 5 admin edge functions

These run on Supabase's servers, so the website merge does not deploy them. Use the command line
(the dashboard editor can't easily handle the shared `_shared` folder).

Open **PowerShell** and run these one at a time:

```powershell
cd "C:\Users\AI Cyber\Desktop\MA\wunti-connect-main\wunti-connect-main"
```

```powershell
npx supabase login
```
(A browser window opens; approve it.)

```powershell
npx supabase link --project-ref parerglgduqtyiopkjlq
```
(If it asks for the database password, use the one you set when creating the project. You can reset it under **Project Settings → Database**.)

Now deploy the five functions, one command each (wait for each to finish):

```powershell
npx supabase functions deploy admin-create-user
```

```powershell
npx supabase functions deploy admin-update-password
```

```powershell
npx supabase functions deploy admin-update-role
```

```powershell
npx supabase functions deploy admin-set-account-status
```

```powershell
npx supabase functions deploy admin-delete-user
```

Each one should end with a "Deployed Function ..." line. If a command complains that Docker isn't running,
run the same command again with `--use-api` on the end (for example `npx supabase functions deploy admin-create-user --use-api`).

**Optional hardening** (limits which websites may call the functions; every call already requires an admin login):

```powershell
npx supabase secrets set ALLOWED_ORIGINS=https://wunti-connect2.vercel.app
```
Separate several sites with commas, and include your real domain. Skip this if you're unsure; a wrong value blocks the admin buttons.

**Verify:** Dashboard → **Edge Functions** → you should see all 5 listed (the 3 old ones show a new "last updated" time).

---

## Step 6 — Supabase Auth settings (dashboard only, I can't do these for you)

Menu names change slightly over time; use search in the dashboard if you can't find one.

1. **Authentication → URL Configuration**
   - *Site URL:* your live site, e.g. `https://wunti-connect2.vercel.app`
   - *Redirect URLs:* add `https://wunti-connect2.vercel.app/auth` and `https://wunti-connect2.vercel.app/**`
   - The password-reset email sends people to `/auth`, and Supabase ignores any address not on this list.
2. **Authentication → Sign In / Providers → Email** (or "Password settings")
   - Minimum password length: **8** (the website now requires 8).
   - **Leaked password protection**: turn on if your plan offers it (it's a paid-plan feature).
   - Email link/OTP expiry: **900 seconds** (15 minutes) or less.

---

## Step 7 — Optional: clear out leftover old-candidate data

The original setup seeded stock photos and a caption naming the previous candidate. If those are in your live gallery,
supporters will still see and share them. **First look** (read-only):

```sql
select id, title, image_url, caption
from public.campaign_gallery
where image_url ilike '%unsplash.com%' or caption ilike '%cambat%' or caption ilike '%vote2024%';
```

If the rows are ones you want gone, delete them:

```sql
delete from public.campaign_gallery
where image_url ilike '%unsplash.com%' or caption ilike '%cambat%' or caption ilike '%vote2024%';
```

Rename the old campaign record (it's only used internally, but it still carries the old name):

```sql
update public.campaigns
set title = 'Dr. Bala Maijama''a Wunti 2027 Campaign',
    description = 'Supporting Dr. Bala Maijama''a Wunti for a better Bauchi'
where title ilike '%cambat%';
```

You can then upload your own images from **Admin → Gallery**.

---

## Step 8 — Merge the website changes

1. Open the pull request page: <https://github.com/Randero/wunti-connect/pull/new/security-and-content-fixes>
2. Click **Create pull request**. Read the changed-files list if you like.
3. **If Vercel is connected,** it builds a *preview* of the branch and posts a link on the PR. **Open the preview first** and click through
   the checklist in Step 9. The new security headers (`vercel.json`) have not been tried on a real deployment; if anything looks broken
   (missing images or fonts), open the browser console (F12) and look for "Content Security Policy" messages, and tell me what it says.
4. When the preview looks right: **Merge pull request**. Vercel/Lovable then deploys `main`.

---

## Step 9 — Smoke-test checklist (use a test account and a test admin)

Tick each one:

- [ ] **Sign up** a new test user → logs in, lands on the supporter dashboard; opening `/admin` sends them away.
- [ ] **Admin login** → lands on `/admin`; the numbers at the top are real (not all 0); the **Users, Posts, Gallery, News, Messages** tabs all open.
- [ ] **Refresh `/admin`** → stays on the admin page (it used to bounce to the home page).
- [ ] **Admin → Users → Add User** (role: moderator) → works. They can log in and land on `/moderator`.
- [ ] **Suspend** the test user → they cannot log in (and see a "suspended" message). **Unsuspend** → they can.
- [ ] **Delete** a throw-away test user → gone from the list and cannot log in.
- [ ] **Supporter posts:** a wrong link (e.g. a Facebook link on Instagram) is rejected; a correct link is accepted; a *second* post straight away shows the 24-hour countdown; the *same link* from another account is refused.
- [ ] **Moderator approves** a post → reward is ₦200 (Facebook), ₦500 (Instagram) or ₦700 (X). Approving the same post from a second tab says "already reviewed".
- [ ] **Forgot password** → email arrives → link opens the **Reset Password** form → new password works.
- [ ] **Contact form** sends; a 6th message within the hour from the same network is refused.
- [ ] **News:** Admin → News → write an article as a *draft* → not on the home page. Publish it → "Latest News" appears with it. Unpublish → it disappears.
- [ ] Browser console (F12) shows no red "Content Security Policy" errors on the home, auth and dashboard pages.

---

## If something goes wrong

- **Website broken after merging:** on the merged PR click **Revert**, which creates a PR that undoes it. The database changes are safe to leave in place.
- **Posting is blocked unexpectedly** and you need an emergency switch for the post rules:
  ```sql
  alter table public.user_posts disable trigger protect_post_review_columns;
  ```
  Turn it back on with `... enable trigger ...` afterwards. (This also turns off the protection that stops supporters approving their own posts, so only use it briefly.)
- **Contact form blocked** (e.g. a shared office network hits the 5-per-hour limit):
  ```sql
  alter table public.contact_submissions disable trigger rate_limit_contact_before_insert;
  ```
- **Never** re-create the old `handle_new_user` function: it trusted the signup form and made anyone admin.
- **You need a new admin** (the SQL editor is allowed to do this; the website can't):
  ```sql
  update public.profiles set role = 'admin' where email = 'their-email@example.com';
  ```

## What is not covered

- The tables `user_analytics` and `user_levels` have policies that aren't stored in this repository, so I couldn't review them.
  Running `npx supabase db pull` (after Step 5's `link`) would let me.
- The migration history in `supabase/migrations/` can't be replayed from scratch on a brand-new project
  (an early migration creates `profiles` twice and some tables are missing from it). It doesn't affect your live database.
