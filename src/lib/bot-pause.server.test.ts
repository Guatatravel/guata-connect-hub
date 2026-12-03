import { describe, expect, test } from "bun:test";
import { currentServicePeriodBounds, serviceFreeTier } from "@/lib/bot-pause.server";

describe("bot-pause", () => {
  test("free tier 1000", () => {
    expect(serviceFreeTier()).toBe(1000);
  });

  test("period bounds are ISO strings", () => {
    const { startIso, endIso } = currentServicePeriodBounds(new Date("2026-11-26T12:00:00Z"));
    expect(startIso).toContain("2026-11");
    expect(endIso > startIso).toBe(true);
  });
});

test("panel counter resets at midnight Cuiaba on the first, including year rollover", () => {
  expect(currentServicePeriodBounds(new Date("2026-12-31T23:00:00Z"))).toEqual({ startIso: "2026-12-01T04:00:00.000Z", endIso: "2027-01-01T04:00:00.000Z" });
  expect(currentServicePeriodBounds(new Date("2027-01-01T03:59:59Z")).startIso).toBe("2026-12-01T04:00:00.000Z");
  expect(currentServicePeriodBounds(new Date("2027-01-01T04:00:00Z")).startIso).toBe("2027-01-01T04:00:00.000Z");
});
