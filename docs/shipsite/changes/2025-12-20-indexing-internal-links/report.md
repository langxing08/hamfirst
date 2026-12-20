# Indexing · Internal links to /study/ham-radio-exam-day (2025-12-20)

## Internal links added (4 pages, all indexed per Search Console)

1. **Home page** (`web/src/pages/HomePage.tsx`, Related tools section) — anchor: "exam day guide".
2. **/study/ham-radio-license-cost/** — anchor: "ham radio exam day checklist", placed after the mandatory-fees section (topical match: session fee → session day).
3. **/study/ham-radio-hobby/** — anchor: "exam day guide", in "Your first steps" step 4 (book an exam session).
4. **/study/ham-radio-license-test/** — already linked via the `{URL_EXAM_DAY}` placeholder in "Test day in one paragraph"; sentence expanded for context. (The how-to pillar page also links it via `{URL_EXAM_DAY}` in Step 2 and Step 5.)

All anchors are descriptive phrases, no bare URLs.

## Indexing settings verified (no changes needed)

- `web/src/data/sitemap.ts`: route listed under Learn — "Exam day: what to expect" → `/study/ham-radio-exam-day/`.
- `public/_headers`: no crawl-blocking headers; only cache/security/CSP headers. No robots directive disallowing the route.
- Pre-rendered `public/study/ham-radio-exam-day/index.html`: canonical URL, Article/Breadcrumb/FAQ JSON-LD, title/description, GA4/GTM/Clarity/Plausible tags all intact and untouched.

## Checks

- `web/scripts/check-links.py` — homepage Link target `/study/ham-radio-exam-day/` resolves against routes; no dead links introduced.
- No price, checkout, or analytics changes.
