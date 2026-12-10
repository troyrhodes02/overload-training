import { notFound } from "next/navigation";
import { ExerciseHistoryPage } from "@/components/exercises/history/exercise-history-page";
import { requireAccount } from "@/lib/data/account";
import {
  libraryQueryString,
  parseLibraryParams,
} from "@/lib/exercises/library-params";
import { checkPlan } from "@/lib/entitlements/plan-check";
import { loadExercisePage } from "@/app/(app)/history/exercises/load";

export const metadata = { title: "Exercise · Overload" };

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const first = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

/** Rebuild the library URL the lifter came from, from known params only (no open redirect). */
function backHref(from: string | string[] | undefined): string {
  const raw = first(from);
  if (!raw) return "/exercises";
  const params = Object.fromEntries(
    new URLSearchParams(raw.replace(/^\?/, "")),
  );
  return `/exercises${libraryQueryString(parseLibraryParams(params))}`;
}

/**
 * The exercise page from the library (Overload 2.0 A4, RD-A4-11: the same
 * page as `/history/exercises/[id]`, with the library's back link).
 * The exercise's history (Exercise History & PR Intelligence design doc §7,
 * Screens 1–6; preview §01–§08; spec §7.1): what to do next, the records, the
 * trend, every session with the call it led to, and the goals on the lift.
 * Everything is computed on this read from the logged sets — nothing is
 * stored and nothing here writes (the only actions are the existing favourite
 * and archive-custom-exercise controls). A machine or cable shows one gym's
 * book at a time (`?gym=`); `?sessions=all` lists every session.
 */
export default async function ExerciseDetailPage({
  params,
  searchParams,
}: PageProps) {
  const account = await requireAccount();
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  // Overload 2.0 A6 (RD-A6-45): the same reads as History's exercise page,
  // through the one shared loader, so both routes fail closed alike: with
  // the plan unknown the page shows no Pro part and one plan-check line.
  // The loader resolves archived exercises too (history and direct links
  // must still work), and answers null for anything not found.
  const plan = await checkPlan(account, { route: "exercise" });
  const planUnknown = plan.status === "unknown";
  const page = await loadExercisePage(
    account,
    id,
    sp,
    plan.status === "resolved"
      ? { entitlement: plan.entitlement }
      : { planUnknown: true },
  );
  if (!page) notFound();
  const back = backHref(sp.from);

  return (
    <ExerciseHistoryPage
      {...page}
      sp={sp}
      basePath={`/exercises/${page.exercise.id}`}
      back={{ href: back, label: "Exercises" }}
      archiveBackHref={back}
      planUnknown={planUnknown}
      planCheckLine={planUnknown}
    />
  );
}
