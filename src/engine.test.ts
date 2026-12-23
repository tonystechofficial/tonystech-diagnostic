import { describe, it, expect } from "vitest";
import { analyseTask, buildEstimate, type TaskInput } from "./engine";

const base: TaskInput = {
  name: "Inscriptions",
  timesPerWeek: 30,
  minutesEach: 10,
  hourlyCost: 30,
  nature: "copy",
  stability: "stable",
  errorCostPerMonth: 0,
};

describe("analyseTask", () => {
  it("classifies by nature of the work", () => {
    expect(analyseTask({ ...base, nature: "tool" }).solution).toBe("tool");
    expect(analyseTask({ ...base, nature: "copy" }).solution).toBe("automation");
    expect(analyseTask({ ...base, nature: "text" }).solution).toBe("ai");
    expect(analyseTask({ ...base, nature: "specific" }).solution).toBe("custom");
  });

  it("computes hours spent and saved per week", () => {
    const r = analyseTask(base); // 5 h/week, automation saves 85 %
    expect(r.hoursPerWeek).toBeCloseTo(5);
    expect(r.hoursSavedPerWeek).toBeCloseTo(4.25);
  });

  it("saves less when the process is not stable", () => {
    const partial = analyseTask({ ...base, stability: "partial" });
    const unstable = analyseTask({ ...base, stability: "unstable" });
    expect(partial.hoursSavedPerWeek).toBeCloseTo(4.25 * 0.6);
    expect(unstable.hoursSavedPerWeek).toBeCloseTo(4.25 * 0.3);
  });

  it("values the yearly gain in time and avoided errors", () => {
    const r = analyseTask({ ...base, errorCostPerMonth: 100 });
    // 4.25 h × 47 weeks × 30 € + 100 € × 12 × 0.85
    expect(r.hoursSavedPerYear).toBeCloseTo(199.75);
    expect(r.euroGainPerYear).toBeCloseTo(199.75 * 30 + 1020);
  });

  it("prices the setup by solution, capped", () => {
    expect(analyseTask({ ...base, nature: "tool" }).setupPrice).toBe(750);
    // automation: 1500 + 300 per weekly hour saved, rounded to 50
    expect(analyseTask(base).setupPrice).toBe(2800);
    const huge = analyseTask({ ...base, timesPerWeek: 500 });
    expect(huge.setupPrice).toBe(5000);
  });

  it("gives a payback period in months", () => {
    const r = analyseTask(base);
    const monthlyNet = r.euroGainPerYear / 12 - r.monthlyFee;
    expect(r.paybackMonths).toBeCloseTo(r.setupPrice / monthlyNet);
  });

  it("does not recommend a task that is not worth it", () => {
    const small = analyseTask({ ...base, timesPerWeek: 2, minutesEach: 10 });
    expect(small.recommended).toBe(false);
    expect(analyseTask(base).recommended).toBe(true);
  });
});

describe("recommendation", () => {
  it("never recommends a solution whose monthly fee eats the whole gain", () => {
    // 2 h/week, partly stable: 1.02 h saved/week = 1 438 €/year = 120 €/month, below the 150 € fee.
    const r = analyseTask({ ...base, timesPerWeek: 1, minutesEach: 120, stability: "partial" });
    expect(r.hoursSavedPerWeek).toBeGreaterThan(1);
    expect(r.paybackMonths).toBe(Infinity);
    expect(r.recommended).toBe(false);
  });

  it("does not recommend a time saver that would take years to pay back", () => {
    // 5 payment reminders of 20 min a week: 1.42 h saved/week, but 150 €/month of upkeep leaves 16 €/month: 118 months.
    const r = analyseTask({ ...base, timesPerWeek: 5, minutesEach: 20 });
    expect(r.hoursSavedPerWeek).toBeGreaterThan(1);
    expect(r.paybackMonths).toBeGreaterThan(24);
    expect(r.recommended).toBe(false);
  });
});

describe("buildEstimate", () => {
  it("sums recommended tasks only and ranks them by gain", () => {
    const e = buildEstimate([
      { ...base, name: "petite", timesPerWeek: 2 },
      { ...base, name: "moyenne" },
      { ...base, name: "grosse", timesPerWeek: 60 },
    ]);
    expect(e.lines.map((l) => l.name)).toEqual(["grosse", "moyenne"]);
    expect(e.skipped.map((l) => l.name)).toEqual(["petite"]);
    const sum = e.lines.reduce((s, l) => s + l.setupPrice, 0);
    expect(e.totalSetup).toBe(sum);
    expect(e.hoursSavedPerWeek).toBeCloseTo(
      e.lines.reduce((s, l) => s + l.hoursSavedPerWeek, 0),
    );
    expect(e.workDaysSavedPerYear).toBeCloseTo(
      e.lines.reduce((s, l) => s + l.hoursSavedPerYear, 0) / 7,
    );
  });
});
