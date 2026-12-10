/**
 * Overload 2.0 A6 PR 6, iPhone accessibility (spec §10.2, §15 "Accessibility";
 * RD-A6-28 to RD-A6-32, RD-A6-109 to RD-A6-112): Increase Contrast swaps the
 * palette, Bold Text raises weights, Reduce Motion changes the sheets' and
 * the swipe's animation, announcements fire, groups expose their role and
 * state, the listed layouts reflow at accessibility sizes, and the listed
 * targets reach 44 points with 8 between them. Everything here is React
 * Native core, so it ships by OTA; the device checks stay with the owner.
 */
import fs from "node:fs";
import path from "node:path";
import { AccessibilityInfo, Animated, Text as RNText } from "react-native";
import { act, render, renderHook, screen } from "@testing-library/react-native";
import {
  assertIphoneWords,
  IPHONE_PURCHASE_FORBIDDEN,
} from "@overload/shared/billing/iphone-words";
import { increasedContrast } from "@overload/shared/design/contrast-mode";
import { colors as tokenColors } from "@overload/shared/design/tokens";
import { PLAN_CHECK_COPY } from "@overload/shared/entitlements/copy";
import type {
  ThisWeekDay,
  ThisWeekDto,
} from "@overload/shared/contracts/schedule";
import type { TrendPointDto } from "@overload/shared/contracts/exercise-history";
import { WhatsNewSheetView } from "../src/account/WhatsNewSheet";
import {
  axisLabels,
  chartGeometry,
  touchedPoint,
  TOUCH_COLUMN,
} from "../src/exercise-history/chart-model";
import { tileRows } from "../src/exercise-history/history-model";
import { CallsFailedLine } from "../src/insights/CallsFailedLine";
import { WeekStrip } from "../src/today/WeekSchedule";
import { announce } from "../src/ui/announce";
import { Banner } from "../src/ui/Banner";
import { ChipGroup } from "../src/ui/ChipGroup";
import {
  isLargeText,
  LARGE_TEXT_SCALE,
  setNumeralStyle,
  WEEK_CELL_MAX_SCALE,
} from "../src/ui/dynamic-type";
import { PlanCheckFailed } from "../src/ui/PlanCheckFailed";
import { SECTION_ACTION_HEIGHT, SectionLabel } from "../src/ui/SectionLabel";
import { SegmentedControl } from "../src/ui/SegmentedControl";
import { Text } from "../src/ui/Text";
import { TextField } from "../src/ui/TextField";
import { buildTheme, fontFamily } from "../src/ui/theme";
import { useTheme } from "../src/ui/ThemeProvider";
import { sheetAnimation } from "../src/ui/useReduceMotion";
import { AllExercisesSheet } from "../src/workout/AllExercisesSheet";
import { useCardSwipe } from "../src/workout/card-swipe";
import { ExerciseActionsRow } from "../src/workout/ExerciseActionsRow";
import { loggedSetAnnouncement } from "../src/workout/labels";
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

const announced = () =>
  (AccessibilityInfo.announceForAccessibility as jest.Mock).mock.calls.map(
    (c) => c[0] as string,
  );

/** Every listener registered, by event, so a test can flip a setting. */
function captureSettings(initial: Partial<Record<string, boolean>> = {}) {
  const listeners = new Map<string, (v: boolean) => void>();
  jest
    .spyOn(AccessibilityInfo, "addEventListener")
    .mockImplementation((event, l) => {
      listeners.set(event as string, l as (v: boolean) => void);
      return { remove: () => {} } as ReturnType<
        typeof AccessibilityInfo.addEventListener
      >;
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
  return (event: string, value: boolean) => listeners.get(event)?.(value);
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
  (AccessibilityInfo.announceForAccessibility as jest.Mock).mockClear();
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

  it("no modal in src slides without following Reduce Motion", () => {
    const root = path.resolve(__dirname, "../src");
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.tsx?$/.test(e.name)) {
          const src = fs.readFileSync(p, "utf8");
          for (const m of src.matchAll(/animationType=("[^"]*"|\{[^}]*\})/g)) {
            const v = m[1];
            const ok =
              v === '"fade"' ||
              v === '"none"' ||
              /sheetAnimation\(|reduceMotion/.test(v);
            if (!ok) offenders.push(`${path.relative(root, p)}: ${v}`);
          }
        }
      }
    };
    walk(root);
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
});

describe("Announcements (§10.2 item 4; RD-A6-29, RD-A6-71)", () => {
  it("announce speaks words and skips empty ones", () => {
    announce("Saved");
    announce("");
    announce(null);
    announce("   ");
    expect(announced()).toEqual(["Saved"]);
  });

  it("a Banner is spoken when it appears and when its words change", async () => {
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
  });
});

describe("Groups (§10.2 item 5; RD-A6-30)", () => {
  it("a segmented control is a labelled tablist of tabs with their selected state", async () => {
    await render(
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
      </Providers>,
    );
    // A group container is not itself a VoiceOver element, so it is found by
    // its label (Testing Library's role query finds only elements).
    expect(screen.getByLabelText("Trend").props.accessibilityRole).toBe(
      "tablist",
    );
    expect(screen.getAllByRole("tab")).toHaveLength(2);
    expect(
      screen.getByRole("tab", { name: "Reps" }).props.accessibilityState,
    ).toMatchObject({ selected: true });
    expect(
      screen.getByRole("tab", { name: "e1RM, part of Pro" }).props
        .accessibilityState,
    ).toMatchObject({ selected: false });
    expect(screen.queryAllByRole("button")).toHaveLength(0);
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
      screen.getByRole("tab", { name: "Tue, Nov 24, today, Upper A, planned" }),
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

  it("week cells keep 8 points between their touch areas, and their look reaches 3 past each side", async () => {
    await render(
      <Providers>
        <WeekStrip week={week()} selectedIso="2026-11-24" onSelect={() => {}} />
      </Providers>,
    );
    const days = screen.getByTestId("week-strip-days");
    expect(days.props.accessibilityRole).toBe("tablist");
    const list = flat(days.props.style);
    expect(list).toMatchObject({ gap: 8, marginHorizontal: -3 });
    const cell = flat(
      screen.getByTestId("week-day-cell-2026-11-24").props.style,
    );
    expect(cell.marginHorizontal).toBe(-3);
    // The drawn gap is unchanged: 8 between touch areas, less 3 + 3.
    expect(8 - 3 - 3).toBe(2);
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
