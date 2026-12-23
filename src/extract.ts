// Shared by the Worker and the page: the checks on what the AI returns.
// The model only reads the story. Every figure it gives is checked here,
// and every conversion (per month, per day, several people) is done in code.
import { WORK_DAYS_PER_WEEK, WORK_WEEKS_PER_YEAR, type Nature, type Stability } from "./engine";

export type Per = "day" | "week" | "month" | "year";

export interface Draft {
  name: string;
  /** Exact excerpt of the visitor's text, "" when the model's quote is not in it. */
  quote: string;
  count: number;
  per: Per;
  people: number;
  minutesEach: number;
  nature: Nature;
  stability: Stability;
  /** True when the text gave no frequency or duration and the figures are estimates. */
  guessed: boolean;
}

export const MIN_TEXT = 20;
export const MAX_TEXT = 3000;
export const MAX_TASKS = 8;

const NATURES: readonly Nature[] = ["tool", "copy", "text", "specific"];
const STABILITIES: readonly Stability[] = ["stable", "partial", "unstable"];
const PERS: readonly Per[] = ["day", "week", "month", "year"];

/** Times per working week (5 days, 47 weeks a year). */
export function toWeekly(count: number, per: Per): number {
  switch (per) {
    case "day":
      return count * WORK_DAYS_PER_WEEK;
    case "week":
      return count;
    case "month":
      return (count * 12) / WORK_WEEKS_PER_YEAR;
    case "year":
      return count / WORK_WEEKS_PER_YEAR;
  }
}

// One source character → zero or one comparable character: lower case, no accent,
// one kind of apostrophe, any space as " ". Keeps a map back to the source index.
function fold(ch: string): string {
  if (/\s/.test(ch)) return " ";
  if ("’‘ʼ`".includes(ch)) return "'";
  const base = ch.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return base.length <= 1 ? base : base[0];
}

function foldWithMap(s: string): { out: string; map: number[] } {
  let out = "";
  const map: number[] = [];
  for (let i = 0; i < s.length; i++) {
    const f = fold(s[i]);
    if (!f || (f === " " && (out === "" || out.endsWith(" ")))) continue;
    out += f;
    map.push(i);
  }
  return { out, map };
}

/** Comparable form of a text: lower case, no accent, single spaces. */
export const normalizeText = (s: string) => foldWithMap(s).out.trim();

const QUOTE_EDGES = /^[\s«»"“”'‘’.,;:!?…-]+|[\s«»"“”'‘’.,;:!?…-]+$/g;

/** Where the model's quote sits in the visitor's text, as [start, end), or null. */
export function locateQuote(text: string, quote: string): [number, number] | null {
  const q = normalizeText(quote.replace(QUOTE_EDGES, ""));
  if (q.length < 3) return null;
  const { out, map } = foldWithMap(text);
  const at = out.indexOf(q);
  return at < 0 ? null : [map[at], map[at + q.length - 1] + 1];
}

const tryParse = (s: string): unknown => {
  try {
    return JSON.parse(s);
  } catch {
    return undefined;
  }
};
const isObject = (v: unknown): v is object => typeof v === "object" && v !== null;

/** The model's answer as an object: plain JSON, or JSON inside a code fence or a sentence. */
export function parseModelJson(s: unknown): unknown {
  if (isObject(s)) return s;
  if (typeof s !== "string") return null;
  const direct = tryParse(s.trim());
  if (isObject(direct)) return direct;
  const a = s.indexOf("{");
  const b = s.lastIndexOf("}");
  const inner = a >= 0 && b > a ? tryParse(s.slice(a, b + 1)) : undefined;
  return isObject(inner) ? inner : null;
}

const pick = <T extends string>(v: unknown, allowed: readonly T[]): T | undefined =>
  allowed.includes(v as T) ? (v as T) : undefined;

const finite = (v: unknown): number | undefined => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
};

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** Turns whatever the model returned into at most 8 valid tasks. Never throws. */
export function sanitizeDrafts(raw: unknown, text: string): Draft[] {
  if (typeof raw !== "object" || raw === null) return [];
  const list = (raw as { tasks?: unknown }).tasks;
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const out: Draft[] = [];
  for (const item of list) {
    if (out.length >= MAX_TASKS) break;
    if (typeof item !== "object" || item === null) continue;
    const t = item as Record<string, unknown>;
    const name = typeof t.label === "string" ? t.label.trim().replace(/\s+/g, " ").slice(0, 80) : "";
    const key = normalizeText(name);
    const count = finite(t.count);
    if (!name || seen.has(key) || (count !== undefined && count <= 0)) continue;
    seen.add(key);
    const per = pick(t.per, PERS);
    const m = finite(t.minutes);
    const minutes = m !== undefined && m > 0 ? m : undefined; // 0 min is a missing duration
    const range = typeof t.quote === "string" ? locateQuote(text, t.quote) : null;
    out.push({
      name,
      quote: range ? text.slice(range[0], range[1]) : "",
      count: clamp(count ?? 1, 0.1, 200),
      per: per ?? "week",
      people: clamp(Math.round(finite(t.people) ?? 1), 1, 50),
      minutesEach: clamp(Math.round(minutes ?? 15), 1, 480),
      nature: pick(t.nature, NATURES) ?? "specific",
      stability: pick(t.stability, STABILITIES) ?? "partial",
      guessed: t.guessed !== false || count === undefined || minutes === undefined || !per,
    });
  }
  return out;
}
