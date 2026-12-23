# tonystech-diagnostic

Self-serve "gain de temps" diagnostic for Tony's Tech prospects: the visitor tells their week ("Racontez-moi votre semaine"), Workers AI turns it into task cards, each task gets a solution, savings and a price, and the result opens on "Deux lundis" (leaving time today vs with the solutions), then a printable estimate.
Bun + Vite + TypeScript, Cloudflare Worker with static assets (Cloudflare Vite plugin). `bun run dev` (Workers AI is remote even in dev: it uses the account), `bun run test` (vitest, Node, `vitest.config.ts`), `bun run build`, `bun run deploy`, `bun run types` after changing `wrangler.jsonc`.
- Domain logic, tested: `src/engine.ts` (solutions, savings, prices), `src/extract.ts` (checks the AI's answer, conversions, quote location), `src/listen.ts` (when to re-analyse, merging cards), `src/mondays.ts`, `src/equivalents.ts`.
- Worker: `worker/index.ts` (POST `/api/extract`, never stores or logs the text), prompt in `worker/prompt.ts`.
- Copy, example weeks and issuer details: `src/content.ts`; page: `index.html`, `src/main.ts`, `src/style.css`.

@docs/STATE.md
- Decisions: docs/DECISIONS.md
