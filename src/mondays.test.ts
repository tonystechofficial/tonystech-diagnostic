import { describe, expect, it } from "vitest";
import { formatTime, parseTime, twoMondays } from "./mondays";

describe("parseTime / formatTime", () => {
  it("reads and writes 24-hour times", () => {
    expect(parseTime("19:00")).toBe(1140);
    expect(parseTime("07:45")).toBe(465);
    expect(parseTime("25:00")).toBeNull();
    expect(parseTime("")).toBeNull();
    expect(formatTime(1030)).toBe("17:10");
    expect(formatTime(545)).toBe("09:05");
  });
});

describe("twoMondays", () => {
  it("spreads the weekly time over 5 days and moves the leaving time earlier, to the nearest 5 minutes", () => {
    expect(twoMondays(10, 9, 1140)).toEqual({ lostPerDay: 2, savedPerDay: 1.8, leaveNow: 1140, leaveWith: 1030 });
  });

  it("changes nothing when nothing is saved", () => {
    expect(twoMondays(0, 0, 1140).leaveWith).toBe(1140);
  });

  it("never leaves before the day starts, nor later than today", () => {
    expect(twoMondays(60, 60, 1080).leaveWith).toBe(540);
    expect(twoMondays(5, 5, 480).leaveWith).toBe(480);
  });
});
