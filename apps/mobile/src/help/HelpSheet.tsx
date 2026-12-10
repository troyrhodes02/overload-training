import { Suspense, lazy, useState, type ReactNode } from "react";
import { Modal, Pressable, ScrollView, View } from "react-native";
import { icons } from "@overload/shared/design/icons";
import { HELP_COPY } from "@overload/shared/help/copy";
import {
  HELP_CONTEXTS,
  callHelp,
  type CallHelpInput,
  type HelpContextId,
} from "@overload/shared/help/contextual";
import { sheetAnimation, useReduceMotion } from "../ui/useReduceMotion";
import { Skeleton } from "../ui/Skeleton";
import { Symbol } from "../ui/Symbol";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { CallHelpView } from "./CallHelpView";
import { HelpActionButton } from "./HelpActionButton";

/** Where a sheet was opened: inside a workout, or on any other screen. */
export type HelpPlace = "workout" | "page";

/**
 * The catalogue's parts, loaded on demand (RD-A5-52, RD-A5-105): the module
 * is required on the first open, never on the workout's path, so the 62
 * articles are evaluated only when a sheet shows article text. Metro ships
 * one bundle, so this defers work, not bytes (the OVE-252 inline-require
 * pattern; `import()` is not available to the test runner).
 */
type SheetParts = typeof import("./HelpSheetCatalog");
let parts: Promise<SheetParts> | null = null;
export const loadHelpSheetParts = (): Promise<SheetParts> =>
  (parts ??= new Promise<SheetParts>((resolve) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    resolve(require("./HelpSheetCatalog") as SheetParts);
  }));
const loadParts = loadHelpSheetParts;
const LazyTitle = lazy(() =>
  loadParts().then((m) => ({ default: m.SheetArticleTitle })),
);
const LazyArticleRow = lazy(() =>
  loadParts().then((m) => ({ default: m.SheetArticleRow })),
);
const LazySummary = lazy(() =>
  loadParts().then((m) => ({ default: m.SheetSummary })),
);
const LazyArticle = lazy(() =>
  loadParts().then((m) => ({ default: m.SheetArticle })),
);

/** One line while article text loads (design §17). */
function Loading() {
  return (
    <View testID="help-sheet-loading" accessibilityLabel="Loading">
      <Skeleton width="75%" height={20} />
    </View>
  );
}

/** A 36-point capsule with a 44-point target: the sheet's ✕ and back. */
function Capsule({
  symbol,
  label,
  onPress,
}: {
  symbol: string;
  label: string;
  onPress: () => void;
}) {
  const { colors, controlHeight, radius } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={4}
      style={{
        width: controlHeight.touchMin,
        height: controlHeight.touchMin,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {({ pressed }) => (
        <View
          style={{
            width: 36,
            height: 36,
            borderRadius: radius.full,
            borderWidth: 1,
            borderColor: colors.edge,
            backgroundColor: pressed
              ? colors.surfaceInset
              : colors.surfaceRaised,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Symbol
            name={symbol as never}
            size={15}
            color={colors.textSecondary}
          />
        </View>
      )}
    </Pressable>
  );
}

/**
 * HelpSheet on iPhone (Overload 2.0 A5, design §12 CX1–CX3, §21, §25; spec
 * §11.2; `p3t-workoutHelp-*`). An RN `Modal` page sheet over the current
 * screen, as All exercises is, so the router never moves: the workout stays
 * exactly where it was underneath. VoiceOver is held inside it
 * (`accessibilityViewIsModal`), and closing returns focus to the "?" that
 * opened it (HelpButton). Reduce Motion: it fades instead of sliding. The
 * surface is the solid background with no blur, which is also the Reduce
 * Transparency look.
 *
 * Its first page is the call's explanation (CX1, from `callHelp` and the call
 * the server already returned) or a context's summary and first steps (CX3).
 * The article opens on an inner page of the same sheet, with Related pushing
 * further and Back returning; there is no deep link, tour or contact link
 * inside it (RD-A5-9). The explanation renders at once; article text loads
 * on demand behind a one-line placeholder (RD-A5-52).
 */
export function HelpSheet({
  visible,
  context,
  call,
  place,
  onClose,
  onDismiss,
}: {
  visible: boolean;
  context: HelpContextId;
  /** The call as the screen shows it (CX1); null for a CX3 context. */
  call: CallHelpInput | null;
  place: HelpPlace;
  onClose: () => void;
  /** iOS: the sheet has finished leaving (focus goes back to the "?"). */
  onDismiss?: () => void;
}) {
  const { colors, spacing } = useTheme();
  const reduceMotion = useReduceMotion();
  const [stack, setStack] = useState<string[]>([]);
  const ctx = HELP_CONTEXTS[context];
  const model = call ? callHelp(call) : null;
  const firstArticleId = model?.articleId ?? ctx.articleId;
  const openId = stack.length > 0 ? stack[stack.length - 1] : null;
  const push = (id: string) => setStack((s) => [...s, id]);
  const pop = () => setStack((s) => s.slice(0, -1));
  const close = () => {
    setStack([]);
    onClose();
  };

  const closeLabel = place === "workout" ? HELP_COPY.backToSet : HELP_COPY.done;
  const closeAction = (
    <HelpActionButton
      kind="primary"
      label={closeLabel}
      onPress={close}
      stretch
    />
  );

  let title: ReactNode;
  let body: ReactNode;
  if (openId) {
    title = (
      <Suspense
        fallback={<Text variant="title2">{HELP_COPY.helpArticle}</Text>}
      >
        <LazyTitle articleId={openId} fallback={HELP_COPY.helpArticle} />
      </Suspense>
    );
    body = (
      <>
        <Suspense fallback={<Loading />}>
          <LazyArticle articleId={openId} onOpen={push} />
        </Suspense>
        {closeAction}
      </>
    );
  } else if (model) {
    title = (
      <Text variant="title2" accessibilityRole="header">
        {model.title}
      </Text>
    );
    body = (
      <>
        <CallHelpView model={model} />
        <Suspense fallback={<Loading />}>
          <LazyArticleRow articleId={model.articleId} onOpen={push} />
        </Suspense>
        {closeAction}
      </>
    );
  } else {
    title = (
      <Suspense
        fallback={
          <Text variant="title2" accessibilityRole="header">
            {ctx.label}
          </Text>
        }
      >
        <LazyTitle articleId={firstArticleId} fallback={ctx.label} />
      </Suspense>
    );
    body = (
      <>
        <Suspense fallback={<Loading />}>
          <LazySummary articleId={firstArticleId} />
        </Suspense>
        <HelpActionButton
          kind="tinted"
          symbol={icons.readGuide.sf}
          label={HELP_COPY.readFullGuide}
          onPress={() => push(firstArticleId)}
          stretch
        />
      </>
    );
  }

  return (
    <Modal
      visible={visible}
      animationType={sheetAnimation(reduceMotion)}
      presentationStyle="pageSheet"
      onRequestClose={close}
      onDismiss={onDismiss}
    >
      <View
        testID="help-sheet"
        accessibilityViewIsModal
        style={{ flex: 1, backgroundColor: colors.background }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: spacing.sm,
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.lg,
            paddingBottom: spacing.sm,
          }}
        >
          {openId ? (
            // The shared icon map has no back concept; this is the SF
            // Symbol the iPhone's other backs draw (PlanScreen's week pager).
            <Capsule
              symbol="chevron.left"
              label={HELP_COPY.back}
              onPress={pop}
            />
          ) : null}
          <View style={{ flex: 1, paddingTop: spacing.xs + 2 }}>{title}</View>
          <Capsule
            symbol={icons.close.sf}
            label={HELP_COPY.close}
            onPress={close}
          />
        </View>
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.sm,
            paddingBottom: spacing.xxl,
            gap: spacing.lg,
          }}
        >
          {body}
        </ScrollView>
      </View>
    </Modal>
  );
}
