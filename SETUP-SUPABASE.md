# Med&Co — Supabase setup, step by step

Core guest features do not require a paid AI key or medicine API. Cross-device accounts require a **configured Supabase project**. The optional Gemini navigation key is configured separately on Vercel. If your current site is already connected, do not recreate the project or overwrite its public configuration; skip directly to the verification steps. Never use real medical records for this prototype.

## 0. Preview the corrected login page first

In a checkout/download of the full repository (including images/, scripts/, vendor/ and data/), open index.html for a quick visual preview, or run `python -m http.server 8000` from that folder and open http://localhost:8000 for full medicine catalogue and account testing. An HTTPS Vercel preview also works.

The login screen displays Sign in and Create account, animated original photos, a pause/resume control, Bangla and English options, and guest access. The old paragraph has been removed. Images, fonts, Tailwind runtime, Supabase SDK and the login code are included locally.

While both config fields are empty, accounts use a password-encrypted browser-only preview vault. Create Account asks for confirmation before making a preview account. Once the Supabase URL and publishable key are filled, the local preview path is disabled; create your cloud account anew. No old local data is silently transferred. If the cloud service fails or the entered settings are invalid, it does not fall back to local accounts. Email/password reset only works after the necessary Supabase email setup.

## 1. Create a Supabase Free project

1. Sign into https://supabase.com/dashboard and choose New project.
2. Choose a Free organization/plan, give the project a name (e.g. MedCo), generate a strong database password, and choose an available region. Store that password privately; never add it to GitHub or this app.
3. Wait for the project to finish provisioning. Check the current plan limits, email restrictions and idle policy at https://supabase.com/pricing before relying on the service.

## 2. Install the database schema **before** adding public keys

1. Open the project → SQL Editor → New query.
2. Open the included supabase/schema.sql file in a text editor.
3. Copy the entire SQL file into the query box, then click Run. It creates a new table and a safe save function; it doesn't delete existing data. Confirm it succeeds without errors.
4. Under Table Editor, find medco_case_histories and confirm RLS is enabled. It has explicit owner-only SELECT, INSERT and UPDATE policies. Do not disable RLS to troubleshoot errors.

## 3. Set up email/password authentication

1. Go to Authentication → Sign In / Providers → Email (dashboard labels may vary). Enable email/password sign-in and new user signups. Set minimum password length to 12 characters if available.
2. **For fictional-data testing at no charge:** temporarily turn off Confirm email. Users can register with an email address and sign in immediately. This does not verify email ownership and is not suitable for public production use. Use test accounts only and do not treat the email as authenticated identity beyond the login credentials.
3. **For public accounts:** keep Confirm email enabled and configure a permitted custom SMTP provider in Authentication → Emails / SMTP settings. You may choose an eligible free email sending tier, but verify its limits, acceptable use and sender/domain requirements. Supabase's built-in test mail service is limited to project team addresses and 2 emails/hour; confirmation and password-reset messages to arbitrary users won't work unless custom delivery is configured. If you're not ready for this, stick to fictional test accounts. Do not falsely tell users email verification or reset is available before testing it.
4. Under Authentication → URL Configuration, set Site URL to your actual deployed Vercel origin (for example https://medandco.vercel.app/).
5. Add exact redirect URLs for the deployed root and reset page: https://medandco.vercel.app/ and https://medandco.vercel.app/?medco_reset=1 . If you test locally, add http://localhost:8000/ and http://localhost:8000/?medco_reset=1 . Use your own URL rather than these placeholders. Avoid broad production redirect wildcards.

## 4. Connect the site

1. In the Supabase project dashboard, open Connect (or Settings → API Keys). Copy the Project URL and **Publishable key** (starts with sb_publishable_). Do NOT use Secret key, service_role key, database password, JWT secret or SMTP password.
2. Open scripts/cloud-config.js in the downloaded project and fill the two values between quotes:
   ```js
   window.MEDCO_SUPABASE = Object.freeze({
     url: 'https://YOUR-PROJECT-REF.supabase.co',
     publishableKey: 'sb_publishable_YOUR_PUBLIC_KEY'
   });
   ```
3. Save the file. Supabase publishable keys are explicitly designed for the browser; the SQL RLS policies enforce the signed-in user's row access. Do not put secrets into any frontend file. The client rejects secret/legacy keys on purpose.

## 5. Upload to GitHub and deploy

1. Open your repository: https://github.com/ZarinSubahPrapty/Med-and-Co
2. Prefer a new preview branch first. Upload index.html, scripts/, vendor/, images/, data/, tests/, tools/, supabase/, package.json, vercel.json and README/SETUP files to repository root (not inside a nested medco-cloud directory). Delete the old scripts/accounts.js and tests/accounts.test.mjs if replacing v7. The three original photos are included from your GitHub repository. Two mislabeled AVIF files were converted to JPEG for compatibility, with the same filenames; existing original photos can also be retained.
3. Vercel → project → Settings: Framework Preset Other, Root Directory repository root, no build command; retain api/guide.mjs as a serverless function. The only optional AI secret is GEMINI_API_KEY (see [README](README.md#configure-deployment)). Commit changes, wait for deployment. Ensure actual HTTPS deployment URL is on the Supabase redirect list.
4. If you are not yet ready to connect Supabase, leave both configuration fields blank; guest and local preview accounts work. No cross-device sync until configuration.

## 6. Test cross-device access and isolation (critical)

Use fictional cases and two dedicated test accounts you control.

- Laptop A: create account A, add a fictional case, wait for Cloud history up to date, sign out.
- Phone: open the same deployed URL, sign into A, navigate to My Case. A's case appears.
- Create account B in an independent private browsing session. B has no access to A's history. Create B's fictional case. Sign out of B, sign into A and verify B's case does not appear.
- Open A on two devices; change a case on one and wait until synced. On the other use Refresh my cases. If the stale device saves before refreshing, the app should display a conflict and refuse overwriting the newer cloud record.
- Use Clear my case history on a test account and refresh on the other device; only that user's data is cleared. Guest sessions do not persist.
- When email delivery is configured, test actual confirmation and the Forgot? → Send reset email flow on a test email, then test the reset link on mobile as well.
- Independently verify server RLS using tools/verify_rls.mjs (see below). UI separation alone is not proof of access control.

### Optional live RLS test using Node 22+

Requires **two dedicated confirmed dummy accounts with empty histories** on your actual Supabase test project. Never use real user accounts. The test writes one short fictional case to each dummy account and then clears those test histories. In a local shell set the following environment variables (never commit them; use test passwords):

- MEDCO_URL = the project URL
- MEDCO_PUBLIC_KEY = the publishable key
- MEDCO_TEST_A_EMAIL, MEDCO_TEST_A_PASSWORD
- MEDCO_TEST_B_EMAIL, MEDCO_TEST_B_PASSWORD

Run `node tools/verify_rls.mjs`. The script uses real authentication and checks anonymously denied access, separate A/B visibility, attempted cross-user read/insert/update/RPC, stale revision rejection and cleanup. It does not use admin credentials. It is not a full security audit. If it fails, stop and check the SQL/permissions.

## Notes

- The cloud stores case text and educational guidance. It never uploads prescription pictures, OCR text, file names or comparisons as files. But any text the user types into a case is saved, so do not enter real patient details. The operator can administer the database. This is not end-to-end encrypted or independently audited.
- Older local-browser accounts/cases are not migrated automatically; create cloud accounts anew. Old browser records remain until their owner chooses to delete them.
- Free-tier plans can change, have usage restrictions, and pause inactive projects. Vercel Hobby is subject to eligibility and usage limits. This app is not a production clinical service.
- All three original login/background photos are now bundled from the public Med-and-Co repository. The login CSS loads them automatically.
- The 32,675-record medicine catalogue is unchanged. It is historical, not live, and not independently certified at 98% accuracy.
- Support: https://supabase.com/docs/guides/database/postgres/row-level-security ; https://supabase.com/docs/guides/getting-started/api-keys ; https://supabase.com/docs/guides/auth/auth-smtp ; https://supabase.com/docs/guides/auth/redirect-urls
