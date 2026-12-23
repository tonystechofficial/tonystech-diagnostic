import { describe, expect, it } from "vitest";
import { locateQuote, parseModelJson, sanitizeDrafts, toWeekly } from "./extract";

describe("toWeekly", () => {
  it("converts a frequency to times per working week (5 days, 47 weeks a year)", () => {
    expect(toWeekly(1, "day")).toBe(5);
    expect(toWeekly(3, "week")).toBe(3);
    expect(toWeekly(2, "month")).toBeCloseTo(24 / 47, 6);
    expect(toWeekly(47, "year")).toBe(1);
  });
});

describe("locateQuote", () => {
  const text =
    "Le lundi, je passe deux heures à relancer les adhérents qui n’ont pas payé.\nEnsuite   je recopie les inscriptions.";

  it("finds a quote despite a different apostrophe, and returns the exact source range", () => {
    const r = locateQuote(text, "relancer les adhérents qui n'ont pas payé");
    expect(r).not.toBeNull();
    expect(text.slice(r![0], r![1])).toBe("relancer les adhérents qui n’ont pas payé");
  });

  it("ignores case, extra spaces, accents and surrounding quotation marks", () => {
    const r = locateQuote(text, "« ENSUITE je recopie les inscriptions »");
    expect(text.slice(r![0], r![1])).toBe("Ensuite   je recopie les inscriptions");
    const s = locateQuote(text, "relancer les adherents");
    expect(text.slice(s![0], s![1])).toBe("relancer les adhérents");
  });

  it("returns null when the quote is empty or not in the text", () => {
    expect(locateQuote(text, "")).toBeNull();
    expect(locateQuote(text, "je fais la comptabilité")).toBeNull();
  });
});

describe("sanitizeDrafts", () => {
  const text =
    "Chaque lundi je passe deux heures à relancer les adhérents qui n'ont pas payé. Tous les soirs je réponds aux e-mails des parents, une demi-heure.";

  it("keeps well-formed tasks and takes the quote from the source text", () => {
    const raw = {
      tasks: [
        { label: "  Relances des cotisations impayées ", quote: "relancer les adhérents qui n’ont pas payé", count: 1, per: "week", minutes: 120, people: 1, guessed: false, nature: "copy", stability: "stable" },
        { label: "Réponses aux e-mails des parents", quote: "je réponds aux e-mails des parents", count: 1, per: "day", minutes: 30, people: 1, guessed: false, nature: "text", stability: "partial" },
      ],
    };
    expect(sanitizeDrafts(raw, text)).toEqual([
      { name: "Relances des cotisations impayées", quote: "relancer les adhérents qui n'ont pas payé", count: 1, per: "week", people: 1, minutesEach: 120, nature: "copy", stability: "stable", guessed: false },
      { name: "Réponses aux e-mails des parents", quote: "je réponds aux e-mails des parents", count: 1, per: "day", people: 1, minutesEach: 30, nature: "text", stability: "partial", guessed: false },
    ]);
  });

  it("returns an empty list for anything that is not a task list", () => {
    expect(sanitizeDrafts(null, text)).toEqual([]);
    expect(sanitizeDrafts("{}", text)).toEqual([]);
    expect(sanitizeDrafts({ tasks: "x" }, text)).toEqual([]);
  });

  it("repairs out-of-range or unknown values, and flags them as guessed", () => {
    const raw = {
      tasks: [
        { label: "Devis", quote: "absent du texte", count: "3", per: "fortnight", minutes: 5000, people: 0, guessed: "yes", nature: "magic", stability: "?" },
        { label: "Planning", per: "week", nature: "tool", stability: "stable", guessed: false },
        { label: "Factures", quote: "", count: 2, per: "week", minutes: 0, people: 1, guessed: false, nature: "copy", stability: "stable" },
      ],
    };
    expect(sanitizeDrafts(raw, text)).toEqual([
      { name: "Devis", quote: "", count: 3, per: "week", people: 1, minutesEach: 480, nature: "specific", stability: "partial", guessed: true },
      { name: "Planning", quote: "", count: 1, per: "week", people: 1, minutesEach: 15, nature: "tool", stability: "stable", guessed: true },
      { name: "Factures", quote: "", count: 2, per: "week", people: 1, minutesEach: 15, nature: "copy", stability: "stable", guessed: true },
    ]);
  });

  it("drops empty or never-occurring tasks, duplicates, and keeps at most 8", () => {
    const base = { quote: "", per: "week", minutes: 10, people: 1, guessed: false, nature: "copy", stability: "stable" };
    const raw = {
      tasks: [
        { ...base, label: "", count: 2 },
        { ...base, label: "Saisie", count: 0 },
        { ...base, label: "Relances clients", count: 2 },
        { ...base, label: "relances CLIENTS", count: 5 },
        ...Array.from({ length: 10 }, (_, i) => ({ ...base, label: `Tâche ${i}`, count: 1 })),
      ],
    };
    const out = sanitizeDrafts(raw, text);
    expect(out).toHaveLength(8);
    expect(out[0]).toMatchObject({ name: "Relances clients", count: 2 });
    expect(out.map((d) => d.name)).not.toContain("relances CLIENTS");
  });

  it("caps label length at 80 characters", () => {
    const raw = { tasks: [{ label: "x".repeat(200), quote: "", count: 1, per: "week", minutes: 10, people: 1, guessed: false, nature: "copy", stability: "stable" }] };
    expect(sanitizeDrafts(raw, text)[0].name).toHaveLength(80);
  });
});

describe("parseModelJson", () => {
  it("reads the JSON object whether the model wraps it in a code fence or a sentence", () => {
    expect(parseModelJson('{"tasks":[]}')).toEqual({ tasks: [] });
    expect(parseModelJson('```json\n{"tasks": [{"label": "A"}]}\n```')).toEqual({ tasks: [{ label: "A" }] });
    expect(parseModelJson('Voici les tâches : {"tasks": []} Bonne journée.')).toEqual({ tasks: [] });
    expect(parseModelJson({ tasks: [] })).toEqual({ tasks: [] });
  });

  it("returns null when there is no readable object", () => {
    expect(parseModelJson("Je ne peux pas répondre.")).toBeNull();
    expect(parseModelJson('{"tasks": [')).toBeNull();
    expect(parseModelJson(undefined)).toBeNull();
  });
});
