# State

## Next
- Watch Workers AI use in the Cloudflare dashboard: the free plan gives about 130 analyses a day; beyond that the page falls back to manual cards until the next day (Workers Paid lifts the cap).
- Adjust SAVING_RATE once real diagnostic calls show how close the estimates are.
- French number for the AI receptionist, then show it on the site.

## Done
- 2026-12-23: "Racontez-moi votre semaine" (story box, dictation, live AI task cards with highlighted phrases, five example weeks) and "Deux lundis" result; Worker `/api/extract` on Workers AI with a rate limit; engine no longer quotes a solution whose monthly fee exceeds its gain. 32 tests.
- 2026-12-23: redesign — hourglass, count-up, equivalents (tested), Fraunces + Inter self-hosted, sector line icons, dark hero; fixed "11 h 60" rounding. (Hourglass and sector cards since replaced.)
- 2026-12-22: prices on a 500 € day rate (50 % set aside); live at tonystech-diagnostic.tonystechofficial.workers.dev (`bun run deploy`), public repo, in the portfolio.
- 2026-12-22: first version, 5 sector use cases, engine tested (8 tests), verified in browser.
