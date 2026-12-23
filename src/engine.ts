// Domain logic: classify each task, estimate the gain, price the solution.
// All rates and prices are Tony's working assumptions (see docs/DECISIONS.md).

export type Nature = "tool" | "copy" | "text" | "specific";
export type Stability = "stable" | "partial" | "unstable";
export type Solution = "tool" | "automation" | "ai" | "custom";

export interface TaskInput {
  name: string;
  timesPerWeek: number;
  minutesEach: number;
  hourlyCost: number;
  nature: Nature;
  stability: Stability;
  errorCostPerMonth: number;
}

export interface TaskResult extends TaskInput {
  solution: Solution;
  hoursPerWeek: number;
  hoursSavedPerWeek: number;
  hoursSavedPerYear: number;
  euroGainPerYear: number;
  setupPrice: number;
  monthlyFee: number;
  paybackMonths: number;
  recommended: boolean;
}

export const WORK_WEEKS_PER_YEAR = 47;
export const WORK_DAYS_PER_WEEK = 5;
export const HOURS_PER_WORK_DAY = 7;

const SOLUTION_BY_NATURE: Record<Nature, Solution> = {
  tool: "tool",
  copy: "automation",
  text: "ai",
  specific: "custom",
};

/** Share of the task's time the solution removes. */
export const SAVING_RATE: Record<Solution, number> = {
  tool: 0.8,
  automation: 0.85,
  ai: 0.6,
  custom: 0.7,
};

const STABILITY_FACTOR: Record<Stability, number> = {
  stable: 1,
  partial: 0.6,
  unstable: 0.3,
};

/** Setup price: base + per weekly hour saved, capped. Monthly fee for upkeep.
 *  Built on a 500 € day rate (TJM): half goes to URSSAF/taxes, ~12 billable
 *  days a month leave ~3 000 € net. Tool 1.5 d, automation 3-10 d, AI 4-16 d. */
export const PRICING: Record<
  Solution,
  { base: number; perWeeklyHour: number; cap: number; monthly: number }
> = {
  tool: { base: 750, perWeeklyHour: 0, cap: 750, monthly: 0 },
  automation: { base: 1500, perWeeklyHour: 300, cap: 5000, monthly: 150 },
  ai: { base: 2000, perWeeklyHour: 400, cap: 8000, monthly: 250 },
  custom: { base: 4000, perWeeklyHour: 500, cap: 15000, monthly: 300 },
};

/** Longest payback quoted, even for a task that saves a lot of time. */
export const MAX_PAYBACK_MONTHS = 24;

const roundTo = (n: number, step: number) => Math.round(n / step) * step;

export function analyseTask(t: TaskInput): TaskResult {
  const solution = SOLUTION_BY_NATURE[t.nature];
  const rate = SAVING_RATE[solution] * STABILITY_FACTOR[t.stability];
  const hoursPerWeek = (t.timesPerWeek * t.minutesEach) / 60;
  const hoursSavedPerWeek = hoursPerWeek * rate;
  const hoursSavedPerYear = hoursSavedPerWeek * WORK_WEEKS_PER_YEAR;
  const euroGainPerYear =
    hoursSavedPerYear * t.hourlyCost + t.errorCostPerMonth * 12 * rate;

  const p = PRICING[solution];
  const setupPrice = Math.min(
    p.cap,
    roundTo(p.base + p.perWeeklyHour * hoursSavedPerWeek, 50),
  );
  const monthlyNet = euroGainPerYear / 12 - p.monthly;
  const paybackMonths = monthlyNet > 0 ? setupPrice / monthlyNet : Infinity;
  // Worth it: pays back within a year, or saves 1 h a week and pays back within two years.
  const recommended =
    paybackMonths <= 12 || (hoursSavedPerWeek >= 1 && paybackMonths <= MAX_PAYBACK_MONTHS);

  return {
    ...t,
    solution,
    hoursPerWeek,
    hoursSavedPerWeek,
    hoursSavedPerYear,
    euroGainPerYear,
    setupPrice,
    monthlyFee: p.monthly,
    paybackMonths,
    recommended,
  };
}

export interface Estimate {
  lines: TaskResult[];
  skipped: TaskResult[];
  totalSetup: number;
  totalMonthly: number;
  hoursSavedPerWeek: number;
  hoursSavedPerYear: number;
  workDaysSavedPerYear: number;
  euroGainPerYear: number;
  paybackMonths: number;
}

export function buildEstimate(tasks: TaskInput[]): Estimate {
  const all = tasks.map(analyseTask);
  const lines = all
    .filter((r) => r.recommended)
    .sort((a, b) => b.euroGainPerYear - a.euroGainPerYear);
  const skipped = all.filter((r) => !r.recommended);
  const sum = (f: (r: TaskResult) => number) =>
    lines.reduce((s, r) => s + f(r), 0);
  const totalSetup = sum((r) => r.setupPrice);
  const totalMonthly = sum((r) => r.monthlyFee);
  const hoursSavedPerYear = sum((r) => r.hoursSavedPerYear);
  const euroGainPerYear = sum((r) => r.euroGainPerYear);
  const monthlyNet = euroGainPerYear / 12 - totalMonthly;
  return {
    lines,
    skipped,
    totalSetup,
    totalMonthly,
    hoursSavedPerWeek: sum((r) => r.hoursSavedPerWeek),
    hoursSavedPerYear,
    workDaysSavedPerYear: hoursSavedPerYear / HOURS_PER_WORK_DAY,
    euroGainPerYear,
    paybackMonths: monthlyNet > 0 ? totalSetup / monthlyNet : Infinity,
  };
}
