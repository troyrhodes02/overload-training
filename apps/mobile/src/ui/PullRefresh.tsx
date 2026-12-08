import { useEffect, useRef, useState } from "react";
import { RefreshControl, type RefreshControlProps } from "react-native";
import { useTheme } from "./ThemeProvider";

/**
 * Pull to refresh that only ever shows the lifter's own pull (OVE-339).
 *
 * A scroll view's refresh control was bound to `query.isRefetching`, which is
 * true for every background refetch: the app coming back to the foreground,
 * a stale query mounting, an invalidation after a write. Turning UIKit's
 * refresh control on from code pushes the content down to show the spinner
 * and floats it back up when the fetch ends, so switching tabs looked like a
 * full-page refresh. Here the spinner belongs to the pull: it starts when the
 * lifter pulls and stops when that refresh settles. Background refetches
 * update the data in place and never move the content.
 *
 * Pass it as a ScrollView's `refreshControl`. `onRefresh` returns the
 * refetch's promise, so the spinner stays until it settles.
 */
export function PullRefresh({
  onRefresh,
  ...rest
}: Omit<RefreshControlProps, "refreshing" | "onRefresh"> & {
  onRefresh: () => unknown;
}) {
  const { colors } = useTheme();
  const pull = usePullRefresh(onRefresh);
  return (
    <RefreshControl
      tintColor={colors.mutedForeground}
      {...rest}
      refreshing={pull.refreshing}
      onRefresh={pull.onRefresh}
    />
  );
}

/** The pull's own spinner state: on with the pull, off when it settles. */
export function usePullRefresh(onRefresh: () => unknown): {
  refreshing: boolean;
  onRefresh: () => void;
} {
  const [pulling, setPulling] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return {
    refreshing: pulling,
    onRefresh: () => {
      setPulling(true);
      Promise.resolve()
        .then(onRefresh)
        .catch(() => {})
        .finally(() => {
          if (mounted.current) setPulling(false);
        });
    },
  };
}
