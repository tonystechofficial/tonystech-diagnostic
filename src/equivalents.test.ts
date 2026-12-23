import { describe, it, expect } from "vitest";
import { equivalents } from "./equivalents";

describe("equivalents", () => {
  it("turns yearly hours into things people can picture", () => {
    const e = equivalents(420); // 9 h/week × ~47 weeks
    expect(e.find((x) => x.id === "days")!.value).toBe(60); // 420 / 7
    expect(e.find((x) => x.id === "holidays")!.value).toBe(12); // 420 / 35 weeks
    expect(e.find((x) => x.id === "fulltime")!.value).toBe(26); // 420 / 1607 h, in %
    expect(e.find((x) => x.id === "evenings")!.value).toBe(140); // 3-hour evenings
  });

  it("drops equivalents that would round to zero", () => {
    const e = equivalents(20);
    expect(e.map((x) => x.id)).not.toContain("holidays");
    expect(e.map((x) => x.id)).toContain("days");
  });

  it("returns nothing for no time saved", () => {
    expect(equivalents(0)).toEqual([]);
  });
});
