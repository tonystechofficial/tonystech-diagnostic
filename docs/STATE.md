# State

## Next
- Tony's choice: one monthly follow-up per client instead of one per task. Today 150 € (automation) or 250 € (AI) per task pushes most of them out: the judo example quotes 1 task of 4 (4 h 15 a week); with one fee per client it would quote 2 (5 h 57 a week, paid back in about 9 months).
- Watch Workers AI use in the Cloudflare dashboard: the free 10 000 neurons give 100 to 130 analyses a day (80 to 165 neurons each), about 15 visitors who tell their week and try an example; beyond that the page falls back to manual cards until the next day.
- Before moving to Workers Paid: add a strict cap per visitor and per day (Durable Object). The rate limit binding only stops requests that reuse a connection (measured 2026-12-23).
- Adjust SAVING_RATE once real diagnostic calls show how close the estimates are.
- French number for the AI receptionist, then show it on the site.

## Done
- 2026-12-23: hours the AI had to guess are shown "À préciser" and not priced until confirmed; longest quoted payback 24 months; solution benefits reworded to fit any task; reload once when a deploy leaves the page without its script. 34 tests.
- 2026-12-23: "Racontez-moi votre semaine" (story box, dictation, live AI task cards with highlighted phrases, five example weeks) and "Deux lundis" result; Worker `/api/extract` on Workers AI with a rate limit; engine no longer quotes a solution whose monthly fee exceeds its gain. 32 tests.
- 2026-12-23: redesign — hourglass, count-up, equivalents (tested), Fraunces + Inter self-hosted, sector line icons, dark hero; fixed "11 h 60" rounding. (Hourglass and sector cards since replaced.)
- 2026-12-22: prices on a 500 € day rate (50 % set aside); live at tonystech-diagnostic.tonystechofficial.workers.dev (`bun run deploy`), public repo, in the portfolio.
- 2026-12-22: first version, 5 sector use cases, engine tested (8 tests), verified in browser.
