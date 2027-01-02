# Med&Co

**Bilingual healthcare guidance · Bangladesh · Portfolio project**

Med&Co is a responsive educational web application that helps users understand how to seek care, prepare for a consultation, and verify prescription medicine records. It combines an English/Bangla interface, guided symptom intake, private account history, optional AI-assisted navigation, and a locally searchable medicine registration catalogue.

[**Open the live demo**](https://medandco.vercel.app/) · [Clinical and medicine data sources](data/SOURCES.md) · [Testing & limitations](docs/QA-CHECKLIST.md)

> **Demo only.** This application is not clinically validated, does not diagnose or prescribe, and is not a replacement for a qualified clinician or pharmacist. Use fictional information when exploring it.

## Screenshots

| Sign in and create an account | Guest homepage |
| --- | --- |
| ![Med&Co sign-in screen](docs/screenshots/login.jpg) | ![Med&Co guest dashboard](docs/screenshots/home.jpg) |

![Prescription verification and price quotation interface](docs/screenshots/prescriptions.jpg)

*Captured from the deployed public application in guest mode, without personal information.*

## Key features

- **Guided case intake:** focused follow-up questions, conservative safety screening, source-linked educational care briefs, sample cases and urgent-care prompts.
- **English and Bangla:** switch the interface and generated guidance; product names retain their original source spelling.
- **Account management:** Supabase email/password authentication, cross-device text history, guest mode, email confirmation/recovery support, and owner-bound row-level security (RLS).
- **Optional Gemini Guide Agent:** orders allowlisted app-navigation task IDs into a step-by-step walkthrough. Medical text, documents, personal identifiers and account tokens are not sent to Gemini. Local guidance remains available when AI is off or unavailable.
- **Prescription verification:** photo/camera, text-file and text-PDF input; English/Bangla browser OCR for images; manual review of extracted names and strengths.
- **Bangladesh medicine catalogue:** 32,675 unique historical human-use registration records derived from a documented research dataset. Lookup by brand, ingredient, strength or DAR number. Compare manually entered, pharmacist-confirmed price quotes using consistent unit counts.
- **Accessible UI features:** responsive navigation, reduced-motion support, print styles, voice input with transcript review, and camera/file-picker fallback.

## Technical stack

| Layer | Implementation |
| --- | --- |
| Frontend | HTML5, CSS3, Tailwind CSS, Vanilla JavaScript |
| Authentication & history | Supabase Auth, PostgreSQL, RLS, revision-based RPC |
| AI navigation | Google Gemini API via Vercel serverless function |
| Data | Bundled JSON registry and bilingual educational knowledge base |
| Browser capabilities | Web Speech API, MediaDevices, FileReader, Tesseract.js OCR, PDF.js |
| Deployment | GitHub → Vercel, static frontend with a Node.js API route |
| Tests | Node.js test runner; mocked cloud/AI/DOM, registry and medical-flow regression tests |

## Architecture

```mermaid
flowchart TD
    U["User · English / Bangla"] --> B["Vanilla JS web UI"]
    B --> H["Local safety-first intake"]
    H --> K["Source-linked health JSON"]
    B --> O["Browser OCR / registry search"]
    O --> R["Historical medicine JSON"]
    B --> S["Supabase Auth + Data API"]
    S --> P["PostgreSQL · owner-only RLS"]
    B -->|"Optional public navigation IDs only"| V["Vercel /api/guide"]
    V -->|"Server-side environment secret"| G["Gemini API"]
    G -->|"Validated task order"| V
    V --> B
```

The UI routes medical questions to local rules, not to a free-form model. Signed-in case text is synchronized through Supabase. Prescription photos, price comparisons and Guide chat stay in the session; photos and filenames are excluded from cloud case history. OCR/PDF libraries and OCR language assets load on demand; there is no downloadable chatbot model or user application install. Speech recognition can use a browser-provider service.

## Try it in a minute

1. Open the [live demo](https://medandco.vercel.app/) and select **Continue without login**.
2. Enter a fictional symptom or open one of the ten sample cases.
3. Explore the source-linked brief and switch between EN and বাংলা.
4. Open **Prescription savings**, search a product label, and review the historical record. Do not act on it as medical advice.
5. Open **Guide Agent** for app-navigation help. Optional Gemini use requires the app's eligibility and consent check.

## Run locally

Requirements: Node.js 22+ for tests, Python 3 for a simple static development server.

```bash
git clone https://github.com/ZarinSubahPrapty/Med-and-Co.git
cd Med-and-Co
python -m http.server 8000
```

Visit `http://localhost:8000`. Guest mode, local educational guidance and registry lookup work without a Gemini key. A plain static server does not run the Vercel API route, and signed-in cloud access depends on valid Supabase setup.

To run the software tests in a separate terminal:

```bash
npm test
node tools/check-secrets.mjs
```

The tests do not require paid APIs or real patient data. The CI workflow runs them on pushes to main and pull requests.

## Configure deployment

1. **Supabase:** follow [SETUP-SUPABASE.md](SETUP-SUPABASE.md); apply [supabase/schema.sql](supabase/schema.sql) in your own project. Enable email/password auth, set the correct Site URL and recovery redirect, and configure only the project URL and publishable key in `scripts/cloud-config.js`.
2. **Vercel:** import this repository with Framework Preset **Other**, root directory at repository root and no build command. The existing [vercel.json](vercel.json) includes the Node serverless route.
3. **Optional Gemini:** create a supported free-tier key in [Google AI Studio](https://aistudio.google.com/apikey), if eligible. In Vercel → Environment Variables, set `GEMINI_API_KEY` as a **Secret** for the intended environment and redeploy. Never put the value in GitHub, HTML or browser JavaScript.
4. **Verification:** review the [QA checklist](docs/QA-CHECKLIST.md) before inviting testers.

Provider limits, model availability, email delivery, and free-tier terms can change. Gemini is optional and the app uses local navigation when the service is unavailable. A public deploy does not guarantee zero billing or clinical readiness.

## Project structure

```text
index.html                    SPA, styling, localization, UI and navigation
images/                       Logo and photo assets
scripts/cloud-config.js       Public Supabase URL and publishable key only
scripts/cloud-accounts.js     Authentication and history synchronization
scripts/health-guide.js       Local safety and educational intake
scripts/catalog.js            Registry matching and quote calculations
api/guide.mjs                 Validated server-side Gemini navigation
data/                         Health JSON, medicine JSON, provenance/audit files
supabase/schema.sql           PostgreSQL table, RLS policies and save RPC
tests/                        Software regression tests
tools/                        Registry, RLS and secret-check utilities
docs/                         Screenshots and QA checklist
vendor/                       Bundled frontend dependencies and licences
.github/workflows/ci.yml      Automated checks
```

## Safety, privacy and data quality

- Health guidance is educational and conservative, not a verified clinical decision system.
- The catalogue is **historical**, derived from research data containing DGDA-origin identity fields; it is not a live national drug database. Current approval, availability, prices and equivalence are not established by a matching record. The app neither prescribes substitutions nor guesses prices.
- [Data provenance and screening](data/SOURCES.md), [registry details](README-REGISTRY.md), and [audit record](data/registry-audit.json) document scope. Independent medical and identity validation remains outstanding. No 98% accuracy claim is made.
- A Supabase publishable key is public configuration; RLS and authenticated identity, not hiding that key, control row access. Never expose a service-role/secret key. See [Supabase security guidance](https://supabase.com/docs/guides/database/secure-data).
- Source code contains no required paid medicine API. An instance-local limiter and validated input reduce Gemini abuse; they do not provide distributed abuse protection. Keep the provider quota conservative.
- Do not enter patient identifiers, real prescriptions or confidential health records in this demonstration. Review third-party terms, licences, privacy/security and clinical content before any real-world healthcare use.

## Project status

**Portfolio-ready prototype** with guest-mode live functional verification and automated software checks. Physical-device speech/camera tests, real production Supabase account isolation and cross-device synchronization, security history review and independent clinical review are outstanding. See the [dated QA checklist](docs/QA-CHECKLIST.md) for exactly what has and has not been verified.

Built by **Zarin Subah Prapty** as a full-stack web development portfolio project.
