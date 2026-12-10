import { notFound } from "next/navigation";
import { accountToday, requireAccount } from "@/lib/data/account";
import { LoggedExerciseListPane } from "@/components/history/logged-exercise-list-pane";
import { ExerciseHistoryPage } from "@/components/exercises/history/exercise-history-page";
import { checkPlan } from "@/lib/entitlements/plan-check";
import { loadExercisePage } from "../load";

export const metadata = { title: "Exercise · History · Overload" };

/**
 * One exercise from History → Exercises (Overload 2.0 A4 design.md §6 H5;
 * RD-A4-11, RD-A4-25): the exercise page with History's back link. From
 * 1024 px the list sits on the left with this row selected, one URL per
 * exercise so the back button and a shared link both land here. The list is
 * read by the client pane only at that width, never on a phone.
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
  // Overload 2.0 A6 (spec §8.2; RD-A6-45): with the plan unknown the page
  // shows no Pro part and one plan-check line in the note's place.
  const plan = await checkPlan(account, { route: "exercise" });
  const planUnknown = plan.status === "unknown";
  const page = await loadExercisePage(
    account,
    exerciseId,
    sp,
    plan.status === "resolved"
      ? { entitlement: plan.entitlement }
      : { planUnknown: true },
  );
  if (!page) notFound();

  return (
    <section
      data-wide-page
      className="grid gap-6 lg:grid-cols-[380px_minmax(0,1fr)] lg:items-start"
    >
      <div className="hidden min-w-0 lg:block">
        {/* Read after mount, and only from 1024 px: a phone view never
            pays for the list and its calls. */}
        <LoggedExerciseListPane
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
          planUnknown={planUnknown}
          planCheckLine={planUnknown}
        />
      </div>
    </section>
  );
}
