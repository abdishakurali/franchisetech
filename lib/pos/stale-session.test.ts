import { describe, expect, it } from "vitest";
import { currentBusinessDayStartUtc, isSessionFromEarlierBusinessDay } from "./stale-session";

describe("currentBusinessDayStartUtc", () => {
  it("is today 04:00 Romania time after the cutoff (winter, UTC+2)", () => {
    // 5 Dec 2026 12:00 Bucharest = 10:00 UTC
    expect(currentBusinessDayStartUtc(new Date("2026-12-05T10:00:00Z")).toISOString()).toBe("2026-12-05T02:00:00.000Z");
  });

  it("is yesterday 04:00 before the cutoff (late-night sales stay on the evening's day)", () => {
    // 5 Dec 2026 01:30 Bucharest = 4 Dec 23:30 UTC
    expect(currentBusinessDayStartUtc(new Date("2026-12-04T23:30:00Z")).toISOString()).toBe("2026-12-04T02:00:00.000Z");
  });

  it("honours a custom cutoff and summer time (UTC+3)", () => {
    // 1 Jul 2026 07:00 Bucharest = 04:00 UTC, cutoff 06:00 -> 03:00 UTC
    expect(currentBusinessDayStartUtc(new Date("2026-07-01T04:00:00Z"), "06:00:00").toISOString()).toBe("2026-07-01T03:00:00.000Z");
  });
});

describe("isSessionFromEarlierBusinessDay", () => {
  // The real case: session opened 3 Dec 08:39 UTC, Z report 3 Dec 20:23 UTC, never closed.
  const opened = "2026-12-03T08:39:17.528744+00:00";

  it("is false on the same business day, including after midnight before the cutoff", () => {
    expect(isSessionFromEarlierBusinessDay(opened, new Date("2026-12-03T20:23:00Z"))).toBe(false);
    expect(isSessionFromEarlierBusinessDay(opened, new Date("2026-12-04T01:00:00Z"))).toBe(false); // 03:00 Bucharest
  });

  it("is true from the next business day's cutoff", () => {
    expect(isSessionFromEarlierBusinessDay(opened, new Date("2026-12-04T02:00:00Z"))).toBe(true); // 04:00 Bucharest
    expect(isSessionFromEarlierBusinessDay(opened, new Date("2026-12-05T10:00:00Z"))).toBe(true);
  });

  it("is false for missing or invalid timestamps", () => {
    expect(isSessionFromEarlierBusinessDay(null, new Date())).toBe(false);
    expect(isSessionFromEarlierBusinessDay("not a date", new Date())).toBe(false);
  });
});
