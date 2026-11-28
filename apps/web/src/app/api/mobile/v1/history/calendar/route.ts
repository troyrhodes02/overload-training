import { apiJson } from "@/lib/api/mobile/errors";
import { mobileRoute } from "@/lib/api/mobile/pipeline";
import { readHistoryMonth } from "@/lib/api/mobile/workouts";

/**
 * GET /api/mobile/v1/history/calendar?month=YYYY-MM (Pitch 26 spec §8): one
 * month of History from the web's getHistoryMonth — the History weeks that
 * touch the month, flattened by date. With no `month` (or one it can't use)
 * it answers this month; a month outside the account's history is clamped
 * to it, as `?week=` is. Read-only and Free.
 *
 * The static `calendar` segment takes precedence over `[loggedSessionId]`;
 * "calendar" was never a workout id (not a UUID: already a 404), so no
 * existing request changes meaning.
 */
export const GET = mobileRoute(async ({ account, request }) => {
  const month = new URL(request.url).searchParams.get("month");
  return apiJson(await readHistoryMonth(account, month));
});
