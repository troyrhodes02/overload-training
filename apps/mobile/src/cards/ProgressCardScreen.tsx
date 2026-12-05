import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, Switch, useWindowDimensions, View } from "react-native";
import { Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type {
  CardSourceDto,
  WorkoutCardSetsDto,
} from "@overload/shared/contracts/cards";
import { CARD_COPY } from "@overload/shared/cards/copy";
import {
  CARD_DEFAULT_SELECTION,
  cardFileName,
  cardImageFormat,
  cardLines,
  cardSummary,
  formatCardSet,
  sameCardContent,
  type CardSelection,
} from "@overload/shared/cards/content";
import {
  useGoalCardSource,
  useRefreshCardSource,
  useSetCardSource,
  useWorkoutCardSets,
} from "../api/cards";
import { ApiError } from "../api/errors";
import { hasScreenshotModules } from "../account/native-picker";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SegmentedControl } from "../ui/SegmentedControl";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Text } from "../ui/Text";
import { useModalClose } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import { headerActions } from "../ui/stackOptions";
import { changeFailureMessage } from "../workout/messages";
import {
  CardCanvas,
  type CardCanvasHandle,
  type CardCanvasStatus,
} from "./CardCanvas";
import { cardPreviewSize } from "./card-model";
import type { CardPhotoResult } from "./card-photo";
import { clearCardFiles, shareCardImage } from "./card-share";

/**
 * The progress card modal (Pitch 28 design §15 M2–M3, spec §7.2, RD-15): one
 * route with an internal step for the set flow. Reads only; nothing here
 * writes to the account. The image exists only in memory and, for the moment
 * the share sheet is open, in one temporary cache file.
 */

type PickPhoto = () => Promise<CardPhotoResult>;

/** The photo picker, or null on a build without the native modules. */
/** The still backgrounds offered until R1's redesign (OVE-302). */
const CARD_STYLES = ["dark", "light", "photo"] as const;
type CardStyle = (typeof CARD_STYLES)[number];
const CARD_DEFAULT_STYLE: CardStyle = "dark";

export function loadCardPhotoPicker(
  available: () => boolean = hasScreenshotModules,
): PickPhoto | null {
  if (!available()) return null;
  // Required only when the native modules exist (the OVE-252 pattern).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("./card-photo").pickCardPhoto;
}

/** Which "can't make a card" text an API error stands for, if any. */
function unavailableText(
  error: unknown,
  kind: "goal" | "workout" | "set",
): string | null {
  if (!(error instanceof ApiError)) return null;
  if (error.code === "not_found") return CARD_COPY.gone;
  if (error.code === "invalid_state_transition") {
    return kind === "goal" ? CARD_COPY.notReached : CARD_COPY.notFinished;
  }
  return null;
}

export function ProgressCardScreen({
  kind,
  id,
  pickPhoto,
}: {
  kind: "goal" | "workout";
  id: string;
  /** Test seam; defaults to the native picker when the build has it. */
  pickPhoto?: PickPhoto | null;
}) {
  const close = useModalClose();
  const [setId, setSetId] = useState<string | null>(null);
  const photoPicker = useMemo(
    () => (pickPhoto === undefined ? loadCardPhotoPicker() : pickPhoto),
    [pickPhoto],
  );

  // Any leftover image from an interrupted share is removed on open.
  useEffect(() => {
    clearCardFiles();
    return clearCardFiles;
  }, []);

  if (kind === "goal") {
    return <GoalComposer goalId={id} onClose={close} pickPhoto={photoPicker} />;
  }
  if (setId) {
    return (
      <SetComposer
        loggedSetId={setId}
        onBack={() => setSetId(null)}
        onClose={close}
        pickPhoto={photoPicker}
      />
    );
  }
  return <SetPicker loggedSessionId={id} onPick={setSetId} onClose={close} />;
}

function Header({
  title,
  left,
}: {
  title: string;
  left: { label: string; hint: string; onPress: () => void };
}) {
  return (
    <Stack.Screen
      options={{
        title,
        ...headerActions({
          left: (
            <Button
              label={left.label}
              variant="text"
              accessibilityHint={left.hint}
              onPress={left.onPress}
            />
          ),
        }),
      }}
    />
  );
}

const CANCEL = (onPress: () => void) => ({
  label: "Cancel",
  hint: "Closes without sharing",
  onPress,
});

function Unavailable({
  title,
  text,
  onClose,
}: {
  title: string;
  text: string;
  onClose: () => void;
}) {
  const { colors, spacing } = useTheme();
  return (
    <>
      <Header title={title} left={CANCEL(onClose)} />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg }}
      >
        <StateView
          icon="photo"
          title={text}
          action={{ label: "Close", onPress: onClose }}
        />
      </ScrollView>
    </>
  );
}

function Loading({
  title,
  onClose,
  left,
}: {
  title: string;
  onClose: () => void;
  left?: { label: string; hint: string; onPress: () => void };
}) {
  const { colors, spacing } = useTheme();
  return (
    <>
      <Header title={title} left={left ?? CANCEL(onClose)} />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        <SkeletonCard rows={6} />
      </ScrollView>
    </>
  );
}

function LoadFailed({
  title,
  subject,
  error,
  onRetry,
  retrying,
  onClose,
}: {
  title: string;
  subject: string;
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
  onClose: () => void;
}) {
  const { colors, spacing } = useTheme();
  return (
    <>
      <Header title={title} left={CANCEL(onClose)} />
      <ScrollView
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg }}
      >
        <LoadErrorState
          error={error}
          subject={subject}
          request="load it"
          byId
          onRetry={onRetry}
          retrying={retrying}
          secondaryAction={{ label: "Close", onPress: onClose }}
        />
      </ScrollView>
    </>
  );
}

/** M2: one finished workout's saved sets, grouped by exercise. */
function SetPicker({
  loggedSessionId,
  onPick,
  onClose,
}: {
  loggedSessionId: string;
  onPick: (loggedSetId: string) => void;
  onClose: () => void;
}) {
  const { colors, spacing } = useTheme();
  const q = useWorkoutCardSets(loggedSessionId);
  const title = CARD_COPY.pickerTitle;
  // Once loaded, a failed background refetch never replaces the screen
  // (review #3): React Query keeps `data` beside the error.
  if (q.data === undefined && q.isPending) {
    return <Loading title={title} onClose={onClose} />;
  }
  if (q.data === undefined) {
    const text = unavailableText(q.error, "workout");
    if (text)
      return <Unavailable title={title} text={text} onClose={onClose} />;
    return (
      <LoadFailed
        title={title}
        subject="This workout"
        error={q.error}
        onRetry={() => void q.refetch()}
        retrying={q.isFetching}
        onClose={onClose}
      />
    );
  }
  const data: WorkoutCardSetsDto = q.data;
  if (data.exercises.every((e) => e.sets.length === 0)) {
    return (
      <Unavailable title={title} text={CARD_COPY.noSets} onClose={onClose} />
    );
  }
  return (
    <>
      <Header title={title} left={CANCEL(onClose)} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: colors.background }}
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
      >
        <Text size="sm" tone="muted">
          {CARD_COPY.pickerIntro}
        </Text>
        {data.exercises
          .filter((e) => e.sets.length > 0)
          .map((e) => (
            <GroupedList key={e.loggedExerciseId} header={e.exerciseName}>
              {e.sets.map((s) => (
                <ListRow
                  key={s.loggedSetId}
                  title={`Set ${s.setNumber}`}
                  value={formatCardSet(s.weightLbs, s.reps)}
                  accessory="chevron"
                  accessibilityHint="Makes a card of this set"
                  onPress={() => onPick(s.loggedSetId)}
                />
              ))}
            </GroupedList>
          ))}
      </ScrollView>
    </>
  );
}

function GoalComposer({
  goalId,
  onClose,
  pickPhoto,
}: {
  goalId: string;
  onClose: () => void;
  pickPhoto: PickPhoto | null;
}) {
  const q = useGoalCardSource(goalId);
  const title = CARD_COPY.composerTitle;
  if (q.data !== undefined) {
    return (
      <Composer
        initial={q.data}
        left={CANCEL(onClose)}
        onClose={onClose}
        pickPhoto={pickPhoto}
      />
    );
  }
  if (q.isPending) return <Loading title={title} onClose={onClose} />;
  const text = unavailableText(q.error, "goal");
  if (text) return <Unavailable title={title} text={text} onClose={onClose} />;
  return (
    <LoadFailed
      title={title}
      subject="This goal"
      error={q.error}
      onRetry={() => void q.refetch()}
      retrying={q.isFetching}
      onClose={onClose}
    />
  );
}

function SetComposer({
  loggedSetId,
  onBack,
  onClose,
  pickPhoto,
}: {
  loggedSetId: string;
  onBack: () => void;
  onClose: () => void;
  pickPhoto: PickPhoto | null;
}) {
  const q = useSetCardSource(loggedSetId);
  const title = CARD_COPY.composerTitle;
  const back = {
    label: "Back",
    hint: "Returns to the list of sets",
    onPress: onBack,
  };
  if (q.data !== undefined) {
    return (
      <Composer
        initial={q.data}
        left={back}
        onClose={onClose}
        pickPhoto={pickPhoto}
      />
    );
  }
  if (q.isPending) {
    return <Loading title={title} onClose={onClose} left={back} />;
  }
  const text = unavailableText(q.error, "set");
  if (text) return <Unavailable title={title} text={text} onClose={onClose} />;
  return (
    <LoadFailed
      title={title}
      subject="This set"
      error={q.error}
      onRetry={() => void q.refetch()}
      retrying={q.isFetching}
      onClose={onClose}
    />
  );
}

/** M3: the preview, the style, what's on the card, and Share. */
function Composer({
  initial,
  left,
  onClose,
  pickPhoto,
}: {
  initial: CardSourceDto;
  left: { label: string; hint: string; onPress: () => void };
  onClose: () => void;
  pickPhoto: PickPhoto | null;
}) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const refresh = useRefreshCardSource();
  const canvas = useRef<CardCanvasHandle>(null);
  const [source, setSource] = useState<CardSourceDto>(initial);
  const [style, setStyle] = useState<CardStyle>(CARD_DEFAULT_STYLE);
  const [selection, setSelection] = useState<CardSelection>(
    CARD_DEFAULT_SELECTION,
  );
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  const [canvasStatus, setCanvasStatus] = useState<CardCanvasStatus>("drawing");
  const [attempt, setAttempt] = useState(0);
  const [changed, setChanged] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  /** The "can't make a card" words once the source went away (or ineligible). */
  const [gone, setGone] = useState<string | null>(null);

  const lines = useMemo(
    () => cardLines(source, selection),
    [source, selection],
  );
  const summary = useMemo(() => cardSummary(lines), [lines]);
  const size = cardPreviewSize(screenWidth);
  const styles = CARD_STYLES.filter((s) => s !== "photo" || pickPhoto);

  async function choosePhoto(): Promise<boolean> {
    if (!pickPhoto) return false;
    setPhotoNote(null);
    const result = await pickPhoto();
    if (result === null) return false;
    if (result === "denied") {
      setPhotoNote(CARD_COPY.photoPermission);
      return false;
    }
    if (result === "failed") {
      setPhotoNote(CARD_COPY.photoFailed);
      return false;
    }
    setPhoto(result.base64);
    return true;
  }

  async function chooseStyle(next: CardStyle) {
    // The export uses the style Share was pressed with (review #5).
    if (next === style || preparing) return;
    // The shared control already gives the selection haptic.
    if (next === "photo" && !photo && !(await choosePhoto())) return;
    setStyle(next);
  }

  function toggle(key: keyof CardSelection, value: boolean) {
    setSelection((s) => ({ ...s, [key]: value }));
  }

  async function share() {
    if (preparing) return;
    setPreparing(true);
    setFailure(null);
    try {
      let fresh: CardSourceDto;
      try {
        fresh = await refresh(source);
      } catch (error) {
        const text = unavailableText(error, source.kind);
        if (text) {
          setGone(text);
        } else {
          setFailure(changeFailureMessage(error, "make the image"));
        }
        return;
      }
      if (!sameCardContent(source, fresh)) {
        // The saved values moved: redraw, say so, and export nothing yet.
        setSource(fresh);
        setChanged(true);
        void haptic.warning();
        return;
      }
      setChanged(false);
      let base64: string;
      try {
        base64 = (await canvas.current?.exportImage(style)) ?? "";
        if (!base64) throw new Error("export");
      } catch {
        setFailure(CARD_COPY.renderFailed);
        return;
      }
      try {
        const outcome = await shareCardImage(
          base64,
          cardFileName(source, cardImageFormat(style).extension),
        );
        if (outcome === "shared") void haptic.success();
      } catch {
        setFailure(CARD_COPY.renderFailed);
      }
    } finally {
      setPreparing(false);
    }
  }

  if (gone) {
    return (
      <Unavailable
        title={CARD_COPY.composerTitle}
        text={gone}
        onClose={onClose}
      />
    );
  }

  const identity = source.identity;
  // Trimmed exactly as cardLines does, so no switch draws nothing (review #7).
  const hasDisplayName = Boolean(identity.displayName?.trim());
  const hasUsername = Boolean(identity.username?.trim());
  const switches: { key: keyof CardSelection; label: string }[] = [
    { key: "date", label: CARD_COPY.switches.date },
    ...(source.kind === "goal" && source.achieved
      ? [{ key: "achieved" as const, label: CARD_COPY.switches.achieved }]
      : []),
    ...(hasDisplayName
      ? [{ key: "displayName" as const, label: CARD_COPY.switches.displayName }]
      : []),
    ...(hasUsername
      ? [{ key: "username" as const, label: CARD_COPY.switches.username }]
      : []),
  ];

  return (
    <>
      <Header title={CARD_COPY.composerTitle} left={left} />
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        >
          {changed ? (
            <Banner
              tone="info"
              message={
                source.kind === "goal"
                  ? CARD_COPY.goalChanged
                  : CARD_COPY.setChanged
              }
            />
          ) : null}
          {canvasStatus === "failed" ? (
            <Banner
              message={CARD_COPY.renderFailed}
              action={{
                label: CARD_COPY.tryAgain,
                onPress: () => setAttempt((a) => a + 1),
              }}
            />
          ) : null}
          {failure ? <Banner message={failure} /> : null}
          <CardCanvas
            ref={canvas}
            lines={lines}
            style={style}
            photo={photo}
            width={size.width}
            height={size.height}
            summary={summary}
            attempt={attempt}
            onStatus={setCanvasStatus}
          />
          <View style={{ gap: spacing.sm }}>
            <SegmentedControl
              label={CARD_COPY.styleLabel}
              options={styles.map((s) => ({
                value: s,
                label: CARD_COPY.styles[s],
              }))}
              value={style}
              onChange={(s) => void chooseStyle(s)}
            />
            {style === "photo" ? (
              <View style={{ alignItems: "flex-start" }}>
                <Button
                  label={CARD_COPY.changePhoto}
                  variant="text"
                  disabled={preparing}
                  onPress={() => void choosePhoto()}
                />
              </View>
            ) : null}
            {photoNote ? <Banner message={photoNote} /> : null}
          </View>
          <GroupedList header={CARD_COPY.showOnCard}>
            {switches.map((sw) => (
              <SwitchRow
                key={sw.key}
                label={sw.label}
                value={selection[sw.key]}
                disabled={preparing}
                onChange={(v) => toggle(sw.key, v)}
              />
            ))}
          </GroupedList>
          {!hasDisplayName && !hasUsername ? (
            <Text size="sm" tone="muted">
              {CARD_COPY.identityMissing}
            </Text>
          ) : null}
          <Text size="sm" tone="muted">
            {CARD_COPY.exportNote}
          </Text>
        </ScrollView>
        <View
          style={{
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.sm,
            paddingBottom: Math.max(insets.bottom, spacing.lg),
            borderTopWidth: 1,
            borderTopColor: colors.border,
            backgroundColor: colors.background,
          }}
        >
          <Button
            label={preparing ? CARD_COPY.preparing : CARD_COPY.share}
            size="lg"
            loading={preparing}
            disabled={canvasStatus !== "ready"}
            accessibilityHint="Opens the share sheet with this image"
            onPress={() => void share()}
          />
        </View>
      </View>
    </>
  );
}

function SwitchRow({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  const { spacing } = useTheme();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.md,
        minHeight: 44,
        paddingHorizontal: spacing.md,
      }}
    >
      <Text style={{ flex: 1 }}>{label}</Text>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        accessibilityLabel={label}
      />
    </View>
  );
}
