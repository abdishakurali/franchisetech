import { describe, expect, it } from "vitest";
import { analyticsHealthState, shouldRecordAnalyticsDelivery, shouldSendAnalyticsAlert } from "@/lib/analytics/health";

describe("analyticsHealthState", () => {
  it("alerts after 24 hours without a successful delivery", () => {
    expect(analyticsHealthState({
      lastSuccessAt: "2026-10-19T12:00:00.000Z",
      now: new Date("2026-10-21T12:01:00.000Z"),
    })).toBe("alert");
  });

  it("stays healthy when a delivery succeeded within 24 hours", () => {
    expect(analyticsHealthState({
      lastSuccessAt: "2026-10-21T11:00:00.000Z",
      now: new Date("2026-10-21T12:01:00.000Z"),
    })).toBe("healthy");
  });
});

describe("shouldSendAnalyticsAlert", () => {
  it("alerts once when production analytics first becomes silent", () => {
    expect(shouldSendAnalyticsAlert(null, "alert")).toBe(true);
    expect(shouldSendAnalyticsAlert("no_production_events_24h", "alert")).toBe(false);
  });
});

describe("shouldRecordAnalyticsDelivery", () => {
  it("records real production events", () => {
    expect(shouldRecordAnalyticsDelivery("first_sale_recorded")).toBe(true);
  });

  it("does not let the synthetic health check mark itself healthy", () => {
    expect(shouldRecordAnalyticsDelivery("analytics_health_check")).toBe(false);
  });
});

describe("analyticsHealthState with business activity", () => {
  const now = new Date("2026-12-17T03:30:00.000Z");
  const stale = "2026-12-15T13:53:58.000Z";

  it("is idle, not alerting, on a quiet day with no sales or signups", () => {
    expect(analyticsHealthState({ lastSuccessAt: stale, now, activityCount: 0 })).toBe("idle");
    expect(analyticsHealthState({ lastSuccessAt: null, now, activityCount: 0 })).toBe("idle");
  });

  it("alerts when sales happened but no event was delivered", () => {
    expect(analyticsHealthState({ lastSuccessAt: stale, now, activityCount: 3 })).toBe("alert");
  });

  it("alerts when the activity check failed", () => {
    expect(analyticsHealthState({ lastSuccessAt: stale, now, activityCount: null })).toBe("alert");
  });

  it("stays healthy after a recent delivery whatever the activity", () => {
    expect(analyticsHealthState({ lastSuccessAt: "2026-12-16T20:00:00.000Z", now, activityCount: 0 })).toBe("healthy");
  });

  it("never emails for an idle day", () => {
    expect(shouldSendAnalyticsAlert(null, "idle")).toBe(false);
  });
});
