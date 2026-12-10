/**
 * Overload 2.0 A6 PR 6, iPhone accessibility (spec §10.2, §15 "Accessibility";
 * RD-A6-28 to RD-A6-32, RD-A6-109 to RD-A6-122): Increase Contrast swaps the
 * palette, Bold Text raises weights, Reduce Motion changes the sheets' and
 * the swipe's animation, announcements fire, groups expose their role and
 * state, the listed layouts reflow at accessibility sizes, and the listed
 * targets reach 44 points with 8 between them. Everything here is React
 * Native core, so it ships by OTA; the device checks stay with the owner.
 */
import fs from "node:fs";
import path from "node:path";
import {
  AccessibilityInfo,
  Animated,
  Platform,
  Text as RNText,
  StyleSheet,
} from "react-native";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  within,
} from "@testing-library/react-native";
import { useIsFocused } from "expo-router/build/useIsFocused";
import { IsFocusedContext } from "expo-router/build/react-navigation/core/useIsFocused";
import {
  assertIphoneWords,
  IPHONE_PURCHASE_FORBIDDEN,
} from "@overload/shared/billing/iphone-words";
import { increasedContrast } from "@overload/shared/design/contrast-mode";
import { colors as tokenColors } from "@overload/shared/design/tokens";
import { PLAN_CHECK_COPY } from "@overload/shared/entitlements/copy";
import {
  goalRingLabel,
  goalRingSpoken,
  goalRingValue,
} from "@overload/shared/goals/goal-card";
import type {
  ThisWeekDay,
  ThisWeekDto,
} from "@overload/shared/contracts/schedule";
import type { TrendPointDto } from "@overload/shared/contracts/exercise-history";
import { WhatsNewSheetView } from "../src/account/WhatsNewSheet";
import {
  axisLabels,
  chartGeometry,
  pointSpoken,
  touchedPoint,
  TOUCH_COLUMN,
} from "../src/exercise-history/chart-model";
import { tileRows } from "../src/exercise-history/history-model";
import { CallsFailedLine } from "../src/insights/CallsFailedLine";
import { AttentionText, WARNING_SETTLE_MS } from "../src/plan/NewBlockScreen";
import { NumberField, useTyping } from "../src/plan/builder-ui";
import {
  WEEK_CELL_OVERHANG,
  WEEK_TOUCH_GAP,
  WeekStrip,
} from "../src/today/WeekSchedule";
import { announce } from "../src/ui/announce";
import { Banner } from "../src/ui/Banner";
import { ChipGroup } from "../src/ui/ChipGroup";
import {
  isLargeText,
  LARGE_TEXT_SCALE,
  setNumeralStyle,
  WEEK_CELL_MAX_SCALE,
} from "../src/ui/dynamic-type";
import { PickerChip } from "../src/ui/PickerChip";
import { PlanCheckFailed } from "../src/ui/PlanCheckFailed";
import { Ring } from "../src/ui/Ring";
import { SECTION_ACTION_HEIGHT, SectionLabel } from "../src/ui/SectionLabel";
import { SegmentedControl } from "../src/ui/SegmentedControl";
import { Text } from "../src/ui/Text";
import { TextField } from "../src/ui/TextField";
import { buildTheme, fontFamily } from "../src/ui/theme";
import { useTheme } from "../src/ui/ThemeProvider";
import { sheetAnimation, useReduceMotion } from "../src/ui/useReduceMotion";
import { AllExercisesSheet } from "../src/workout/AllExercisesSheet";
import { useCardSwipe } from "../src/workout/card-swipe";
import { ExerciseActionsRow } from "../src/workout/ExerciseActionsRow";
import { loggedSetAnnouncement, setValueSpoken } from "../src/workout/labels";
import { StepChip } from "../src/workout/StepChip";
import { card, workout } from "./fixtures/workout";
import { Providers } from "./harness";
import { renderedText } from "./support/rendered-text";

let mockFontScale = 1;
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => ({
    width: 390,
    height: 844,
    scale: 3,
    fontScale: mockFontScale,
  }),
}));
jest.mock("expo-router", () => ({
  Stack: { Screen: () => null },
  router: { push: jest.fn(), back: jest.fn() },
  usePathname: () => "/today",
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => {},
}));
jest.mock("../src/ui/haptics", () => ({
  haptic: {
    light: jest.fn(),
    success: jest.fn(),
    warning: jest.fn(),
    selection: jest.fn(),
  },
}));

const announceMock = () =>
  AccessibilityInfo.announceForAccessibilityWithOptions as jest.Mock;
const announced = () => announceMock().mock.calls.map((c) => c[0] as string);

/**
 * Every listener registered, by event, so a test can flip a setting; and
 * every subscription removed, so a test can see the cleanup.
 */
function captureSettings(initial: Partial<Record<string, boolean>> = {}) {
  const listeners = new Map<string, (v: boolean) => void>();
  const added: string[] = [];
  const removed: string[] = [];
  jest
    .spyOn(AccessibilityInfo, "addEventListener")
    .mockImplementation((event, l) => {
      listeners.set(event as string, l as (v: boolean) => void);
      added.push(event as string);
      return {
        remove: jest.fn(() => {
          removed.push(event as string);
        }),
      } as ReturnType<typeof AccessibilityInfo.addEventListener>;
    });
  jest
    .spyOn(AccessibilityInfo, "isReduceMotionEnabled")
    .mockResolvedValue(initial.reduceMotion ?? false);
  jest
    .spyOn(AccessibilityInfo, "isDarkerSystemColorsEnabled")
    .mockResolvedValue(initial.darker ?? false);
  jest
    .spyOn(AccessibilityInfo, "isBoldTextEnabled")
    .mockResolvedValue(initial.bold ?? false);
  const flip = (event: string, value: boolean) => listeners.get(event)?.(value);
  return Object.assign(flip, { added, removed });
}

const flat = (style: unknown): Record<string, unknown> =>
  [style]
    .flat(Infinity)
    .reduce<Record<string, unknown>>(
      (a, s) => ({ ...a, ...((s as object) ?? {}) }),
      {},
    );

beforeEach(() => {
  mockFontScale = 1;
  announceMock().mockClear();
});
afterEach(() => {
  jest.restoreAllMocks();
});

describe("Increase Contrast (§10.2 item 3; RD-A6-23, RD-A6-54)", () => {
  it("buildTheme uses the derived palette, and derives the control colors from it", () => {
    for (const scheme of ["light", "dark"] as const) {
      const standard = buildTheme(scheme);
      const more = buildTheme(scheme, { increasedContrast: true });
      const derived = increasedContrast(tokenColors[scheme]);
      expect(standard.increasedContrast).toBe(false);
      expect(more.increasedContrast).toBe(true);
      // The standard palette is the tokens, untouched (no token changes).
      expect(standard.colors.textSecondary).toBe(
        tokenColors[scheme].textSecondary,
      );
      for (const key of [
        "edge",
        "edgeStrong",
        "cardRing",
        "textSecondary",
        "accentEdge",
        "mutedForeground",
        "border",
      ] as const) {
        expect(more.colors[key]).toBe(derived[key]);
      }
      expect(more.colors.textSecondary).not.toBe(standard.colors.textSecondary);
      // Untouched tokens stay as they are.
      expect(more.colors.primary).toBe(standard.colors.primary);
      expect(more.colors.background).toBe(standard.colors.background);
      expect(more.overlay).toBe(standard.overlay);
    }
  });

  it("ThemeProvider switches to the derived palette when the setting is on, and back when it changes", async () => {
    const flip = captureSettings({ darker: true });
    const seen: string[] = [];
    function Probe() {
      const theme = useTheme();
      seen.push(theme.colors.textSecondary);
      return <RNText testID="scheme">{theme.scheme}</RNText>;
    }
    await render(
      <Providers>
        <Probe />
      </Providers>,
    );
    await act(async () => {});
    const scheme = screen.getByTestId("scheme").props.children as
      "light" | "dark";
    expect(seen.at(-1)).toBe(
      increasedContrast(tokenColors[scheme]).textSecondary,
    );
    await act(async () => flip("darkerSystemColorsChanged", false));
    expect(seen.at(-1)).toBe(tokenColors[scheme].textSecondary);
    await act(async () => flip("darkerSystemColorsChanged", true));
    expect(seen.at(-1)).toBe(
      increasedContrast(tokenColors[scheme]).textSecondary,
    );
  });

  it("every setting it follows stops being followed on unmount", async () => {
    const settings = captureSettings();
    await render(
      <Providers>
        <RNText>App</RNText>
      </Providers>,
    );
    await act(async () => {});
    expect(settings.added).toEqual(
      expect.arrayContaining(["darkerSystemColorsChanged", "boldTextChanged"]),
    );
    expect(settings.removed).toEqual([]);
    await screen.unmount();
    expect([...settings.removed].sort()).toEqual([...settings.added].sort());

    const motion = captureSettings();
    const { unmount } = await renderHook(() => useReduceMotion());
    expect(motion.added).toEqual(["reduceMotionChanged"]);
    await unmount();
    expect(motion.removed).toEqual(["reduceMotionChanged"]);
  });
});

describe("Bold Text (§10.2 item 8)", () => {
  it("raises Text one weight step; semibold stays semibold", async () => {
    const flip = captureSettings({ bold: true });
    await render(
      <Providers>
        <Text testID="regular">Regular</Text>
        <Text testID="medium" weight="medium">
          Medium
        </Text>
        <Text testID="semi" weight="semibold">
          Semibold
        </Text>
        <Text testID="role" variant="body">
          Body
        </Text>
      </Providers>,
    );
    await act(async () => {});
    const family = (id: string) =>
      flat(screen.getByTestId(id).props.style).fontFamily;
    expect(family("regular")).toBe(fontFamily.medium);
    expect(family("medium")).toBe(fontFamily.semibold);
    expect(family("semi")).toBe(fontFamily.semibold);
    expect(family("role")).toBe(fontFamily.medium);
    await act(async () => flip("boldTextChanged", false));
    expect(family("regular")).toBe(fontFamily.regular);
    expect(family("role")).toBe(fontFamily.regular);
  });
});

describe("Reduce Motion (§10.2 item 1; RD-A6-28)", () => {
  const modalAnimation = (testID: string) =>
    screen.getByTestId(testID, { includeHiddenElements: true }).props
      .animationType;

  it("the sheets that slide fade instead", async () => {
    expect(sheetAnimation(false)).toBe("slide");
    expect(sheetAnimation(true)).toBe("fade");
    for (const reduce of [false, true]) {
      captureSettings({ reduceMotion: reduce });
      await render(
        <Providers>
          <WhatsNewSheetView
            data={{ throughId: "n1", entries: [] } as never}
            onClose={() => {}}
          />
        </Providers>,
      );
      await act(async () => {});
      expect(modalAnimation("whats-new-modal")).toBe(reduce ? "fade" : "slide");
      await screen.unmount();
      await render(
        <Providers>
          <AllExercisesSheet
            visible
            exercises={[card()]}
            index={0}
            finishable={false}
            onClose={() => {}}
            onJump={() => {}}
            onAdd={() => {}}
            onFinish={() => {}}
          />
        </Providers>,
      );
      await act(async () => {});
      expect(modalAnimation("all-exercises-modal")).toBe(
        reduce ? "fade" : "slide",
      );
      await screen.unmount();
      jest.restoreAllMocks();
    }
  });

  /**
   * A modal's `animationType` follows Reduce Motion when it never slides, or
   * slides only with Reduce Motion off: `sheetAnimation(<reduce…>)`, or a
   * ternary on a Reduce Motion value whose reduced branch is "fade" or
   * "none". Anything else, including the ternary the wrong way round, fails.
   */
  const followsReduceMotion = (v: string): boolean => {
    if (v === '"fade"' || v === '"none"') return true;
    if (/^\{sheetAnimation\(\s*[A-Za-z_]*[rR]educe\w*\s*\)\}$/.test(v)) {
      return true;
    }
    const ternary =
      /^\{\s*[A-Za-z_]*[rR]educe\w*\s*\?\s*"(\w+)"\s*:\s*"(\w+)"\s*\}$/.exec(v);
    return (
      ternary !== null &&
      (ternary[1] === "fade" || ternary[1] === "none") &&
      ternary[2] !== ternary[1]
    );
  };

  it("the guard accepts only Reduce Motion the right way round", () => {
    expect(followsReduceMotion('"fade"')).toBe(true);
    expect(followsReduceMotion("{sheetAnimation(reduceMotion)}")).toBe(true);
    expect(followsReduceMotion('{reduceMotion ? "fade" : "slide"}')).toBe(true);
    expect(followsReduceMotion('{reduceMotion ? "none" : "fade"}')).toBe(true);
    expect(followsReduceMotion('"slide"')).toBe(false);
    expect(followsReduceMotion('{reduceMotion ? "slide" : "fade"}')).toBe(
      false,
    );
    expect(followsReduceMotion('{!reduceMotion ? "fade" : "slide"}')).toBe(
      false,
    );
    expect(followsReduceMotion("{sheetAnimation(false)}")).toBe(false);
    expect(followsReduceMotion('{open ? "slide" : "fade"}')).toBe(false);
  });

  it("no modal in src slides without following Reduce Motion", () => {
    const root = path.resolve(__dirname, "../src");
    const offenders: string[] = [];
    let seen = 0;
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.tsx?$/.test(e.name)) {
          const src = fs.readFileSync(p, "utf8");
          for (const m of src.matchAll(/animationType=("[^"]*"|\{[^}]*\})/g)) {
            seen += 1;
            const v = m[1];
            if (!followsReduceMotion(v)) {
              offenders.push(`${path.relative(root, p)}: ${v}`);
            }
          }
        }
      }
    };
    walk(root);
    expect(seen).toBeGreaterThan(0);
    expect(offenders).toEqual([]);
  });

  it("a swipe that doesn't page fades back under Reduce Motion, and slides back otherwise", async () => {
    for (const reduceMotion of [true, false]) {
      const timing = jest.spyOn(Animated, "timing");
      const { result } = await renderHook(() =>
        useCardSwipe({
          canPrevious: true,
          canNext: true,
          go: () => {},
          reduceMotion,
        }),
      );
      await act(async () => {
        result.current.panHandlers.onResponderTerminate?.({
          nativeEvent: {},
          touchHistory: {
            touchBank: [],
            numberActiveTouches: 0,
            indexOfSingleActiveTouch: -1,
            mostRecentTimeStamp: 0,
          },
        } as never);
      });
      const first = timing.mock.calls[0];
      expect(first[0]).toBe(
        reduceMotion
          ? result.current.style.opacity
          : result.current.style.transform[0].translateX,
      );
      expect(first[1]).toMatchObject({ toValue: 0 });
      timing.mockRestore();
    }
  });

  it("an interrupted fade back changes nothing; one that finishes fades the card in", async () => {
    /** Each timing's `start` callback, so the test decides how it ends. */
    const ends: ((r: { finished: boolean }) => void)[] = [];
    const timing = jest.spyOn(Animated, "timing").mockImplementation(
      () =>
        ({
          start: (cb?: (r: { finished: boolean }) => void) => {
            ends.push(cb ?? (() => {}));
          },
          stop: () => {},
          reset: () => {},
        }) as unknown as Animated.CompositeAnimation,
    );
    const { result } = await renderHook(() =>
      useCardSwipe({
        canPrevious: true,
        canNext: true,
        go: () => {},
        reduceMotion: true,
      }),
    );
    const terminate = () =>
      result.current.panHandlers.onResponderTerminate?.({
        nativeEvent: {},
        touchHistory: {
          touchBank: [],
          numberActiveTouches: 0,
          indexOfSingleActiveTouch: -1,
          mostRecentTimeStamp: 0,
        },
      } as never);
    const translateX = result.current.style.transform[0]!.translateX;
    const valueOf = (v: Animated.Value) =>
      (v as unknown as { __getValue: () => number }).__getValue();
    translateX.setValue(40);
    await act(async () => terminate());
    expect(timing).toHaveBeenCalledTimes(1);
    // Cut short (a new swipe took over): the card is left to that swipe.
    await act(async () => ends[0]!({ finished: false }));
    expect(timing).toHaveBeenCalledTimes(1);
    expect(valueOf(translateX)).toBe(40);
    // Run to the end: back to rest, then the fade in.
    await act(async () => ends[0]!({ finished: true }));
    expect(valueOf(translateX)).toBe(0);
    expect(timing).toHaveBeenCalledTimes(2);
    expect(timing.mock.calls[1]![1]).toMatchObject({ toValue: 1 });
    timing.mockRestore();
  });
});

describe("Announcements (§10.2 item 4; RD-A6-29, RD-A6-71, RD-A6-119 to RD-A6-121)", () => {
  it("announce speaks words, queued behind what VoiceOver is saying, and skips empty ones", () => {
    announce("Saved");
    announce("");
    announce(null);
    announce("   ");
    expect(announced()).toEqual(["Saved"]);
    expect(announceMock()).toHaveBeenLastCalledWith("Saved", { queue: true });
    // Only the chart's readout replaces the speech in progress.
    announce("Day 1, 205 pounds", { queue: false });
    expect(announceMock()).toHaveBeenLastCalledWith("Day 1, 205 pounds", {
      queue: false,
    });
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });

  it("an error Banner is spoken when it appears and when its words change", async () => {
    const { rerender } = await render(
      <Providers>
        <Banner message="Couldn't save. Your numbers are kept." />
      </Providers>,
    );
    expect(announced()).toEqual(["Couldn't save. Your numbers are kept."]);
    await rerender(
      <Providers>
        <Banner message="Couldn't save. Your numbers are kept." />
      </Providers>,
    );
    expect(announced()).toHaveLength(1);
    await rerender(
      <Providers>
        <Banner message="Set 2 was already logged." />
      </Providers>,
    );
    expect(announced().at(-1)).toBe("Set 2 was already logged.");
  });

  it("an info Banner is read where it sits unless it reports a change", async () => {
    await render(
      <Providers>
        <Banner tone="info" message="Add the gym you train at to start." />
        <Banner tone="info" message="This is your only gym." />
      </Providers>,
    );
    expect(announced()).toEqual([]);
    await screen.unmount();
    await render(
      <Providers>
        <Banner tone="info" announce message="Restored." />
      </Providers>,
    );
    expect(announced()).toEqual(["Restored."]);
  });

  it("a Banner on a screen that isn't focused says nothing until it is", async () => {
    const tree = (focused: boolean, message: string) => (
      <Providers>
        <IsFocusedContext.Provider value={focused}>
          <Banner message={message} />
        </IsFocusedContext.Provider>
      </Providers>
    );
    const { rerender } = await render(tree(false, "Couldn't save."));
    await rerender(tree(false, "Couldn't save. Try again."));
    expect(announced()).toEqual([]);
    // Back on screen: the words it now shows, once.
    await rerender(tree(true, "Couldn't save. Try again."));
    await rerender(tree(true, "Couldn't save. Try again."));
    expect(announced()).toEqual(["Couldn't save. Try again."]);
  });

  it("the screen focus a Banner reads is expo-router's own", async () => {
    // useScreenFocused reads this context; useIsFocused must read it too,
    // or an SDK change has moved it and hidden screens would speak.
    const { result } = await renderHook(() => useIsFocused(), {
      wrapper: ({ children }) => (
        <IsFocusedContext.Provider value={false}>
          {children}
        </IsFocusedContext.Provider>
      ),
    });
    expect(result.current).toBe(false);
  });

  it("a field error is spoken when it appears, never while there is none", async () => {
    const { rerender } = await render(
      <Providers>
        <TextField label="Password" value="" error={null} />
      </Providers>,
    );
    expect(announced()).toEqual([]);
    await rerender(
      <Providers>
        <TextField label="Password" value="" error="Enter your password." />
      </Providers>,
    );
    expect(announced()).toEqual(["Enter your password."]);
    // Several errors at once are queued, so each is heard in turn.
    expect(announceMock()).toHaveBeenLastCalledWith("Enter your password.", {
      queue: true,
    });
  });

  it("the deload warning is never spoken while the lifter types, then once when they stop", async () => {
    jest.useFakeTimers();
    try {
      const warning = "A deload every 7 weeks never comes in a 6-week block.";
      function Form({ length }: { length: string }) {
        const cadence = useTyping();
        return (
          <>
            <NumberField
              label="Length (weeks)"
              value={length}
              onChangeText={() => {}}
              {...cadence.bind("length")}
            />
            <NumberField
              label="Deload every (weeks)"
              value="7"
              onChangeText={() => {}}
              {...cadence.bind("deload")}
            />
            {length ? (
              <AttentionText text={warning} typing={cadence.typing} />
            ) : null}
          </>
        );
      }
      const { rerender } = await render(
        <Providers>
          <Form length="" />
        </Providers>,
      );
      const length = screen.getByLabelText("Length (weeks)");
      const deload = screen.getByLabelText("Deload every (weeks)");
      await fireEvent(length, "focus");
      // Typed: the warning shows, but nothing is said while the field is
      // focused, however long it stays.
      await rerender(
        <Providers>
          <Form length="6" />
        </Providers>,
      );
      await act(async () => jest.advanceTimersByTime(WARNING_SETTLE_MS * 3));
      expect(announced()).toEqual([]);
      // Moving to the next field is still typing.
      await fireEvent(length, "blur");
      await fireEvent(deload, "focus");
      await act(async () => jest.advanceTimersByTime(WARNING_SETTLE_MS * 3));
      expect(announced()).toEqual([]);
      // Done: a second after the last field lets go, once.
      await fireEvent(deload, "blur");
      await act(async () => jest.advanceTimersByTime(WARNING_SETTLE_MS - 1));
      expect(announced()).toEqual([]);
      await act(async () => jest.advanceTimersByTime(1));
      expect(announced()).toEqual([warning]);
      await fireEvent(deload, "focus");
      await fireEvent(deload, "blur");
      await act(async () => jest.advanceTimersByTime(WARNING_SETTLE_MS * 3));
      expect(announced()).toEqual([warning]);
    } finally {
      jest.useRealTimers();
    }
  });

  it("the calls-failed line and the plan-check line are spoken once", async () => {
    const { rerender } = await render(
      <Providers>
        <CallsFailedLine
          message={PLAN_CHECK_COPY.todayCalls}
          onRetry={() => {}}
        />
        <PlanCheckFailed onRetry={() => {}} />
      </Providers>,
    );
    await rerender(
      <Providers>
        <CallsFailedLine
          message={PLAN_CHECK_COPY.todayCalls}
          onRetry={() => {}}
          retrying
        />
        <PlanCheckFailed onRetry={() => {}} retrying />
      </Providers>,
    );
    expect(announced().sort()).toEqual(
      [PLAN_CHECK_COPY.todayCalls, PLAN_CHECK_COPY.title].sort(),
    );
    assertIphoneWords(renderedText(), IPHONE_PURCHASE_FORBIDDEN);
  });

  it("a logged set is said as saved: weighted and bodyweight", () => {
    expect(loggedSetAnnouncement(1, { weightLbs: 255, reps: 5 })).toBe(
      "Set 1 logged, 255 pounds for 5.",
    );
    expect(loggedSetAnnouncement(3, { weightLbs: 102.5, reps: 8 })).toBe(
      "Set 3 logged, 102.5 pounds for 8.",
    );
    expect(loggedSetAnnouncement(2, { weightLbs: null, reps: 12 })).toBe(
      "Set 2 logged, 12 reps.",
    );
    // One rep is "1 rep", spoken and announced alike.
    expect(loggedSetAnnouncement(4, { weightLbs: null, reps: 1 })).toBe(
      "Set 4 logged, 1 rep.",
    );
    expect(setValueSpoken({ weightLbs: null, reps: 1 })).toBe("1 rep");
    expect(setValueSpoken({ weightLbs: 315, reps: 1 })).toBe(
      "315 pounds, 1 rep",
    );
    expect(setValueSpoken({ weightLbs: 225, reps: 3 })).toBe(
      "225 pounds, 3 reps",
    );
  });

  it("a chart point is spoken in words, never as × or ·", () => {
    const point = (setsLabel: string, deload = false) =>
      ({
        index: 0,
        x: 0,
        y: 0,
        value: 205,
        dateLabel: "Nov 3",
        setsLabel,
        deload,
      }) as Parameters<typeof pointSpoken>[0];
    expect(pointSpoken(point("205 × 5"), "lb")).toBe(
      "Nov 3, 205 pounds, 205 pounds for 5",
    );
    expect(pointSpoken(point("185 × 10 · 10 · 9"), "lb")).toBe(
      "Nov 3, 205 pounds, 185 pounds for 10, 10, 9",
    );
    expect(
      pointSpoken(point("185 × 8 · 190 × 7 + 102.5 × 6", true), "lb"),
    ).toBe(
      "Nov 3, 205 pounds, 185 pounds for 8, 190 pounds for 7, plus 102.5 pounds for 6, deload week",
    );
    expect(pointSpoken(point("20 · 20 reps"), "reps")).toBe(
      "Nov 3, 205 reps, 20, 20 reps",
    );
    expect(pointSpoken(point(""), "lb")).toBe("Nov 3, 205 pounds");
  });
});

describe("Groups (§10.2 item 5; RD-A6-30, RD-A6-117)", () => {
  const segmented = () => (
    <Providers>
      <SegmentedControl
        label="Trend"
        options={[
          { value: "e1rm", label: "e1RM", locked: true },
          { value: "reps", label: "Reps" },
        ]}
        value="reps"
        onChange={() => {}}
      />
    </Providers>
  );

  it("on iOS a segmented control's segments are buttons with their selected state, in a tab bar", async () => {
    expect(Platform.OS).toBe("ios");
    await render(segmented());
    // React Native gives `tab` and `tablist` no iOS trait (RN 0.88
    // accessibilityPropsConversions.h): a segment is a button, so VoiceOver
    // says it can be tapped, and the row carries the tab-bar trait. The row
    // is a container, not an element, so each segment stays reachable.
    const row = screen.getByLabelText("Trend");
    expect(row.props.accessibilityRole).toBe("tabbar");
    expect(row.props.accessible).toBeFalsy();
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
    expect(within(row).getAllByRole("button")).toHaveLength(2);
    expect(
      screen.getByRole("button", { name: "Reps" }).props.accessibilityState,
    ).toMatchObject({ selected: true });
    expect(
      screen.getByRole("button", { name: "e1RM, part of Pro" }).props
        .accessibilityState,
    ).toMatchObject({ selected: false });
  });

  it("on Android it stays a tab list of tabs", async () => {
    jest.replaceProperty(Platform, "OS", "android");
    await render(segmented());
    expect(screen.getByLabelText("Trend").props.accessibilityRole).toBe(
      "tablist",
    );
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(
      screen.getByRole("tab", { name: "Reps" }).props.accessibilityState,
    ).toMatchObject({ selected: true });
  });

  it("the week strip's days and the pickers' muscle groups follow the same roles", async () => {
    for (const os of ["ios", "android"] as const) {
      jest.replaceProperty(Platform, "OS", os);
      const tab = os === "ios" ? "button" : "tab";
      await render(
        <Providers>
          <WeekStrip
            week={week()}
            selectedIso="2026-11-24"
            onSelect={() => {}}
          />
          <PickerChip label="Chest" selected onPress={() => {}} />
        </Providers>,
      );
      const days = screen.getByTestId("week-strip-days");
      expect(days.props.accessibilityRole).toBe(
        os === "ios" ? "tabbar" : "tablist",
      );
      expect(within(days).getAllByRole(tab)).toHaveLength(7);
      expect(
        screen.getByRole(tab, { name: "Tue, Nov 24, today, Upper A, planned" })
          .props.accessibilityState,
      ).toMatchObject({ selected: true });
      expect(
        screen.getByRole(tab, { name: "Chest" }).props.accessibilityState,
      ).toMatchObject({ selected: true });
      await screen.unmount();
      jest.restoreAllMocks();
    }
  });

  it("a goal ring is one element with its words, and an unmeasured goal says no number", async () => {
    for (const percent of [86, null]) {
      await render(
        <Providers>
          <Ring
            value={goalRingValue(percent)}
            label={goalRingLabel(percent)}
            accessibilityLabel={goalRingSpoken(percent)}
          />
        </Providers>,
      );
      const ring = screen.getByTestId("ring");
      expect(ring.props.accessible).toBe(true);
      expect(ring.props.accessibilityValue).toBeUndefined();
      if (percent === null) {
        expect(ring.props.accessibilityLabel).not.toMatch(/\d/);
      } else {
        expect(ring.props.accessibilityLabel).toBe("86 percent of goal");
      }
      await screen.unmount();
    }
  });

  it("a one-choice chip group is a labelled radio group with checked radios", async () => {
    await render(
      <Providers>
        <ChipGroup
          label="Category"
          options={[
            { value: "bug", label: "Bug" },
            { value: "idea", label: "Idea" },
          ]}
          selected={["idea"]}
          onToggle={() => {}}
        />
      </Providers>,
    );
    expect(screen.getByLabelText("Category").props.accessibilityRole).toBe(
      "radiogroup",
    );
    expect(
      screen.getByRole("radio", { name: "Idea" }).props.accessibilityState,
    ).toMatchObject({ checked: true });
    expect(
      screen.getByRole("radio", { name: "Bug" }).props.accessibilityState,
    ).toMatchObject({ checked: false });
  });

  it("a several-choice chip group is labelled checkboxes; a row layout is a radio group too", async () => {
    await render(
      <Providers>
        <ChipGroup
          label="Secondary muscles"
          options={[
            { value: "triceps", label: "Triceps" },
            { value: "shoulders", label: "Shoulders" },
          ]}
          selected={["triceps", "shoulders"]}
          onToggle={() => {}}
          multiple
        />
        <ChipGroup
          label="Muscle"
          layout="row"
          options={[{ value: "all", label: "All" }]}
          selected={["all"]}
          onToggle={() => {}}
        />
      </Providers>,
    );
    expect(screen.getByLabelText("Secondary muscles")).toBeTruthy();
    for (const name of ["Triceps", "Shoulders"]) {
      expect(
        screen.getByRole("checkbox", { name }).props.accessibilityState,
      ).toMatchObject({ checked: true });
    }
    expect(screen.queryAllByRole("radio", { name: "Triceps" })).toHaveLength(0);
    expect(screen.getByLabelText("Muscle").props.accessibilityRole).toBe(
      "radiogroup",
    );
  });
});

const week = (): ThisWeekDto => {
  const labels: [string, string, string][] = [
    ["2026-11-23", "Mon", "23"],
    ["2026-11-24", "Tue", "24"],
    ["2026-11-25", "Wed", "25"],
    ["2026-11-26", "Thu", "26"],
    ["2026-11-27", "Fri", "27"],
    ["2026-11-28", "Sat", "28"],
    ["2026-11-29", "Sun", "29"],
  ];
  const days: ThisWeekDay[] = labels.map(([iso, wd, n]) => ({
    dateIso: iso,
    weekday: wd,
    dayOfMonth: n,
    dayLabel: `${wd}, Nov ${n}`,
    isToday: iso === "2026-11-24",
    isPast: iso < "2026-11-24",
    workout:
      iso === "2026-11-24"
        ? {
            sessionId: "s-upper",
            scheduledFor: iso,
            sessionName: "Upper A",
            state: "upcoming",
            loggedSessionId: null,
            movedFrom: null,
            adjustable: true,
            exercises: [],
          }
        : null,
    skipped: [],
  }));
  return {
    mesocycleId: "m-1",
    weekNumber: 3,
    lengthWeeks: 5,
    rangeLabel: "Nov 23 – 29",
    scheduledDeloadWeek: false,
    today: "2026-11-24",
    days,
    blockedReason: null,
  } as ThisWeekDto;
};

describe("Dynamic Type (§10.2 item 6; RD-A6-31, RD-A6-109, RD-A6-110)", () => {
  it("accessibility sizes start at 1.35", () => {
    expect(LARGE_TEXT_SCALE).toBe(1.35);
    expect(isLargeText(1)).toBe(false);
    expect(isLargeText(1.34)).toBe(false);
    expect(isLargeText(1.35)).toBe(true);
    expect(isLargeText(Number.NaN)).toBe(false);
  });

  it("week cells: three lines at ordinary sizes; two (letter, date) at 1.35, with the session in the spoken label", async () => {
    await render(
      <Providers>
        <WeekStrip week={week()} selectedIso="2026-11-24" onSelect={() => {}} />
      </Providers>,
    );
    expect(screen.getByText("Tue")).toBeTruthy();
    expect(screen.getByText("Upper A")).toBeTruthy();
    expect(screen.getAllByText("Rest")).toHaveLength(6);
    await screen.unmount();

    mockFontScale = LARGE_TEXT_SCALE;
    await render(
      <Providers>
        <WeekStrip week={week()} selectedIso="2026-11-24" onSelect={() => {}} />
      </Providers>,
    );
    expect(screen.queryByText("Tue")).toBeNull();
    expect(screen.queryByText("Upper A")).toBeNull();
    expect(screen.queryByText("Rest")).toBeNull();
    expect(screen.getAllByText("T")).toHaveLength(2);
    expect(screen.getByText("24")).toBeTruthy();
    expect(
      screen.getByRole("button", {
        name: "Tue, Nov 24, today, Upper A, planned",
      }),
    ).toBeTruthy();
    // Two digits always fit one line: the cells' text stops growing at 1.6×.
    expect(screen.getByText("24").props.maxFontSizeMultiplier).toBe(
      WEEK_CELL_MAX_SCALE,
    );
    assertIphoneWords(renderedText(), IPHONE_PURCHASE_FORBIDDEN);
  });

  it("record tiles go one per row at 1.35, two across below", () => {
    const tiles = ["best", "e1rm", "reps", "volume"];
    expect(tileRows(tiles, false)).toEqual([
      ["best", "e1rm"],
      ["reps", "volume"],
    ]);
    expect(tileRows(tiles, true)).toEqual([
      ["best"],
      ["e1rm"],
      ["reps"],
      ["volume"],
    ]);
    expect(tileRows(["best", "e1rm", "reps"], false)).toEqual([
      ["best", "e1rm"],
      ["reps"],
    ]);
  });

  it("the step chip never truncates at 1.35; the set numerals' column may grow", async () => {
    for (const scale of [1, LARGE_TEXT_SCALE]) {
      mockFontScale = scale;
      await render(
        <Providers>
          <StepChip equipment="barbell" step={5} onChange={() => {}} />
        </Providers>,
      );
      const label = screen.getByText(/⌄/);
      expect(label.props.numberOfLines).toBe(scale >= 1.35 ? undefined : 1);
      await screen.unmount();
    }
    expect(setNumeralStyle(false)).toEqual({ width: 52 });
    expect(setNumeralStyle(true)).toEqual({ minWidth: 52 });
  });

  it("the trend chart keeps three labels on each axis at 1.35", () => {
    const pts: TrendPointDto[] = Array.from({ length: 12 }, (_, i) => ({
      dateIso: `2026-10-${String(i + 1).padStart(2, "0")}`,
      dateLabel: `Day ${i + 1}`,
      value: 200 + i * 5,
      setsLabel: "",
      scheduledDeload: false,
    })) as TrendPointDto[];
    const g = chartGeometry(pts, 360);
    expect(axisLabels(g, false)).toEqual({
      xLabels: g.xLabels,
      yTicks: g.ticks,
    });
    const large = axisLabels(g, true);
    expect(large.xLabels.map((l) => l.label)).toEqual([
      "Day 1",
      "Day 6",
      "Day 12",
    ]);
    expect(large.yTicks.length).toBeLessThanOrEqual(3);
    expect(large.yTicks[0]).toEqual(g.ticks[0]);
    expect(large.yTicks.at(-1)).toEqual(g.ticks.at(-1));
  });
});

describe("Targets (§10.2 item 7; RD-A6-32)", () => {
  it("the section label's action is 44 points tall, and the row keeps its height", async () => {
    await render(
      <Providers>
        <SectionLabel action={{ label: "See all", onPress: () => {} }}>
          Goals
        </SectionLabel>
      </Providers>,
    );
    const style = flat(screen.getByTestId("section-label-action").props.style);
    expect(SECTION_ACTION_HEIGHT).toBe(44);
    expect(style.minHeight).toBe(44);
    expect(style.marginVertical).toBe(-10);
  });

  it("the exercise actions sit 8 points apart", async () => {
    await render(
      <Providers>
        <ExerciseActionsRow
          card={card()}
          workout={workout()}
          busy={false}
          onAction={() => {}}
        />
      </Providers>,
    );
    expect(flat(screen.getByTestId("exercise-actions").props.style).gap).toBe(
      8,
    );
  });

  it("week cells: the touch area is the Pressable alone, 8 points from the next; the look reaches 3 past each side", async () => {
    await render(
      <Providers>
        <WeekStrip week={week()} selectedIso="2026-11-24" onSelect={() => {}} />
      </Providers>,
    );
    const days = screen.getByTestId("week-strip-days");
    const row = StyleSheet.flatten(days.props.style);
    expect(row).toMatchObject({
      flexDirection: "row",
      gap: WEEK_TOUCH_GAP,
      marginHorizontal: -WEEK_CELL_OVERHANG,
    });
    expect(WEEK_TOUCH_GAP).toBe(8);
    const cells = within(days).getAllByRole("button");
    expect(cells).toHaveLength(7);
    for (const pressable of cells) {
      // The touch area is the Pressable's own frame: no slop, no margins.
      const frame = StyleSheet.flatten(pressable.props.style);
      expect(pressable.props.hitSlop).toBeUndefined();
      expect(frame).toMatchObject({ flex: 1, minHeight: 72 });
      expect(frame.marginHorizontal ?? 0).toBe(0);
      expect(frame.margin ?? 0).toBe(0);
    }
    // The drawn cell overhangs its Pressable and takes no touches: the New
    // Architecture hit-tests a child outside its parent, so without this
    // the overhang would close the gap between touch areas to 2 points.
    const drawn = screen.getByTestId("week-day-cell-2026-11-24");
    expect(drawn.props.pointerEvents).toBe("none");
    const look = StyleSheet.flatten(drawn.props.style);
    expect(look.marginHorizontal).toBe(-WEEK_CELL_OVERHANG);
    // Geometry: on a 390-point phone the card's content is 326 points
    // (16 of screen and 16 of card padding each side). The row reaches 3
    // past it on each side; seven touch areas share it with six 8-point gaps.
    const rowWidth = 326 - 2 * (row.marginHorizontal as number);
    const touch = (rowWidth - 6 * (row.gap as number)) / 7;
    expect(touch).toBeCloseTo(40.57, 2);
    // The look is 3 wider each side, so the drawn gap stays 2.
    const lookWidth = touch - 2 * (look.marginHorizontal as number);
    expect((row.gap as number) - (lookWidth - touch)).toBe(2);
  });

  it("a chart touch selects the nearest point within its 44-point column", () => {
    const at = (n: number, width: number) =>
      chartGeometry(
        Array.from({ length: n }, (_, i) => ({
          dateIso: `2026-10-${i + 1}`,
          dateLabel: `D${i + 1}`,
          value: 100 + i,
          setsLabel: "",
          scheduledDeload: false,
        })) as TrendPointDto[],
        width,
      );
    // Dense: points 28 apart, every touch picks the nearest.
    const dense = at(20, 360);
    expect(dense.spacing).toBeLessThan(TOUCH_COLUMN);
    expect(touchedPoint(dense, dense.points[3].x + 13)).toBe(3);
    expect(touchedPoint(dense, dense.points[3].x + 15)).toBe(4);
    // Sparse: a touch between two columns selects nothing.
    const sparse = at(2, 360);
    expect(sparse.spacing).toBeGreaterThan(TOUCH_COLUMN);
    expect(touchedPoint(sparse, sparse.points[0].x + 22)).toBe(0);
    expect(touchedPoint(sparse, sparse.points[0].x + 23)).toBeNull();
    expect(touchedPoint(sparse, sparse.points[1].x - 20)).toBe(1);
  });
});

describe("Reduce Transparency (§10.2 item 2)", () => {
  it("no screen uses the translucent glass color; floating chrome uses glassSolid", () => {
    const root = path.resolve(__dirname, "../src");
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.tsx?$/.test(e.name)) {
          const src = fs.readFileSync(p, "utf8");
          if (/colors\.glass\b(?!Solid)/.test(src)) {
            offenders.push(path.relative(root, p));
          }
        }
      }
    };
    walk(root);
    expect(offenders).toEqual([]);
  });
});
