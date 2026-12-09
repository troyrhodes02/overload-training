import { notFound } from "next/navigation";
import { accountToday, requireAccount } from "@/lib/data/account";
import { listLoggedExercises } from "@/lib/progression/logged-exercise-list";
import { resolveRequestEntitlement } from "@/lib/entitlements/resolve";
import { LoggedExerciseList } from "@/components/history/logged-exercise-list";
import { ExerciseHistoryPage } from "@/components/exercises/history/exercise-history-page";
import { loadExercisePage } from "../load";

export const metadata = { title: "Exercise · History · Overload" };

/**
 * One exercise from History → Exercises (Overload 2.0 A4 design.md §6 H5;
 * RD-A4-11, RD-A4-25): the exercise page with History's back link. From
 * 1024 px the list sits on the left with this row selected, one URL per
 * exercise so the back button and a shared link both land here.
 */
export default async function HistoryExercisePage({
  params,
  searchParams,
}: {
  params: Promise<{ exerciseId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const account = await requireAccount();
  const [{ exerciseId }, sp] = await Promise.all([params, searchParams]);
  const entitlement = await resolveRequestEntitlement(account);
  const [page, list] = await Promise.all([
    loadExercisePage(account, exerciseId, sp),
    listLoggedExercises(account, { entitlement }),
  ]);
  if (!page) notFound();

  return (
    <section
      data-wide-page
      className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start"
    >
      <div className="hidden min-w-0 lg:block">
        <LoggedExerciseList
          data={list}
          todayIso={accountToday(account)}
          selectedId={page.exercise.id}
        />
      </div>
      <div className="min-w-0">
        <ExerciseHistoryPage
          {...page}
          sp={sp}
          basePath={`/history/exercises/${page.exercise.id}`}
          back={{ href: "/history/exercises", label: "Exercises" }}
          archiveBackHref="/history/exercises"
        />
      </div>
    </section>
  );
}
