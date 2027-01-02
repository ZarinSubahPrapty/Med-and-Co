# Med&Co — DGDA price collection (manual, free of API fees)

## What this update is and is not

The official DGDA CSV supplied by the app owner contains 41,794 registry rows, no prices and no price URLs. 19,501 historical screened human records match its unique DAR, brand, generic+strength, form and exact company label; 22,000 match when a corporate suffix-only difference (Limited/Ltd./PLC/Public Limited Company) is also allowed. These are **candidate link matches**, not verified clinical identities, current market availability, or guaranteed price coverage. The live list may have changed since the CSV export. The new registry alone cannot identify Human vs Veterinary, so we do not replace the screened historical identity file with all raw registry rows. Changed/ambiguous records are excluded from automated matching. Review them independently before expanding the identity catalogue.

The official public table loads its product-specific links from `http://180.211.137.202:9310/Allopathic/Medicine_Information_Ajax.php?action=list`. Detail pages have explicit Pack Size and Unit Price columns. The package documents the source as HTTP (not authenticated transport). All amounts are displayed as *source-labelled unit price*, never assumed pack total, and the date is the observation date. Existing pharmacy references are separate and labelled. Only same-source, clearly comparable price bases produce savings; exact registry-label matching is not approval of therapeutic equivalence. No dose or substitution recommendation. Missing or conflicting prices are not inferred. Individual product observations are factual data; the DGDA site's bulk reuse terms have not been confirmed. Check with DGDA before running large collection or public redistribution. Do not run when the source disallows it, returns a denial/rate limit or is struggling.

## Upload this patch into the existing GitHub repository

Extract the ZIP. Merge it into your current repository root, replacing matching files. Keep `images/`, your existing `data/medicines.json`, `data/price-reference.json`, `scripts/cloud-config.js`, `api/guide.mjs`, `supabase/`, and `vercel.json` unchanged. The included `index.html` and `scripts/prices.js` are based on the previous Automatic Price Comparison patch. Deploy the new JSON with them. No changes to Gemini or Supabase. No separate user downloads.

The included `data/dgda-prices.json` is a **small observed seed**, not the full catalogue. Run the collector to build coverage. The previous 14 pharmacy reference records remain; DGDA observations take priority for overlapping identities. Each batch is independent of user login or prescription uploads.

## Option A — GitHub Actions, public repository only

1. Upload the patch files at their exact paths; create `.github/workflows/collect-dgda-prices.yml` via GitHub's **Add file → Create new file** if the hidden directory was not uploaded. Save on the default main branch.
2. Check repository visibility. Standard GitHub-hosted runners are free for public repositories (https://docs.github.com/en/billing/concepts/product-billing/github-actions). The workflow deliberately skips private repositories, and uses no paid API key. Do not make a repository public if it contains private data or credentials. For private repositories, use Option B instead (GitHub private runs may incur charges).
3. Open **Actions → Collect DGDA price references → Run workflow**. Only choose `Confirmed` if source access/reuse is permitted. Start with batch size **100**. Click Run workflow.
4. The first run reads the public paginated registry sequentially and saves a link index, keeping only unique exact label matches and permitted corporate suffix differences. It then reads price pages sequentially with at least 2.5 seconds between completed responses. Source errors stop the run, preserving any completed observations. Later runs reuse the link index and skip already processed records. Do not run multiple collectors or retry a denial.
5. When a run completes, inspect the log and the committed `data/dgda-prices.json`. Vercel normally deploys a new commit automatically; verify the actual deployment and app. If commits are blocked by repository permissions, review settings or use Option B; do not disable protective rules simply to run the collector. If Vercel doesn't deploy the bot commit, trigger a normal deployment of the new commit.
6. Repeat only when appropriate and source permits. The 22,000 potential matches require many hours, potentially days because every linked price page is separate and may be slow. There is no claim of 100% coverage: absent prices, identity mismatches, errors, and ambiguous packaging remain unavailable. The workflow limits a single batch to 1000 price pages and does not schedule itself. No automated outreach or paid service involved.

## Option B — local Python (no paid API)

Install standard Python 3 from https://www.python.org/downloads/ if necessary. Clone/download your project with this patch and open a terminal in its root. Confirm source permissions first. Run:

```
python tools/collect_dgda_prices.py --confirm-permitted --max-prices 100
```

On Windows, `py -3` can replace `python`. Then rerun the same command when allowed for subsequent batches. Do not run multiple at once. Keep `data/dgda-link-index.json` and `data/dgda-prices.json` to preserve progress. The first is the cached link index; the second contains price observations and unavailable records. If the official list changes, `--refresh-links` rebuilds the complete index, but already collected prices are still historical snapshots, not a live refresh. Do not assume prices stay current. This collector skips previously attempted price pages, including empty ones; independent review and a future explicit refresh are required to update them. When ready, upload the new `data/dgda-prices.json` to GitHub. No need to upload raw personal data or prescription files.

## Testing and clinical boundaries

Run `python tests/test_collect_dgda_prices.py` and `npm test` in the complete project. The browser never contacts DGDA automatically; only the maintainer-side collector does. All observations are locally loaded from JSON. No medical accuracy percentage is promised; independent pharmacist/label verification and data-use permission are necessary before real-world clinical reliance.
