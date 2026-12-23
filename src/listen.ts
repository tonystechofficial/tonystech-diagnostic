// Rules for the listening box: when to ask the AI again, and how its new answer
// merges with the cards on screen without losing what the visitor changed.
import type { TaskInput } from "./engine";
import { normalizeText, toWeekly, type Draft } from "./extract";

export interface Card extends Draft {
  id: string;
  hourlyCost: number;
  errorCostPerMonth: number;
  /** Created or edited by the visitor: a new analysis never changes or removes it. */
  manual: boolean;
}

export const DEFAULT_HOURLY_COST = 30;
export const MIN_STORY = 40;
const BIG_CHANGE = 25;

/** Ask again once a sentence is finished or the text changed a lot, never for the same text. */
export function shouldAnalyze(text: string, last: string): boolean {
  const t = text.trim();
  const l = last.trim();
  if (t.length < MIN_STORY || t === l) return false;
  if (!l || Math.abs(t.length - l.length) >= BIG_CHANGE) return true;
  return /[.!?…]$/.test(t) || /\n\s*$/.test(text);
}

/** Same task: same name, or one quote contains the other. */
export function sameTask(a: Pick<Draft, "name" | "quote">, b: Pick<Draft, "name" | "quote">): boolean {
  if (normalizeText(a.name) === normalizeText(b.name)) return true;
  const qa = normalizeText(a.quote);
  const qb = normalizeText(b.quote);
  return !!qa && !!qb && (qa.includes(qb) || qb.includes(qa));
}

/** Keeps the visitor's cards and the order on screen; updates, adds or drops the AI's. */
export function mergeCards(current: Card[], incoming: Draft[], dismissed: Draft[], newId: () => string): Card[] {
  const fresh = incoming.filter((d) => !dismissed.some((x) => sameTask(x, d)));
  const used = new Set<Draft>(fresh.filter((d) => current.some((c) => c.manual && sameTask(c, d))));
  const kept: Card[] = [];
  for (const c of current) {
    if (c.manual) {
      kept.push(c);
      continue;
    }
    const match = fresh.find((d) => !used.has(d) && sameTask(c, d));
    if (match) {
      used.add(match);
      kept.push({ ...c, ...match });
    }
  }
  const added = fresh
    .filter((d) => !used.has(d))
    .map((d) => ({ ...d, id: newId(), hourlyCost: DEFAULT_HOURLY_COST, errorCostPerMonth: 0, manual: false }));
  return [...kept, ...added];
}

/** Counts in the estimate only with numbers the story gave or the visitor set or confirmed:
 *  an hour the AI had to guess is shown on the card, never priced. */
export const isPriced = (c: Card): boolean => c.manual || !c.guessed;

export const toTaskInput = (c: Card): TaskInput => ({
  name: c.name,
  timesPerWeek: toWeekly(c.count, c.per) * c.people,
  minutesEach: c.minutesEach,
  hourlyCost: c.hourlyCost,
  nature: c.nature,
  stability: c.stability,
  errorCostPerMonth: c.errorCostPerMonth,
});
