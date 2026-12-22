# Decisions

## 2026-12-22 — Pricing and saving assumptions
- **Context:** the site must price solutions without a call.
- **Decision:** one solution per task from its nature (tool / automation / AI / custom); saving rates 80/85/60/70 %, ×0.6 or ×0.3 if the process varies; setup = base + per weekly hour saved, capped (750; 1500+300 ≤5000; 2000+400 ≤8000; 4000+500 ≤15000), monthly 0/150/250/300; 47 work weeks; a task is quoted only if it saves ≥1 h/week or pays back within 12 months.
- **Why:** ranges from the 2026-12 market study (prospection/campagne-2026-12/etude-marche.md).
- **Rejected:** a single flat audit price.
- **Undo:** change the constants in src/engine.ts and the tests.
- Output is an "estimation indicative", the formal devis follows the free 20-min call.
