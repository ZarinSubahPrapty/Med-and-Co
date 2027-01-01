# Med&Co — Registry, safety & cloud accounts edition v8.1

A static educational portfolio prototype with a large real source-derived Bangladesh medicine identity catalogue. It is **not** a clinically validated service and has no 98% medical or price accuracy certification.

## Cloud accounts (new in v8)

- Email and password authentication via Supabase. Account case text, questions, answers and educational briefs load on any signed-in device. Sign-out only affects the current session. Guest sessions never save case history.
- The existing login design and photo animation are preserved. The long local-demo paragraph has been removed completely from the login page. The original non-diagnostic disclaimer remains. Helpful privacy information appears next to case entry and in Methodology.
- Cloud configuration needs only two **public** values in scripts/cloud-config.js. See SETUP-SUPABASE.md. No paid API credentials or backend functions are needed.
- The included SQL table is keyed by auth.users UUID and has owner-only SELECT, INSERT and UPDATE RLS policies. Anonymous access is denied. The save RPC uses SECURITY INVOKER, verifies the caller UID and atomically compares the revision to prevent stale devices overwriting newer cases.
- Case data is stored in Supabase, not end-to-end encrypted; the database operator can access it. Photos, attachment filenames, prescription OCR/results, guide chat and guest history are not saved. No data is automatically migrated from older local accounts or shared history. Older browser data remains on the originating browser until its owner explicitly removes it; do not assume it is transferred.
- A visible sync status and Refresh my cases button allow users to reload saved changes from other devices. Concurrent changes cause a conflict warning instead of silent overwrite. Avoid simultaneous edits. Limited to 100 cases and 700 KB of JSON text per account in this prototype. Clear my case history clears this account only.
- Supabase Auth session tokens are stored in sessionStorage, not localStorage. Refreshing a tab can restore a server-verified session; closing the tab or signing out requires signing in again (some browser restore features may restore session storage). Sign-out clears private UI and drafts.
- Use fictional information. This isn't clinically validated, security-audited, or suitable for real patient records. The operator must complete clinical, security, legal and privacy review including email verification, retention/deletion and user consent before real use.

## V8.1 login correction

- Restored and included the three photos downloaded from the public original repository at https://github.com/ZarinSubahPrapty/Med-and-Co/tree/main/images. Two files had AVIF contents despite .jpg extensions, and were converted to genuine JPEG to improve compatibility without changing subject matter.
- Sign in/Create account controls, original dark split style, slide transitions every six seconds, pause/resume, reduced-motion and clean first page are intact.
- Local preview sign-up/sign-in works when both Supabase config fields are empty. Once either field is set, only the Supabase backend is allowed; any bad or incomplete configuration fails with an appropriate error.
- Actual Chromium browser checks tested photo loading, changing opacity, pause/resume, account creation, sign-out, local isolation, sign-in, responsive layout and Bangla. The cloud integration still requires live Supabase testing.

## Changes

- **32,675 human-use medicine identity records** from the downloaded 35,015-row DGDA-derived research JSON. Each includes original brand, stated generic, strength, dosage description, manufacturer, DAR registration code and source row. See data/SOURCES.md and data/registry-audit.json.
- Excluded 1,929 veterinary/unclear-recipient records and 411 human records with malformed/duplicate DAR or incomplete identity. A byte hash and full source-to-export check document conversion fidelity, not accuracy of the underlying medical facts.
- Exact repository file committed August 2025; historical, not independently verified against current DGDA. The paper describes a December 2025 release; the accessible GitHub file is not represented as that exact release.
- Local search by DAR, brand, manufacturer, generic, strength and form. Common Bangla search aliases; original source spellings are preserved rather than translating thousands of drug names inaccurately. UI remains bilingual.
- **No automatic price suggestions.** Raw registry amounts lack verified pack/unit basis and currency freshness. All are excluded rather than guessed. Four narrow simple-tablet groups may display exact-label discussion records, not verified substitutes. Other products permit same-product quote comparison only.
- **Pharmacy quote calculator**: select exact DAR, verify label, choose same product or restricted discussion record, enter actual pack prices and identical unit counts, confirm pharmacist verification, and calculate normalized BDT difference. User-entered quotes are unverified by the app. No automatic dose, brand switch or exchange-rate guess.
- Fictional sample questions are retained, but unverified doses, suggested medicines, concrete price estimates and asserted guideline consensus have been removed. Older version data is not migrated; old briefs are hidden if encountered. New cases generate educational, non-diagnostic guidance.
- Preserves local AI intent classifier (Qwen + WebLLM), guided fallback, voice/camera, English/Bangla OCR, local text PDF extraction, Guide Agent, sample cases, mobile/print, 999 emergency handling and original image paths. No paid AI or medicine API keys.

## Deploy on Vercel

Read SETUP-SUPABASE.md first. The provided project has empty configuration: create your own Free Supabase project, run supabase/schema.sql, set correct Auth URLs, and fill scripts/cloud-config.js using only the public Project URL and Publishable key. Without configuration, guest features and isolated encrypted local preview accounts work. Preview data stays on this browser and is never uploaded; cloud users must create accounts after setup.

Extract the ZIP and copy the root files into the existing GitHub repo, preserving images/login-capsules.jpg, images/bg-home-cases.jpg and images/bg-about-guide.jpg. All three photographs from your repository are now bundled; existing gradient fallbacks remain. Use Framework Preset Other, repository root, empty build command, no functions or environment variables. Preview first. Vercel Hobby is subject to its personal/noncommercial eligibility and limits. Never upload an existing .env, database password, or secret key.

## Test the prescription feature

- Enter guest mode → Prescription savings.
- Search Napa or DAR 186-0030-006 (test workflow, not medication advice). Confirm exact label and current registration through DGDA/pharmacist.
- Choose "Same product at another pharmacy", enter two actual pack quotes, units per pack and comparison quantity. Confirm pharmacist checks before calculation. App uses no historical or AI-generated prices.
- The alternate record option is limited to same-labelled ingredient and strength and plain tablet forms in four narrow groups. Release/route must be verified; pharmacist/prescriber must confirm any change.
- Photo/text OCR offers word-match hints, never auto-selects strength/DAR. Switch to Bangla; medicine source identity remains exact.
- Leaving the prescription section clears images, OCR and comparison data.

## Maintain authentic JSON

data/medicines.json (schema v2) contains identity fields only. The app verifies its SHA-256 in a secure browser context before labeling the bundled export as the pinned registry. A changed file is rejected as bundled; use the user-supplied import path. Imports are user-supplied and unverified; imported price/verification/release fields are ignored. The v2 schema requires DAR, sourceRow, brand, generic, strength, form, manufacturer and Human recipient. Imports replace the catalogue for the current browser session.

For reproducibility download the pinned source file (see data/SOURCES.md) and run:

    python tools/build_registry.py allopathic.json data/medicines.json

The builder checks original SHA-256 and regenerates audit counts and a 200-record pending independent-review sample. For a different authorized compatible source, verify permission, schema, validity, date, checksum and provenance before conversion. The --allow-unpinned flag marks the output as user-supplied: use in-app import for those records instead of deploying them as the pinned bundled catalogue. Do not claim outdated registration or prices as current.

**98% target:** No justified 98% real-world accuracy claim exists. Copy data/validation-sample.csv to a review file; a qualified independent reviewer verifies each identity against current regulatory/manufacturer information and records evidence and PASS/FAIL/UNVERIFIABLE. Run:

    python tools/check_audit.py reviewed-sample.csv

All statuses start PENDING. It assesses identity sample agreement only, not prices, medical advice or substitution. Re-check after updates. Automatic price comparisons need a current authorized dataset with exact DAR, pack basis, date and independent pharmacist validation; never guess.

## Local testing

    python -m http.server 8000

Open http://localhost:8000 rather than file://. Node 22+: run npm test (dependency-free). Tests cover mocked Supabase account separation, same-account cross-device loading, conflict checks, password and reset flows, sign-out, static SQL inspection, data counts, DAR uniqueness, exact identity search, Bangla aliases, invalid imports, no price propagation, quote arithmetic and confirmation, emergencies, localization and simulated AI/OCR. Tests do not establish medical accuracy or validate GPU/download, physical camera and microphone, or real OCR.

Optional local AI: first download ~300 MB plus runtime files, recent WebGPU browser and adequate memory. Classifies broad intent then fixed educational prompts, no inference subscriptions. Browser speech may use external speech service. Local OCR, AI, PDF.js, Tailwind CDN and fonts depend on internet resource downloads. No prescription images or OCR are sent to a medicine/AI API by app. Never collect real patient records in this demo. Cloud accounts require HTTPS or localhost, an internet connection and a configured Supabase project. Supabase SDK v2.121.0, Tailwind 3.4.17, and the Google Fonts used by the site are bundled locally, so loading the login UI does not depend on remote CDNs.

Runtime references: https://github.com/mlc-ai/web-llm (pinned 0.2.89), https://github.com/naptha/tesseract.js, https://github.com/mozilla/pdf.js. Source attribution in data/SOURCES.md.


## Verify before release

Follow the two-device and RLS verification steps in SETUP-SUPABASE.md. Automated npm tests use a mock Supabase service and inspect SQL; they are not a real cloud integration, actual email delivery test, or database security audit. This archive has no real Supabase project credentials and has not been deployed.
