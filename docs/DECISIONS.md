# Decisions

## 2026-12-22 — Pricing and saving assumptions
- **Context:** the site must price solutions without a call.
- **Decision:** one solution per task from its nature (tool / automation / AI / custom); saving rates 80/85/60/70 %, ×0.6 or ×0.3 if the process varies; setup = base + per weekly hour saved, capped (750; 1500+300 ≤5000; 2000+400 ≤8000; 4000+500 ≤15000), monthly 0/150/250/300; 47 work weeks; a task is quoted only if it saves ≥1 h/week or pays back within 12 months.
- **Why:** ranges from the 2026-12 market study (prospection/campagne-2026-12/etude-marche.md).
- **Rejected:** a single flat audit price.
- **Undo:** change the constants in src/engine.ts and the tests.
- Output is an "estimation indicative", the formal devis follows the free 20-min call.

## 2026-12-23 — "Racontez-moi votre semaine" + "Deux lundis" replace the sector cards and the hourglass
- **Context:** Tony found the first redesign (hourglass, sector cards) not original enough and picked, from a second brainstorm, the story box and then the two Mondays.
- **Decision:** the visitor tells their week in free text or by dictation (Web Speech API, hidden where unsupported); an AI turns it into task cards live, with the source phrase highlighted in the text; the cards stay editable and a manual card is always possible. The result opens on two Mondays side by side: today's leaving time (input, default 19:00) and the same day minus the time saved per day (weekly saving / 5, rounded to 5 min, never before 09:00). Five example weeks (chips) type themselves and are analysed by the same AI; if it fails they fall back to the hand-made tasks in `src/content.ts`.
- **Why:** the box is itself a demo of what Tony sells (AI that understands messy French); the two Mondays turn hours into the benefit people feel (going home on time).
- **Rejected:** Bestiaire des chronophages (needs illustrations), Bureau des heures perdues, the 2027 calendar grid; the hourglass is superseded.
- **Undo:** revert the commit; the engine and pricing are unchanged by it.

## 2026-12-23 — Workers AI model and output mode
- **Context:** the story must become tasks in a few seconds, in French, cheaply, with nothing stored.
- **Decision:** `@cf/meta/llama-3.3-70b-instruct-fp8-fast` with the JSON format shown by a worked example in the prompt (no `response_format`). The model only reads; `src/extract.ts` validates every field and does the conversions (per day/month/year, several people). The Worker neither stores nor logs the text (Workers AI keeps no inputs for standard inference and does not train on them). Rate limit binding: 12 analyses a minute per IP.
- **Why:** measured on 5 example weeks on 2026-12-23: `json_schema` mode returned empty task lists, `json_object` took 11 s, Mistral Small 3.1 read "trente par semaine" as per month, Llama 4 Scout took 29 s, Gemma 4 spent its tokens reasoning; Llama 3.3 in plain mode got the counts, durations and people right in 2.5–7.5 s, about 75 neurons per analysis (≈ 130 analyses a day on the free 10 000 neurons).
- **Rejected:** a strict Durable Object limiter for now: the binding is approximate by design (a test passed 46 requests against a limit of 12), and the free plan caps AI spending anyway.
- **Undo:** change `MODEL` in `worker/index.ts`; the prompt is in `worker/prompt.ts`.
- **Rate limit measured again the same day:** over one kept-alive connection (what a browser does) the binding blocks after 13 requests; with a new connection per request, 60 requests in 15 s all passed, because the counts are kept per machine. So it stops a looping page, not a determined script, which could use up the free daily quota (visitors then get manual cards). Add a strict cap (Durable Object, per visitor and per day) before moving to Workers Paid, where that quota would turn into a bill.

## 2026-12-23 — A solution must pay for its own upkeep
- **Context:** with the AI's stability judgements, some tasks saved just over 1 h a week but less per month than their monthly fee; the result showed "∞ mois pour rentabiliser".
- **Decision:** a task is quoted only if its monthly gain exceeds its monthly fee, and it saves ≥ 1 h/week or pays back within 12 months. This replaces the last clause of the 2026-12-22 entry.
- **Why:** never sell something that costs more than it returns.
- **Undo:** `recommended` in `src/engine.ts` and its test.

## 2026-12-23 — Hours the AI had to guess are not priced
- **Context:** Tony tested a week told in broad strokes ("l'organisation, la gestion de l'équipe, la compta…", no durations). The AI filled in 1 to 2 h a week per area and the quote listed four "outil adapté" lines, 338 h and 10 152 € a year, 3 000 € of setup: all built on hours nobody gave.
- **Decision:** a card whose numbers the AI had to estimate (`guessed`) is shown as "À préciser" (dashed border, "C'est à peu près ça" button) and stays out of the totals, the two Mondays and the quote until the visitor adjusts or confirms it. Every example week now gives a frequency and a duration for each task.
- **Why:** the page promises an estimate "fondée sur votre récit"; a price built on invented hours is not one.
- **Rejected:** pricing guesses with an "estimé" mark (the total would still be invented); dropping vague tasks (the visitor would not know what to add).
- **Undo:** `isPriced` in `src/listen.ts`.

## 2026-12-23 — Longest quoted payback: two years
- **Context:** with 150 to 250 € a month of upkeep per task, a task saving just over 1 h a week was quoted with a 40-month payback (judo reminders) or 118 months (payment reminders, 5 × 20 min a week).
- **Decision:** a task is quoted if it pays back within 12 months, or saves at least 1 h a week and pays back within 24 months (`MAX_PAYBACK_MONTHS`). Replaces the "saves ≥ 1 h/week" clause of 2026-12-22.
- **Why:** nobody should be advised to wait ten years for a return.
- **Open:** the monthly fee counted per task is what pushes most automations and AI assistants out; whether it should be one fee per client is Tony's pricing choice (docs/STATE.md).
- **Undo:** `MAX_PAYBACK_MONTHS` and `recommended` in `src/engine.ts`.

## 2026-12-23 — Reload once when a deploy leaves the page without its script
- **Context:** twice today, a page loaded seconds after `wrangler deploy` got the previous HTML and a 404 on its hashed script, so nothing worked until a manual reload. Cloudflare documents this as version skew (deployment propagation takes a few seconds).
- **Decision:** an inline script in `index.html` reloads the page when a script under `/assets/` fails to load, twice at most per tab; `main.ts` clears the counter once it runs.
- **Rejected:** keeping every earlier release's files in each build (Cloudflare's option for long-lived pages; this site has one bundle and short visits); gradual deployments with version affinity (not used here).
- **Undo:** remove the inline script and the `asset-retry` lines in `src/main.ts`.
