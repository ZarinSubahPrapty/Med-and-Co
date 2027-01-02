# Med&Co QA & release checklist

Review date: January 2, 2027. Public repository snapshot: main commit `b0b02f1` (favicon update). Use fictional information only.

## Evidence

| Test | Status | Evidence / boundary |
| --- | --- | --- |
| Live guest login, sign-out, menu and logo | Pass | Observed on public deployment. |
| Live step-by-step symptom flow, care brief, urgent red flag | Pass | Fictional cough and chest-pain inputs; not independent clinical validation. |
| Live bilingual switch and sample cases | Pass | English/Bangla rendering, ten sample cases; not a professional translation audit. |
| Live optional Gemini navigation | Pass | Public navigation question and “next” succeeded; provider billing/quota not inspected. |
| Live registry lookup | Pass | 32,675 records loaded; exact product/strength search and review gate; not current pricing or approval verification. |
| Live prescription image OCR and text file | Pass | Synthetic, printed English fixture recognized; handwriting, Bangla accuracy and scanned-PDF OCR not measured. |
| Camera dialog and fallback | Partial | Dialog/error path worked; no physical camera in remote test browser. |
| Microphone | Pending | Button and implementation inspected; no physical audio input or speech provider test. |
| Mobile responsive layout | Partial | Responsive CSS, viewport, mobile menu and reduced-motion handling inspected. Desktop screenshots captured. Local Chromium executable unavailable; no real phone viewport or device test claimed. |
| Account isolation and sync | Simulated pass | Mocked backend tests for A/B accounts, cross-device reads, stale revision conflicts, sign-out/guest data boundaries; SQL owner policy inspected. Live RLS and actual two-device login pending. |
| GitHub main test suite before patch | 13 pass, 1 fail | Old frontend harness did not load the current health module. |
| Updated test suite | 23 pass | Corrected DOM harness plus separate Gemini and health tests; no real services or medical accuracy measured. |
| Secret check of downloaded current main | No common hardcoded-secret matches | Checked current-tree text for Google API keys, elevated Supabase keys/JWTs, GitHub tokens, private keys and selected token/password patterns. Public Supabase configuration is intentionally visible. Not a complete secret scan or historical audit. |
| GitHub security settings, all Git history, Vercel dashboard and live database | Pending | Requires repository/project owner authorization; no real account data accessed. |

## Required device/account tests (owner)

### 1. Two-account, two-device synchronization

Use two dedicated test accounts that you control, with separate confirmed email addresses. Do not share passwords with anyone or paste them into the app's chat.

- [ ] Laptop: create account A. Create a fictional case titled or containing “DEMO-A-ONLY”. Wait for the cloud save/sync status; sign out.
- [ ] Phone (same live URL): sign in with A. Verify the A case is present.
- [ ] Private/incognito browser or second device: create account B, verify A's history is absent. Add “DEMO-B-ONLY”.
- [ ] Sign out B and sign into A. Verify B's history is absent.
- [ ] With A active on two devices, change a fictional case on one and refresh history on the other. Test a stale save without refreshing: the older revision must not overwrite the newer data.
- [ ] Sign in on a test account and verify Forgot? recovery with its own email if configured.
- [ ] Use the existing `tools/verify_rls.mjs` in a dedicated test environment with two empty confirmed test accounts; follow [SETUP-SUPABASE.md](../SETUP-SUPABASE.md). This exercises missing-auth and cross-user read/write/RPC rejection instead of relying only on UI separation.

If anything exposes another user's record, stop inviting users immediately and review RLS. The test helper writes and clears fictional histories on the two explicitly designated empty test accounts only.

### 2. Phone usability and device inputs

Test the production URL in an actual supported phone browser. Test on Wi-Fi and normal mobile data where possible.

- [ ] Open login/create-account on a narrow portrait screen. No cut-off text, inaccessible actions or unexpected horizontal scrolling.
- [ ] Enter guest mode; open hamburger menu, navigate to My Case, Prescription Savings, About and Guide Agent.
- [ ] Switch EN/বাংলা; verify headers, form controls and text fit in both languages.
- [ ] Speak: grant permission only if desired; say “This is a fictional demo”. Verify the transcript appears and is not auto-submitted. Deny permission and verify a clear fallback to typing.
- [ ] Camera: photograph a fictional printed label with a medicine name and strength. Verify preview, OCR and review controls; deny permission and verify the file picker is available. Check camera indicator stops after closing.
- [ ] Verify PDF and image file size/error behavior with synthetic files only.
- [ ] Verify that Print brief excludes app navigation and controls.

### 3. Secret and deployment hygiene

- [ ] In GitHub, confirm the new CI workflow run succeeds.
- [ ] Check the repository's available secret scanning/security settings and existing commit history. Current-file scanning does not inspect older commits; if a key was ever committed, revoke/rotate it in its issuing service even if the file was later removed.
- [ ] In Vercel → Environment Variables, confirm `GEMINI_API_KEY` is stored as a **Secret** for Production. Do not put it in a client-side variable or copy its value into screenshots.
- [ ] In Google AI Studio, inspect usage and billing; maintain free-tier limits if eligible and use local fallback if not. The project must not be described as permanently cost-free.
- [ ] In Supabase, check live RLS policies/grants and enabled auth settings. Use only the publishable key in the browser.
- [ ] Confirm no `.env` file, service-role key, database password or real test-user credential is committed. New `.gitignore` and CI scanner reduce accidental exposures but are not proof of security.
- [ ] Before medical use: verify data redistribution rights and obtain independent clinical, manufacturer/regulatory identity, privacy/security and accessibility reviews.

## Test commands

```bash
node tools/check-secrets.mjs
npm test
```

No paid API key is needed to run these checks. See the existing setup guide for the separately authorized live RLS test. Re-run after code changes.
