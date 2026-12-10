import { useCallback, useEffect, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { clearNotice, useNotice } from "../ui/notice-store";
import { FavoriteStar } from "./FavoriteStar";
import { LibraryScreen } from "./LibraryScreen";
import { exerciseDetailHrefIn } from "../exercise-history/history-model";

/** Where "Add your own exercise" and the header's + open L2. */
export function newExerciseHref(name: string | null): string {
  return name
    ? `/exercise-new?name=${encodeURIComponent(name)}`
    : "/exercise-new";
}

/** The notice's "View" link (written for More's stack) in this stack. */
export function viewHrefIn(stack: "more" | "plan", href: string): string {
  return stack === "plan"
    ? href.replace(/^\/more\/exercises\//, "/plan/exercise/")
    : href;
}

/**
 * L1 (Pitch 21h design L1): the library with stars, the header's + for a new
 * exercise, the "Added X." notice L2 leaves behind, and a failed star said
 * once at the top. Overload 2.0 A2: it opens from Plan → Training resources,
 * and its rows open the exercise in the same stack (More's route stays for
 * deep links and older builds).
 */
export function LibraryRoute({ stack = "more" }: { stack?: "more" | "plan" }) {
  const notice = useNotice("exercises");
  const [failure, setFailure] = useState<string | null>(null);
  // The notice is for this visit: leaving the library clears it.
  useFocusEffect(useCallback(() => () => clearNotice("exercises"), []));
  useEffect(() => {
    if (!failure) return;
    const t = setTimeout(() => setFailure(null), 6000);
    return () => clearTimeout(t);
  }, [failure]);
  return (
    <LibraryScreen
      detailHref={(id) => exerciseDetailHrefIn(stack, id)}
      trailing={(e) => <FavoriteStar exercise={e} onFailure={setFailure} />}
      headerAction={
        <Button
          label="+"
          variant="text"
          accessibilityLabel="Add your own exercise"
          onPress={() => router.push(newExerciseHref(null))}
        />
      }
      onAddOwn={(name) => router.push(newExerciseHref(name))}
      notice={
        <>
          {failure ? <Banner message={failure} /> : null}
          {notice ? (
            <Banner
              tone="info"
              announce
              message={notice.message}
              action={
                notice.viewHref
                  ? {
                      label: "View",
                      onPress: () => {
                        const href = viewHrefIn(stack, notice.viewHref!);
                        clearNotice("exercises");
                        router.push(href);
                      },
                    }
                  : undefined
              }
            />
          ) : null}
        </>
      }
    />
  );
}
