/**
 * Overload 2.0 A6 PR 1 (spec §7.1, §7.3, §9.3; RD-A6-14, RD-A6-15): the
 * shared words the iPhone will read, checked against what it shows today, and
 * the rendered-text scan the screen tests use.
 */
import { Text, View } from "react-native";
import { render } from "@testing-library/react-native";
import { FREE_ALWAYS } from "@overload/shared/billing/features";
import {
  assertIphoneWords,
  IPHONE_PLAN_STATE_FORBIDDEN,
  IPHONE_PURCHASE_FORBIDDEN,
} from "@overload/shared/billing/iphone-words";
import {
  LOCK_COPY,
  PLAN_CHECK_COPY,
  PRO_NOTE,
} from "@overload/shared/entitlements/copy";
import { BILLING_FOOTNOTE } from "../src/account/plan-model";
import { TREND_LOCKED_COPY } from "../src/exercise-history/history-model";
import { HISTORY_PRO_NOTE } from "../src/exercise-history/ExerciseHistoryScreen";
import { TODAY_PRO_NOTE } from "../src/today/today-calls";
import {
  CARD_INSIGHT_ERROR,
  CARD_PRO_NOTE,
  SUMMARY_PRO_NOTE,
} from "../src/workout/insight-model";
import { SUMMARY_CALLS_ERROR } from "../src/workout/summary-model";
import { renderedText } from "./support/rendered-text";

describe("the shared words equal what the iPhone shows today", () => {
  it("each Pro note, lock line and calls error the app ships is the shared sentence", () => {
    expect(TODAY_PRO_NOTE).toBe(PRO_NOTE.todayPlan.message);
    expect(CARD_PRO_NOTE).toBe(PRO_NOTE.exerciseCard.message);
    expect(SUMMARY_PRO_NOTE).toBe(PRO_NOTE.dayComplete.message);
    expect(HISTORY_PRO_NOTE).toBe(PRO_NOTE.exerciseHistory.message);
    expect(TREND_LOCKED_COPY).toBe(LOCK_COPY.trend);
    expect(CARD_INSIGHT_ERROR).toBe(PLAN_CHECK_COPY.card);
    expect(SUMMARY_CALLS_ERROR).toBe(PLAN_CHECK_COPY.summary);
  });

  it("Free always includes is the shared list, in the shipped three rows", () => {
    expect(FREE_ALWAYS).toEqual([
      "Logging every set",
      "Your full history",
      "Your data export",
    ]);
  });

  it("the footer and the Free rows carry no purchase word", () => {
    for (const w of [BILLING_FOOTNOTE, ...FREE_ALWAYS]) {
      expect(() => assertIphoneWords(w)).not.toThrow();
    }
  });
});

describe("renderedText scans the whole screen (spec §7.3)", () => {
  it("finds a purchase word nested in a row, and in a spoken label", async () => {
    await render(
      <View>
        <Text>
          Your plan <Text>Subscribe today</Text>
        </Text>
      </View>,
    );
    expect(renderedText()).toContain("Subscribe today");
    expect(() =>
      assertIphoneWords(renderedText(), IPHONE_PURCHASE_FORBIDDEN),
    ).toThrow(/subscribe/);
    expect(() =>
      assertIphoneWords(renderedText(), IPHONE_PLAN_STATE_FORBIDDEN),
    ).toThrow(/subscribe/);

    await render(
      <View accessibilityLabel="Buy Pro">
        <Text>Logging every set</Text>
      </View>,
    );
    expect(() => assertIphoneWords(renderedText())).toThrow(/buy/);
  });

  it("passes a clean screen, and lets plan-state words name a subscription", async () => {
    await render(
      <View>
        <Text>Pro — cancellation scheduled</Text>
        <Text>Your subscription ends on Jan 7.</Text>
      </View>,
    );
    expect(() =>
      assertIphoneWords(renderedText(), IPHONE_PLAN_STATE_FORBIDDEN),
    ).not.toThrow();
    expect(() =>
      assertIphoneWords(renderedText(), IPHONE_PURCHASE_FORBIDDEN),
    ).toThrow(/subscribe/);
  });

  it("reads a Text node's pieces as one run, so a split word is still caught (RD-A6-57)", async () => {
    const unit = "month";
    await render(
      <View>
        <Text>
          Up<Text>grade</Text>
        </Text>
        <Text>Billed per {unit}</Text>
        <Text>
          {4}/{"mo"}
        </Text>
      </View>,
    );
    const text = renderedText();
    expect(text).toContain("Upgrade");
    expect(text).toContain("Billed per month");
    expect(text).toContain("4/mo");
    expect(() => assertIphoneWords(text)).toThrow(/upgrade/);
    expect(() => assertIphoneWords("Billed per month")).toThrow(/rate/);
  });

  it("puts separate Text nodes on separate lines", async () => {
    await render(
      <View>
        <Text>Logging every set</Text>
        <Text>Your full history</Text>
      </View>,
    );
    expect(renderedText()).toBe("Logging every set\nYour full history");
  });
});
