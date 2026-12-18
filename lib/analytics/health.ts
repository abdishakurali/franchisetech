const MAX_SILENCE_MS = 24 * 60 * 60 * 1000;

export type AnalyticsHealthState = "healthy" | "idle" | "alert";

export function shouldRecordAnalyticsDelivery(event: string): boolean {
  return event !== "analytics_health_check";
}

export function shouldSendAnalyticsAlert(
  previousError: string | null | undefined,
  state: AnalyticsHealthState,
): boolean {
  return state === "alert" && previousError !== "no_production_events_24h";
}

/** Start of the silence window the cron checks for business activity. */
export function analyticsSilenceWindowStart(now: Date = new Date()): Date {
  return new Date(now.getTime() - MAX_SILENCE_MS);
}

/**
 * healthy: a server-side PostHog event was delivered in the last 24 hours.
 * idle:    nothing was delivered, but nothing happened that should have sent
 *          an event (no sale, no signup). With one or two cafés this is a
 *          normal quiet day, not a broken pipeline.
 * alert:   nothing was delivered although sales or signups happened, or the
 *          activity check itself failed (activityCount null).
 */
export function analyticsHealthState(input: {
  lastSuccessAt: string | null;
  now?: Date;
  /** Sales + new organisations in the last 24h; null if the count failed. Omit to skip the check. */
  activityCount?: number | null;
}): AnalyticsHealthState {
  const now = input.now ?? new Date();
  if (input.lastSuccessAt) {
    const age = now.getTime() - new Date(input.lastSuccessAt).getTime();
    if (age <= MAX_SILENCE_MS) return "healthy";
  }
  if (input.activityCount === 0) return "idle";
  return "alert";
}
