import { useQueryClient } from "@tanstack/react-query";
import type { TodayDto } from "@overload/shared/contracts/views";
import { todayIso } from "@overload/shared/plan/calendar";
import { TRAINING_KEYS } from "../api/training";

/**
 * Today in the account's time zone, for History's "planned today" row and
 * the year on a date label: the server's own `today` from the Today read the
 * app already holds (Today is the first tab), else the device's date. It only
 * words dates; it never decides what is planned or logged.
 */
export function useAccountToday(): string {
  const client = useQueryClient();
  const fromServer = client.getQueryData<TodayDto>(TRAINING_KEYS.today)?.today;
  if (fromServer) return fromServer;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "UTC";
  return todayIso(zone);
}
