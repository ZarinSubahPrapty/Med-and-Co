# Med&Co — Registry, safety & cloud accounts

For the current project overview and deployment, see [README.md](README.md).

A static educational portfolio prototype with a large real source-derived Bangladesh medicine identity catalogue. It is **not** a clinically validated service and has no 98% medical or price accuracy certification.

## Cloud accounts (new in v8)

- Email and password authentication via Supabase. Account case text, questions, answers and educational briefs load on any signed-in device. Sign-out only affects the current session. Guest sessions never save case history.
- The existing login design and photo animation are preserved. The long local-demo paragraph has been removed completely from the login page. The original non-diagnostic disclaimer remains. Helpful privacy information appears next to case entry and in Methodology.
- Cloud configuration needs only two **public** values in scripts/cloud-config.js. See SETUP-SUPABASE.md. No paid credentials are required for core features; optional Gemini navigation uses the server function and an eligible key.
- The included SQL table is keyed by auth.users UUID and has owner-only SELECT, INSERT and UPDATE RLS policies. Anonymous access is denied. The save RPC uses SECURITY INVOKER, verifies the caller UID and atomically compares the revision to prevent stale devices overwriting newer cases.
- Case data is stored in Supabase, not end-to-end encrypted; the database operator can access it. Photos, attachment filenames, prescription OCR/results, guide chat and guest history are not saved. No data is automatically migrated from older local accounts or shared history. Older browser data remains on the originating browser until its owner explicitly removes it; do not assume it is transferred.
- A visible sync status and Refresh my cases button allow users to reload saved changes from other devices. Concurrent changes cause a conflict warning instead of silent overwrite. Avoid simultaneous edits. Limited to 100 cases and 700 KB of JSON text per account in this prototype. Clear my case history clears this account only.
- Supabase Auth session tokens are stored in sessionStorage, not localStorage. Refreshing a tab can restore a server-verified session; closing the tab or signing out requires signing in again (some browser restore features may restore session storage). Sign-out clears private UI and drafts.
- Use fictional information. This isn't clinically validated, security-audited, or suitable for real patient records. The operator must complete clinical, security, legal and privacy review including email verification, retention/deletion and user consent before real use.

## V8.1 login correction

- Restored and included the three photos downloaded from the public original repository at https://github.com/ZarinSubahPrapty/Med-and-Co/tree/main/images. Two files had AVIF contents despite .jpg extensions, and were converted to genuine JPEG to improve compatibility without changing subject matter.
- Sign in/Create account controls, original dark split style, slide transitions every six seconds, pause/resume, reduced-motion and clean first page are intact.
- Local preview sign-up/sign-in works when both Supabase config fields are empty. Once either field is set, only the Supabase backend is allowed; any bad or incomplete configuration fails with an appropriate error.
- Earlier v8.1 preview tests covered login motion and layout. Consult the current [QA checklist](docs/QA-CHECKLIST.md) for verified production features and outstanding device/account tests.

## Changes

- **32,675 human-use medicine identity records** from the downloaded 35,015-row DGDA-derived research JSON. Each includes original brand, stated generic, strength, dosage description, manufacturer, DAR registration code and source row. See data/SOURCES.md and data/registry-audit.json.
- Excluded 1,929 veterinary/unclear-recipient records and 411 human records with malformed/duplicate DAR or incomplete identity. A byte hash and full source-to-export check document conversion fidelity, not accuracy of the underlying medical facts.
- Exact repository file committed August 2025; historical, not independently verified against current DGDA. The paper describes a December 2025 release; the accessible GitHub file is not represented as that exact release.
- Local search by DAR, brand, manufacturer, generic, strength and form. Common Bangla search aliases; original source spellings are preserved rather than translating thousands of drug names inaccurately. UI remains bilingual.
- **No automatic price suggestions.** Raw registry amounts lack verified pack/unit basis and currency freshness. All are excluded rather than guessed. Four narrow simple-tablet groups may display exact-label discussion records, not verified substitutes. Other products permit same-product quote comparison only.
- **Pharmacy quote calculator**: select exact DAR, verify label, choose same product or restricted discussion record, enter actual pack prices and identical unit counts, confirm pharmacist verification, and calculate normalized BDT difference. User-entered quotes are unverified by the app. No automatic dose, brand switch or exchange-rate guess.
- Fictional sample questions are retained, but unverified doses, suggested medicines, concrete price estimates and asserted guideline consensus have been removed. Older version data is not migrated; old briefs are hidden if encountered. New cases generate educational, non-diagnostic guidance.
- Optional Gemini navigation via the Vercel serverless function; guided local fallback, voice/camera, English/Bangla OCR, local text PDF extraction, Guide Agent, sample cases, mobile/print, 999 emergency handling and original image paths. The earlier downloadable on-device model is no longer used.

## Deploy on Vercel

For a new copy, follow [SETUP-SUPABASE.md](SETUP-SUPABASE.md) and the [current deployment instructions](README.md#configure-deployment). For the existing connected deployment, keep its configured public client file, the existing database and the Vercel project. Do not reset account data.

Use Framework Preset Other, the repository root, no build command, and retain the configured Node function at api/guide.mjs. The optional Gemini key belongs in Vercel Secret environment variables, not GitHub. Never upload your .env, database password or elevated key.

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

Gemini navigation is optional; no chatbot model download or user application install is required. Browser speech may use an external speech service. OCR and PDF.js load approved library assets on demand; no prescription images or OCR are sent to Gemini by the app. Cloud accounts require HTTPS or localhost and a configured Supabase project. Supabase SDK and Tailwind are bundled locally with the fonts.

Runtime references: https://github.com/naptha/tesseract.js, https://github.com/mozilla/pdf.js, https://ai.google.dev/. See [data provenance](data/SOURCES.md).

## Verify before release

Follow the two-device and RLS verification steps in SETUP-SUPABASE.md. Automated npm tests use a mock Supabase service and inspect SQL; they are not a real cloud integration, actual email delivery test, or database security audit. See the current [QA checklist](docs/QA-CHECKLIST.md) for the public deployment tests and remaining checks.
