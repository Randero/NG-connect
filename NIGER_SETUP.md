# Niger campaign: backend setup (Supabase + Vercel)

This site has its OWN Supabase project. Never use the Bauchi project's keys, and ignore
`RUN_GUIDE.md` and `supabase/RUN_IN_SQL_EDITOR.sql` (they belong to Bauchi).

## 1. Create the Supabase project
1. Go to supabase.com, sign in, **New project**. Name it e.g. `niger-sdp-campaign`, choose a region close to Nigeria
   (for example Europe/Frankfurt or London), and save the database password somewhere safe (you will not need it again here).
2. When it is ready, open **Project Settings > API** and copy two values:
   - **Project URL** (looks like `https://abcdxyz.supabase.co`)
   - **anon public** key (the long key marked "anon" / "public")
   Never share or use the `service_role` key anywhere in this site.

## 2. Create all tables and rules (one paste)
1. **SQL Editor > New query**.
2. Paste the entire file `supabase/baseline/niger_baseline.sql` and press **Run**.
   It is safe to run twice. You should see "Success".

## 3. Connect the website (Vercel)
1. Vercel > your project > **Settings > Environment Variables**. Add (for Production, Preview and Development):
   - `VITE_SUPABASE_URL` = the Project URL
   - `VITE_SUPABASE_PUBLISHABLE_KEY` = the anon public key
2. **Deployments > Redeploy** the latest deployment (variables only apply to new builds).

## 4. Sign-in settings (Supabase > Authentication)
- **URL Configuration**: Site URL = your Vercel address (e.g. `https://ng-connect.vercel.app`);
  add the same address (with `/**`) under Redirect URLs. Password reset emails use this.
- **Providers > Email**: for a demo you may turn **Confirm email** off so new users can sign in immediately.
  Turn it on again for real use.

## 5. Make yourself the first admin
1. Open the website and **sign up** with your email.
2. Supabase **SQL Editor**, run (use your own email):
   ```sql
   update public.profiles set role = 'admin' where email = 'you@example.com';
   ```
3. Sign in again: you will land on `/admin`.

## 6. Admin functions (create/suspend/delete users, change roles and passwords)
These five functions need the Supabase CLI once, from a computer:
```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase functions deploy admin-create-user admin-delete-user admin-set-account-status admin-update-password admin-update-role
npx supabase secrets set ALLOWED_ORIGINS=https://YOUR-VERCEL-ADDRESS
```
`YOUR_PROJECT_REF` is the part before `.supabase.co` in the Project URL. Until this step is done, the
**Add user / Suspend / Change role / Delete** buttons will show errors; everything else works.

## 7. Reward availability switch
Admin dashboard > **Rewards** tab: switch Facebook, Instagram or X on or off.
A switched-off platform still shows on the public page but is greyed out, says "Currently not available",
and cannot be selected. The database also refuses posts for it.

Current rewards (airtime ₦ / data MB): Facebook 500, Instagram 700, X 1000.
To change amounts, edit `src/lib/rewards.ts`.

## Quick test checklist
Sign up, sign in as admin, switch X off then check the public page, post a link as a supporter, approve it as admin,
send the contact form, add a News item, upload a gallery image, forgot-password email.
