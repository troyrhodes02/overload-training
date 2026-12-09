import { accountToday, requireAccount } from "@/lib/data/account";
import { listLoggedExercises } from "@/lib/progression/logged-exercise-list";
import { resolveRequestEntitlement } from "@/lib/entitlements/resolve";
import { HistoryHeader } from "@/components/history/history-header";
import { LoggedExerciseList } from "@/components/history/logged-exercise-list";
import { ExerciseHistoryPage } from "@/components/exercises/history/exercise-history-page";
import { loadExercisePage } from "./load";

export const metadata = { title: "Exercises · History · Overload" };

/**
 * History → Exercises (Overload 2.0 A4 design.md §6 H3; RD-A4-1–5, RD-A4-25):
 * every lift the account has logged, with its meta line, a new best, and
 * (Pro) its call. From 1024 px it is list and detail: the list (380 px)
 * beside the first row's exercise page.
 */
export default async function HistoryExercisesPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string }>;
}) {
  const account = await requireAccount();
  const sp = await searchParams;
  const data = await listLoggedExercises(account, {
    entitlement: await resolveRequestEntitlement(account),
  });
  const today = accountToday(account);

  const top = data.exercises[0] ?? null;
  const detail = top
    ? await loadExercisePage(
        account,
        top.exerciseId,
        top.kind === "machine" ? { gym: top.machine?.gymId ?? "none" } : {},
      )
    : null;

  return (
    <section data-wide-page className="grid gap-6">
      <HistoryHeader segment="exercises" />
      <div className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start">
        <div className="min-w-0">
          <LoggedExerciseList
            data={data}
            todayIso={today}
            selectedId={detail ? detail.exercise.id : null}
            selectedWide
            autoFocusSearch={sp.search === "1"}
          />
        </div>
        {detail ? (
          <div className="hidden min-w-0 lg:block">
            <ExerciseHistoryPage
              {...detail}
              sp={{}}
              basePath={`/history/exercises/${detail.exercise.id}`}
              back={null}
              archiveBackHref="/history/exercises"
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}
