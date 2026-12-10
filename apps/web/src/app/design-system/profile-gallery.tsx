import type { LoggedExerciseListItemDto } from "@overload/shared/contracts/exercise-history";
import type { MesocycleSummaryDto } from "@overload/shared/contracts/plan";
import type {
  AchievementDto,
  ProfileCountsDto,
} from "@overload/shared/contracts/profile";
import type { ProfileWorkout } from "@overload/shared/profile/blocks";
import { SectionLabel } from "@/components/layered/section-label";
import { AchievementsSection } from "@/components/profile/achievements";
import { BlocksList } from "@/components/profile/blocks-list";
import { HighlightTiles } from "@/components/profile/highlight-tile";
import { InboxRows } from "@/components/profile/inbox-rows";
import {
  OwnerNote,
  PrivacyNote,
  RelationshipNote,
} from "@/components/profile/notes";
import {
  ProfileHeader,
  type OwnProfile,
} from "@/components/profile/profile-header";
import { ProfileTabsLocal } from "@/components/profile/profile-tabs";
import { WorkoutTile, WorkoutsPanel } from "@/components/profile/workout-grid";

/**
 * Overload 2.0 B (design §13, spec §17): your profile's parts in the A1
 * gallery, drawn from static mock content (the mock vocabulary: Sam Rivera,
 * pounds), as `p3s-me-*`, `p3s-meWorkouts-*` and `p3w-dProfile-*` draw them.
 * No account data and no data module. The desktop side column's request
 * rows carry the shipped relationship action, so they are reviewed on the
 * signed-in page instead.
 */
const TODAY = "2026-12-10";

const ME: OwnProfile = {
  username: "sam_lifts",
  displayName: "Sam Rivera",
  bio: "Upper/lower, four days a week. Chasing a 225 bench.",
  discoverable: false,
};
const COUNTS: ProfileCountsDto = { workouts: 86, friends: 6, goalsReached: 4 };

function lift(
  over: Partial<LoggedExerciseListItemDto> & { exerciseId: string },
): LoggedExerciseListItemDto {
  return {
    name: "Lift",
    isArchived: false,
    kind: "loaded",
    lastIso: "2026-12-03",
    bestSet: null,
    machine: null,
    newBest: false,
    historyHref: `/history/exercises/${over.exerciseId}`,
    ...over,
  };
}

const HIGHLIGHTS: LoggedExerciseListItemDto[] = [
  lift({
    exerciseId: "gallery-rdl",
    name: "Romanian Deadlift",
    newBest: true,
    lastIso: "2026-12-04",
    bestSet: { weightLbs: 225, reps: 8, dateIso: "2026-12-04" },
  }),
  lift({
    exerciseId: "gallery-bench",
    name: "Barbell Bench Press",
    bestSet: { weightLbs: 180, reps: 8, dateIso: "2026-12-03" },
  }),
  lift({
    exerciseId: "gallery-chest",
    name: "Leverage Chest Press",
    kind: "machine",
    lastIso: "2026-12-01",
    bestSet: { weightLbs: 150, reps: 10, dateIso: "2026-12-01" },
    machine: {
      gymId: "gallery-gym",
      gymName: "Northside Strength",
      workingWeightLbs: 150,
    },
  }),
  lift({
    exerciseId: "gallery-pullup",
    name: "Pull-Up",
    kind: "bodyweight",
    lastIso: "2026-11-20",
    bestSet: { weightLbs: null, reps: 15, dateIso: "2026-11-20" },
  }),
];

const ACHIEVEMENTS: AchievementDto[] = [
  {
    kind: "goal_reached",
    goalId: "gallery-goal-bench",
    exerciseName: "Barbell Bench Press",
    gymName: null,
    targetWeightLbs: 225,
    targetReps: 5,
    dateIso: "2026-12-02",
  },
  {
    kind: "block_finished",
    mesocycleId: "gallery-block-1",
    blockName: "Strength Block 1",
    dateIso: "2026-11-15",
  },
  {
    kind: "goal_reached",
    goalId: "gallery-goal-squat",
    exerciseName: "Barbell Back Squat",
    gymName: null,
    targetWeightLbs: 245,
    targetReps: 5,
    dateIso: "2026-11-02",
  },
  { kind: "workouts", count: 50, dateIso: "2026-10-12" },
  { kind: "workouts", count: 25, dateIso: "2026-09-14" },
  { kind: "workouts", count: 10, dateIso: "2026-08-30" },
  {
    kind: "first_workout",
    dateIso: "2025-08-24",
    loggedSessionId: "gallery-first",
  },
];

function block(
  over: Partial<MesocycleSummaryDto> & { id: string; name: string },
): MesocycleSummaryDto {
  return {
    status: "archived",
    splitType: "custom",
    splitLabel: "Upper/lower",
    startDate: null,
    endDate: null,
    lengthWeeks: 6,
    deloadEveryWeeks: 5,
    sessionCount: 4,
    issueCount: 0,
    ...over,
  };
}

const BLOCKS: MesocycleSummaryDto[] = [
  block({
    id: "gallery-block-2",
    name: "Strength Block 2",
    status: "active",
    startDate: "2026-11-16",
    endDate: "2026-12-27",
  }),
  block({
    id: "gallery-peaking",
    name: "Peaking Block",
    status: "draft",
    lengthWeeks: 4,
  }),
  block({
    id: "gallery-block-1",
    name: "Strength Block 1",
    startDate: "2026-10-05",
    endDate: "2026-11-15",
  }),
];
const BLOCK_WORKOUTS = { "gallery-block-1": 22, "gallery-block-2": 12 };

const WORKOUTS: ProfileWorkout[] = [
  {
    loggedSessionId: "gallery-w1",
    dateIso: "2026-12-04",
    sessionName: "Lower A",
    working: 9,
    planned: 12,
  },
  // An A3b addition: above the plan (RD-B-47).
  {
    loggedSessionId: "gallery-w2",
    dateIso: "2026-12-03",
    sessionName: "Upper A",
    working: 14,
    planned: 12,
  },
  {
    loggedSessionId: "gallery-w3",
    dateIso: "2026-12-01",
    sessionName: "Lower B",
    working: 9,
    planned: 12,
  },
  {
    loggedSessionId: "gallery-w4",
    dateIso: "2026-11-30",
    sessionName: "Upper B",
    working: 12,
    planned: 12,
  },
  {
    loggedSessionId: "gallery-w5",
    dateIso: "2026-11-21",
    sessionName: "Wing-It",
    working: 7,
    planned: null,
  },
];

export function ProfileGallery() {
  const highlights = (
    <>
      <HighlightTiles items={HIGHLIGHTS} todayIso={TODAY} />
      <AchievementsSection achievements={ACHIEVEMENTS} todayIso={TODAY} />
    </>
  );
  return (
    <section className="space-y-3">
      <SectionLabel>Your profile (B)</SectionLabel>
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="grid content-start gap-5">
          <ProfileHeader me={ME} counts={COUNTS} headingLevel={3} />
          <InboxRows
            data={{
              requests: [
                {
                  username: "tess_squats",
                  displayName: "Tess Ng",
                  relationship: "incoming",
                },
                {
                  username: "ben_rows",
                  displayName: "Ben",
                  relationship: "incoming",
                },
              ],
              pending: [
                {
                  id: "gallery-invitation",
                  kind: "block",
                  title: "Hypertrophy Base",
                  summary: "4 workouts · 6 weeks",
                  status: "pending",
                  person: {
                    username: "jordan_lee",
                    displayName: "Jordan Lee",
                    relationship: "friends",
                  },
                  createdAt: "2026-12-08T15:00:00.000Z",
                  respondedAt: null,
                },
              ],
              counts: { incomingRequests: 2, pendingInvitations: 1 },
            }}
          />
          <InboxRows
            data={{
              requests: [],
              pending: [],
              counts: { incomingRequests: 0, pendingInvitations: 0 },
            }}
          />
          <ProfileHeader
            me={{
              username: "riley_lifts",
              displayName: null,
              bio: null,
              discoverable: true,
            }}
            counts={null}
            countsFailed
            headingLevel={3}
          />
          <OwnerNote />
          <PrivacyNote name="Jordan Lee" />
          <RelationshipNote kind="incoming" name="Tess Ng" />
          <RelationshipNote kind="blocked" name="@nina_lifts" />
        </div>
        <div className="grid content-start gap-5">
          <ProfileTabsLocal
            panels={{
              highlights,
              blocks: (
                <BlocksList
                  blocks={BLOCKS}
                  todayIso={TODAY}
                  blockWorkouts={BLOCK_WORKOUTS}
                />
              ),
              workouts: (
                <WorkoutsPanel
                  months={[
                    { month: "2026-12", workouts: WORKOUTS.slice(0, 3) },
                  ]}
                  prevMonth="2026-11"
                  neverFinished={false}
                  todayIso={TODAY}
                  showHref={() => "/design-system"}
                />
              ),
            }}
          />
          <div className="grid grid-cols-2 gap-2 min-[340px]:grid-cols-3">
            {WORKOUTS.slice(1).map((w) => (
              <WorkoutTile
                key={w.loggedSessionId}
                workout={w}
                todayIso={TODAY}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
