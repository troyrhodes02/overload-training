/**
 * OVE-339: the owner's physical-iPhone acceptance of Overload 2.0 A3.
 *
 * - Switching tabs looked like a full-page refresh: the content dropped and
 *   floated back up. The refresh control was bound to background refetches,
 *   and UIKit moves the content to show its spinner. Now the spinner belongs
 *   to the lifter's own pull only.
 * - Swiping to the previous exercise popped the workout: iOS 26's swipe-back
 *   works anywhere on the screen. The workout turns it off.
 * (The card gradient patch is covered in layered-primitives.test.tsx.)
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { act, render, renderHook, screen } from "@testing-library/react-native";
import { ScrollView } from "react-native";
import { WORKOUT_GESTURES } from "../src/app-state/RootNavigator";
import { PullRefresh, usePullRefresh } from "../src/ui/PullRefresh";
import { ThemeProvider } from "../src/ui/ThemeProvider";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory()
      ? sourceFiles(path)
      : /\.tsx?$/.test(name)
        ? [path]
        : [];
  });
}

describe("pull to refresh shows only the lifter's pull (OVE-339)", () => {
  it("the spinner starts with the pull and stops when the refresh settles", async () => {
    let settle: () => void = () => {};
    const refetch = jest.fn(
      () => new Promise<void>((resolve) => (settle = resolve)),
    );
    const { result } = await renderHook(() => usePullRefresh(refetch));
    expect(result.current.refreshing).toBe(false);
    await act(async () => result.current.onRefresh());
    expect(refetch).toHaveBeenCalledTimes(1);
    expect(result.current.refreshing).toBe(true);
    await act(async () => settle());
    expect(result.current.refreshing).toBe(false);
  });

  it("a failed refresh still stops the spinner", async () => {
    const { result } = await renderHook(() =>
      usePullRefresh(() => Promise.reject(new Error("offline"))),
    );
    await act(async () => result.current.onRefresh());
    expect(result.current.refreshing).toBe(false);
  });

  it("renders as the scroll view's refresh control", async () => {
    await render(
      <ThemeProvider>
        <ScrollView refreshControl={<PullRefresh onRefresh={jest.fn()} />} />
      </ThemeProvider>,
    );
    expect(JSON.stringify(screen.toJSON())).toContain("RCTRefreshControl");
  });

  it("no screen binds a refresh control to a background fetch", () => {
    const root = join(__dirname, "..", "src");
    const offenders = sourceFiles(root).filter((file) => {
      if (file.endsWith("PullRefresh.tsx")) return false;
      const text = readFileSync(file, "utf8");
      return /<RefreshControl\b/.test(text) || /refreshing=\{/.test(text);
    });
    expect(offenders).toEqual([]);
  });
});

describe("the workout has no swipe-back (OVE-339)", () => {
  it("turns off the edge and full-screen back gestures", () => {
    expect(WORKOUT_GESTURES).toEqual({
      gestureEnabled: false,
      fullScreenGestureEnabled: false,
    });
  });

  it("the workout route uses them", () => {
    const nav = readFileSync(
      join(__dirname, "..", "src", "app-state", "RootNavigator.tsx"),
      "utf8",
    );
    expect(nav).toMatch(
      /name="workout\/\[loggedSessionId\]\/index"[\s\S]{0,120}\.\.\.WORKOUT_GESTURES/,
    );
  });
});
