import { describe, expect, it } from "vitest";
import type { Draft } from "./extract";
import { isPriced, mergeCards, shouldAnalyze, toTaskInput, type Card } from "./listen";

describe("shouldAnalyze", () => {
  const story = "Le lundi je relance les adhérents qui n'ont pas payé leur cotisation.";

  it("waits for a story long enough to mean something", () => {
    expect(shouldAnalyze("Trop court.", "")).toBe(false);
    expect(shouldAnalyze(story, "")).toBe(true);
  });

  it("does not re-analyse the same text", () => {
    expect(shouldAnalyze(story, story)).toBe(false);
    expect(shouldAnalyze(story + "   ", story)).toBe(false);
  });

  it("re-analyses after a finished sentence or a large change", () => {
    expect(shouldAnalyze(story + " Ensuite", story)).toBe(false);
    expect(shouldAnalyze(story + " Et le planning.", story)).toBe(true);
    expect(shouldAnalyze(story + " Ensuite je fais le planning des", story)).toBe(true);
    expect(shouldAnalyze("Le lundi je relance les adhérents qui n'ont pas payé.", story + " Puis le planning du club, les convocations")).toBe(true);
  });
});

const draft = (name: string, quote = "", minutesEach = 10): Draft => ({
  name,
  quote,
  count: 2,
  per: "week",
  people: 1,
  minutesEach,
  nature: "copy",
  stability: "stable",
  guessed: false,
});
const card = (id: string, d: Draft, manual = false): Card => ({ ...d, id, hourlyCost: 30, errorCostPerMonth: 0, manual });

describe("mergeCards", () => {
  it("keeps the visitor's cards, updates matched ones in place, adds new ones, drops stale ones", () => {
    const current = [
      card("a", draft("Relances cotisations", "", 20), true),
      card("b", draft("Réponses aux e-mails", "je réponds aux e-mails")),
      card("c", draft("Ancienne tâche")),
    ];
    const incoming = [
      draft("Saisie des inscriptions", "je recopie les inscriptions"),
      draft("relances cotisations"),
      draft("Réponses aux mails", "je réponds aux e-mails des parents", 30),
      draft("Planning"),
    ];
    let n = 0;
    const out = mergeCards(current, incoming, [draft("Planning")], () => `new${++n}`);
    expect(out.map((c) => c.id)).toEqual(["a", "b", "new1"]);
    expect(out[0]).toMatchObject({ minutesEach: 20, manual: true });
    expect(out[1]).toMatchObject({ name: "Réponses aux mails", minutesEach: 30, manual: false });
    expect(out[2]).toMatchObject({ name: "Saisie des inscriptions", hourlyCost: 30, errorCostPerMonth: 0, manual: false });
  });
});

describe("toTaskInput", () => {
  it("turns a card into an engine task, counting every person who does it", () => {
    const c = card("x", { ...draft("Relances", "", 15), count: 1, per: "day", people: 2 });
    expect(toTaskInput(c)).toEqual({ name: "Relances", timesPerWeek: 10, minutesEach: 15, hourlyCost: 30, nature: "copy", stability: "stable", errorCostPerMonth: 0 });
  });
});

describe("isPriced", () => {
  it("prices numbers from the story or from the visitor, never an AI guess", () => {
    expect(isPriced(card("s", draft("Relances des paiements", "je relance les paiements")))).toBe(true);
    expect(isPriced(card("g", { ...draft("Comptabilité et finance"), guessed: true }))).toBe(false);
    expect(isPriced(card("c", { ...draft("Facturation"), guessed: true }, true))).toBe(true);
  });
});
