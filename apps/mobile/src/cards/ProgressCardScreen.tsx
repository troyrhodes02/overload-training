import { useEffect, useMemo, useRef, useState } from "react";
import {
  AccessibilityInfo,
  ActionSheetIOS,
  Linking,
  ScrollView,
  useWindowDimensions,
  View,
} from "react-native";
import { Stack } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type {
  CardSourceDto,
  WorkoutCardSetsDto,
} from "@overload/shared/contracts/cards";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { CARD_TEMPLATE_POSITION } from "@overload/shared/cards/render";
import {
  CARD_DEFAULT_SELECTION,
  CARD_DEFAULT_TEMPLATE,
  cardFileName,
  cardImageFormat,
  cardLines,
  cardSummary,
  formatCardSet,
  sameCardContent,
  type CardBackground,
  type CardFraming,
  type CardPosition,
  type CardSelection,
  type CardTemplate,
} from "@overload/shared/cards/content";
import {
  describeCardFraming,
  flipCardFraming,
  isDefaultCardFraming,
  resetCardFraming,
  setCardFramingMode,
} from "@overload/shared/cards/framing";
import {
  cardExportLine,
  clipLength,
  defaultCardClip,
  formatClipLength,
  type CardClip,
} from "@overload/shared/cards/video";
import {
  useGoalCardSource,
  useRefreshCardSource,
  useSetCardSource,
  useWorkoutCardSets,
} from "../api/cards";
import { ApiError } from "../api/errors";
import { deleteLocalImage } from "../account/screenshot-files";
import { useReduceMotion } from "../ui/useReduceMotion";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { StateView } from "../ui/StateView";
import { Text } from "../ui/Text";
import { useModalClose } from "../ui/use-modal-close";
import { useTheme } from "../ui/ThemeProvider";
import { headerActions } from "../ui/stackOptions";
import { changeFailureMessage } from "../workout/messages";
import {
  CardCanvas,
  loadCardVideoLayer,
  type CardCanvasHandle,
  type CardCanvasStatus,
} from "./CardCanvas";
import type { CardMedia, CardMediaFrom, CardMediaResult } from "./card-media";
import { composerCardSize } from "./card-model";
import { clearCardFiles, shareCardFile, shareCardImage } from "./card-share";
import {
  clearCardFrames,
  discardCardFrames,
  makeCardFrames,
} from "./card-frames";
import { TrimBar, TrimControls } from "./TrimControls";
import {
  cardMediaSupport,
  CardVideoCancelled,
  exportCardVideo,
  type CardMediaSupport,
} from "./card-video";
import {
  Chip,
  ChipRow,
  ExportProgress,
  PositionGrid,
  TemplatePager,
} from "./ComposerControls";
import { AdjustBar, FramingSurface } from "./FramingControls";
import { createLiveFraming } from "./live-framing";

/**
 * The progress card modal (Pitch 28 design §15–§16, spec §7.2, §21.3,
 * RD-15, RD-36–RD-41): one route with an internal step for the set flow.
 * Reads only; nothing here writes to the account. The image or video exists
 * only in memory and, while the share sheet is open, in temporary cache
 * files that are deleted afterwards.
 */

type PickMedia = (
  from: CardMediaFrom,
  options: { video: boolean },
) => Promise<CardMediaResult>;

/** What the composer may use on this build, and the seams tests replace. */
export type CardMediaKit = {
  support: CardMediaSupport;
  pick: PickMedia | null;
  exportVideo: typeof exportCardVideo;
  shareFile: typeof shareCardFile;
  shareImage: typeof shareCardImage;
  /** R5: the Trim timeline's frames (null when they can't be made). */
  makeFrames: typeof makeCardFrames;
};

/** The picker, or null on a build without the native modules (RD-34). */
export function loadCardMediaPicker(
  support: CardMediaSupport = cardMediaSupport(),
): PickMedia | null {
  if (!support.photo) return null;
  // Required only when the native modules exist (the OVE-252 pattern).
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require("./card-media").pickCardMedia;
}

function defaultKit(): CardMediaKit {
  const support = cardMediaSupport();
  return {
    support,
    pick: loadCardMediaPicker(support),
    exportVideo: exportCardVideo,
    shareFile: shareCardFile,
    shareImage: shareCardImage,
    makeFrames: makeCardFrames,
  };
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
  media,
}: {
  kind: "goal" | "workout" | "set";
  id: string;
  /** Test seam; defaults to this build's pickers, module, and share sheet. */
  media?: Partial<CardMediaKit>;
}) {
  const close = useModalClose();
  const [setId, setSetId] = useState<string | null>(null);
  const kit = useMemo<CardMediaKit>(() => {
    const base = defaultKit();
    const support = media?.support ?? base.support;
    return {
      ...base,
      ...media,
      support,
      pick:
        media?.pick !== undefined
          ? media.pick
          : media?.support
            ? loadCardMediaPicker(support)
            : base.pick,
    };
  }, [media]);

  // Any leftover file from an interrupted share, and any Trim frame, is
  // removed on open and on close (RD-82).
  useEffect(() => {
    clearCardFiles();
    clearCardFrames();
    return () => {
      clearCardFiles();
      clearCardFrames();
    };
  }, []);

  if (kind === "goal") {
    return <GoalComposer goalId={id} onClose={close} kit={kit} />;
  }
  if (kind === "set") {
    // R1 (RD-36): straight from Edit set, with no picker step.
    return <SetComposer loggedSetId={id} onClose={close} kit={kit} />;
  }
  if (setId) {
    return (
      <SetComposer
        loggedSetId={setId}
        onBack={() => setSetId(null)}
        onClose={close}
        kit={kit}
      />
    );
  }
  return <SetPicker loggedSessionId={id} onPick={setSetId} onClose={close} />;
}

function Header({
  title,
  left,
  locked = false,
}: {
  title: string;
  left: { label: string; hint: string; onPress: () => void };
  /** Adjust mode (R3): the sheet can't be swiped away, so a downward drag
   *  moves the photo instead of closing the composer. */
  locked?: boolean;
}) {
  return (
    <Stack.Screen
      options={{
        title,
        gestureEnabled: !locked,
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
        <Text variant="callout" tone="muted">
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
  kit,
}: {
  goalId: string;
  onClose: () => void;
  kit: CardMediaKit;
}) {
  const q = useGoalCardSource(goalId);
  const title = CARD_COPY.composerTitle;
  if (q.data !== undefined) {
    return (
      <Composer
        initial={q.data}
        left={CANCEL(onClose)}
        onClose={onClose}
        kit={kit}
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
  kit,
}: {
  loggedSetId: string;
  /** Back to the picker; absent when opened straight on a set. */
  onBack?: () => void;
  onClose: () => void;
  kit: CardMediaKit;
}) {
  const q = useSetCardSource(loggedSetId);
  const title = CARD_COPY.composerTitle;
  const left = onBack
    ? { label: "Back", hint: "Returns to the list of sets", onPress: onBack }
    : CANCEL(onClose);
  if (q.data !== undefined) {
    return (
      <Composer initial={q.data} left={left} onClose={onClose} kit={kit} />
    );
  }
  if (q.isPending) {
    return <Loading title={title} onClose={onClose} left={left} />;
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

type Note = { message: string; settings?: boolean };

/** What a picker result says to the lifter, if anything. */
function mediaNote(result: Exclude<CardMediaResult, CardMedia | null>): Note {
  switch (result) {
    case "denied":
      return { message: CARD_COPY.cameraDenied, settings: true };
    case "no-camera":
      return { message: CARD_COPY.noCamera };
    case "too-short":
      return { message: CARD_COPY.videoTooShort };
    case "too-large":
      return { message: CARD_COPY.videoTooLarge };
    case "failed":
      return { message: CARD_COPY.videoUnusable };
  }
}

/** M3: the preview, the template, the background, the details, and Share. */
function Composer({
  initial,
  left,
  onClose,
  kit,
}: {
  initial: CardSourceDto;
  left: { label: string; hint: string; onPress: () => void };
  onClose: () => void;
  kit: CardMediaKit;
}) {
  const { colors, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const reduceMotion = useReduceMotion();
  const refresh = useRefreshCardSource();
  const canvas = useRef<CardCanvasHandle>(null);
  const VideoLayer = useMemo(
    () => loadCardVideoLayer(kit.support.video),
    [kit.support.video],
  );
  const [source, setSource] = useState<CardSourceDto>(initial);
  const [template, setTemplate] = useState<CardTemplate>(CARD_DEFAULT_TEMPLATE);
  const [background, setBackground] = useState<CardBackground>("dark");
  const [selection, setSelection] = useState<CardSelection>(
    CARD_DEFAULT_SELECTION,
  );
  const [media, setMedia] = useState<CardMedia | null>(null);
  /** How the photo or video sits (R3, RD-57/58): kept across templates,
   *  reset with new media, never sent or stored. */
  const [framing, setFraming] = useState<CardFraming>(resetCardFraming);
  const [adjusting, setAdjusting] = useState(false);
  /** The part of a video the card uses (R5, RD-75): reset with new media,
   *  never sent or stored. Null for a photo or no media. */
  const [clip, setClip] = useState<CardClip | null>(null);
  /** Trim mode (R5, design §19.3): the range when it opened (for Cancel),
   *  the frame a moving handle holds, and the timeline's frames. */
  const [trimFrom, setTrimFrom] = useState<CardClip | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const [frames, setFrames] = useState<{
    uri: string;
    files: string[] | null;
  } | null>(null);
  /** Where the card's text sits (R4, RD-68): null until the lifter picks
   *  one, so each template opens at its own default; once picked it holds
   *  across templates and media. Never sent or stored. */
  const [position, setPosition] = useState<CardPosition | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [canvasStatus, setCanvasStatus] = useState<CardCanvasStatus>("drawing");
  const [attempt, setAttempt] = useState(0);
  const [changed, setChanged] = useState(false);
  const [preparing, setPreparing] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [failure, setFailure] = useState<{
    message: string;
    retry: boolean;
  } | null>(null);
  /** The "can't make a card" words once the source went away (or ineligible). */
  const [gone, setGone] = useState<string | null>(null);
  const exporting = useRef<AbortController | null>(null);
  const announced = useRef(0);
  /** Set from the tap until the share sheet closes: a second tap in the same
   *  frame, or while the overlay crosses the bridge, starts nothing. */
  const sharing = useRef(false);

  const lines = useMemo(
    () => cardLines(source, selection),
    [source, selection],
  );
  const summary = useMemo(() => cardSummary(lines), [lines]);
  const pageWidth = window.width - spacing.lg * 2;
  const size = composerCardSize(window, pageWidth);
  const busy = preparing || progress !== null;

  // The picked clip is the picker's own cache copy: delete it when it is
  // replaced, removed, or the composer closes (RD-40). Cancel any export.
  const videoUri = media?.kind === "video" ? media.uri : null;
  /** The clip on screen now, for results that land after a change. */
  const currentVideo = useRef<string | null>(null);
  useEffect(() => {
    currentVideo.current = videoUri;
  }, [videoUri]);
  // Its Trim frames go with it (RD-82).
  useEffect(() => {
    if (!videoUri) return;
    return () => {
      deleteLocalImage(videoUri);
      clearCardFrames();
    };
  }, [videoUri]);
  useEffect(() => () => exporting.current?.abort(), []);

  // The framing while a finger is down (R4, RD-66): only the media reads
  // it. It follows the committed framing (a toolbar step, a reset, new media).
  const live = useMemo(() => createLiveFraming(resetCardFraming()), []);
  useEffect(() => {
    live.set(framing);
  }, [live, framing]);

  async function openMedia(from: CardMediaFrom) {
    if (!kit.pick || busy) return;
    setNote(null);
    const result = await kit.pick(from, { video: kit.support.video });
    if (result === null) return;
    if (typeof result === "string") {
      setNote(
        result === "denied" && from === "library"
          ? { message: CARD_COPY.photoPermission, settings: true }
          : mediaNote(result),
      );
      return;
    }
    // R5 (RD-77): new media keeps the template, details, and position;
    // its framing and range start fresh, and any mode closes.
    setMedia(result);
    setFraming(resetCardFraming());
    setClip(result.kind === "video" ? defaultCardClip(result.seconds) : null);
    setAdjusting(false);
    endTrim();
    setFrames(null);
    clearCardFrames();
    setBackground(result.kind);
  }

  function removeMedia() {
    setMedia(null);
    setFraming(resetCardFraming());
    setClip(null);
    setAdjusting(false);
    endTrim();
    setFrames(null);
    clearCardFrames();
    setNote(null);
    if (background === "photo" || background === "video") {
      setBackground("dark");
    }
  }

  /** Trim (R5, design §19.3): opens over the current range; the frames are
   *  made once per clip, in the background. */
  function startTrim(video: Extract<CardMedia, { kind: "video" }>) {
    setFailure(null);
    setTrimFrom(clip ?? defaultCardClip(video.seconds));
    if (frames?.uri !== video.uri) {
      setFrames({ uri: video.uri, files: null });
      void kit.makeFrames(video.uri, video.seconds).then((files) => {
        // The clip changed while they were made: delete them (RD-82).
        if (currentVideo.current !== video.uri) {
          discardCardFrames(files);
          return;
        }
        setFrames((f) =>
          f?.uri === video.uri ? { uri: video.uri, files } : f,
        );
      });
    }
  }

  function endTrim() {
    setTrimFrom(null);
    setScrub(null);
  }

  /** The media menu (design §16.3, §19.2): camera, library, and, from
   *  Change, remove. */
  function showMediaMenu() {
    const actions: { label: string; run: () => void }[] = [];
    if (kit.support.camera) {
      actions.push({
        label: CARD_COPY.mediaMenu.camera,
        run: () => void openMedia("camera"),
      });
    }
    actions.push({
      label: CARD_COPY.mediaMenu.library,
      run: () => void openMedia("library"),
    });
    if (media) {
      actions.push({ label: CARD_COPY.mediaMenu.remove, run: removeMedia });
    }
    ActionSheetIOS.showActionSheetWithOptions(
      {
        options: [...actions.map((a) => a.label), CARD_COPY.mediaMenu.cancel],
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: media ? actions.length - 1 : undefined,
      },
      (index) => actions[index]?.run(),
    );
  }

  /** R5 (RD-77): with media, the chip only makes it the background;
   *  Change (in the Media row) replaces or removes it. */
  function pressMediaChip() {
    if (busy) return;
    if (!media) showMediaMenu();
    else setBackground(media.kind);
  }

  /** Re-read first (RD-14, RD-39). False when nothing should be exported. */
  async function stillCurrent(): Promise<boolean> {
    let fresh: CardSourceDto;
    try {
      fresh = await refresh(source);
    } catch (error) {
      const text = unavailableText(error, source.kind);
      if (text) setGone(text);
      else
        setFailure({
          message: changeFailureMessage(error, "make the image"),
          retry: false,
        });
      return false;
    }
    if (!sameCardContent(source, fresh)) {
      // The saved values moved: redraw, say so, and export nothing yet.
      setSource(fresh);
      setChanged(true);
      void haptic.warning();
      return false;
    }
    setChanged(false);
    return true;
  }

  async function shareImage() {
    let base64: string;
    try {
      base64 = (await canvas.current?.exportImage(background)) ?? "";
      if (!base64) throw new Error("export");
    } catch {
      setFailure({ message: CARD_COPY.renderFailed, retry: false });
      return;
    }
    try {
      const outcome = await kit.shareImage(
        base64,
        cardFileName(source, cardImageFormat(background).extension),
      );
      if (outcome === "shared") void haptic.success();
    } catch {
      setFailure({ message: CARD_COPY.renderFailed, retry: false });
    }
  }

  async function shareVideo(video: Extract<CardMedia, { kind: "video" }>) {
    let overlay: string;
    try {
      overlay = (await canvas.current?.exportImage("video")) ?? "";
      if (!overlay) throw new Error("export");
    } catch {
      setFailure({ message: CARD_COPY.videoFailed, retry: true });
      return;
    }
    const controller = new AbortController();
    exporting.current = controller;
    announced.current = 0;
    setProgress(0);
    try {
      const file = await kit.exportVideo({
        sourceUri: video.uri,
        overlayBase64: overlay,
        fileName: cardFileName(source, "mp4"),
        // The range the preview loops and the export line states (RD-76).
        clip: clip ?? defaultCardClip(video.seconds),
        sourceSeconds: video.seconds,
        // Every exported frame is framed like the preview (RD-57).
        ...(isDefaultCardFraming(framing) ? {} : { framing }),
        signal: controller.signal,
        onProgress: (fraction) => {
          setProgress(fraction);
          // Design §16.9: announce at 25 % steps.
          const step = Math.floor(fraction * 4) * 25;
          if (step > announced.current && step < 100) {
            announced.current = step;
            AccessibilityInfo.announceForAccessibility(CARD_COPY.making(step));
          }
        },
      });
      setProgress(null);
      AccessibilityInfo.announceForAccessibility(CARD_COPY.videoDone);
      const outcome = await kit.shareFile(file);
      if (outcome === "shared") void haptic.success();
    } catch (error) {
      clearCardFiles();
      if (!(error instanceof CardVideoCancelled)) {
        setFailure({ message: CARD_COPY.videoFailed, retry: true });
        void haptic.warning();
      }
    } finally {
      if (exporting.current === controller) exporting.current = null;
      setProgress(null);
    }
  }

  async function share() {
    if (adjusting || trimFrom) return;
    // Busy (every control disabled) from the tap until the share sheet closes:
    // two exports would share one overlay and output file (review R1 #1).
    if (busy || sharing.current) return;
    sharing.current = true;
    setPreparing(true);
    setFailure(null);
    try {
      if (!(await stillCurrent())) return;
      if (background === "video" && media?.kind === "video") {
        await shareVideo(media);
      } else {
        await shareImage();
      }
    } finally {
      sharing.current = false;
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
  // Trimmed exactly as cardLines does, so no chip draws nothing (review #7).
  const hasDisplayName = Boolean(identity.displayName?.trim());
  const hasUsername = Boolean(identity.username?.trim());
  const details: { key: keyof CardSelection; label: string }[] = [
    { key: "date", label: CARD_COPY.details.date },
    ...(source.kind === "goal" && source.achieved
      ? [{ key: "achieved" as const, label: CARD_COPY.details.achieved }]
      : []),
    ...(hasDisplayName
      ? [{ key: "displayName" as const, label: CARD_COPY.details.displayName }]
      : []),
    ...(hasUsername
      ? [{ key: "username" as const, label: CARD_COPY.details.username }]
      : []),
  ];

  const isVideo = background === "video" && media?.kind === "video";
  // The media is the background: it can be framed (design §17.2).
  const framed =
    media !== null &&
    background === media.kind &&
    (media.kind === "photo" || kit.support.videoFraming === true);
  const mediaSize = media ? { width: media.width, height: media.height } : null;
  const inAdjust = adjusting && framed && mediaSize !== null;
  // R5 (RD-79, design §19.5): only a build that exports from a start time.
  const canTrim =
    isVideo && kit.support.videoTrim === true && canvasStatus !== "failed";
  const inTrim = trimFrom !== null && canTrim && media?.kind === "video";
  const locked = inAdjust || inTrim;
  const mediaLabel = !media
    ? kit.support.video
      ? CARD_COPY.media
      : CARD_COPY.photoChip
    : media.kind === "photo"
      ? CARD_COPY.mediaPhoto
      : CARD_COPY.mediaVideo(
          formatClipLength(clipLength(clip ?? defaultCardClip(media.seconds))),
        );
  const videoClip =
    media?.kind === "video" ? (clip ?? defaultCardClip(media.seconds)) : null;

  return (
    <>
      <Header title={CARD_COPY.composerTitle} left={left} locked={locked} />
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          // Adjust mode: one finger moves the media, not the screen.
          scrollEnabled={!locked}
          contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}
        >
          {changed ? (
            <Banner
              tone="info"
              announce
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
          {failure ? (
            <Banner
              message={failure.message}
              action={
                failure.retry
                  ? { label: CARD_COPY.tryAgain, onPress: () => void share() }
                  : undefined
              }
            />
          ) : null}
          <TemplatePager
            template={template}
            onChange={setTemplate}
            pageWidth={pageWidth}
            summary={summary}
            disabled={busy || inTrim}
            adjust={
              inAdjust && mediaSize ? (
                <FramingSurface
                  framing={framing}
                  live={live}
                  media={mediaSize}
                  width={size.width}
                  height={size.height}
                  onCommit={setFraming}
                />
              ) : undefined
            }
            stage={
              <CardCanvas
                ref={canvas}
                lines={lines}
                template={template}
                background={background}
                position={position}
                photo={media?.kind === "photo" ? media.base64 : null}
                framing={framed ? framing : undefined}
                live={live}
                video={
                  media?.kind === "video" && videoClip
                    ? {
                        uri: media.uri,
                        clip: videoClip,
                        scrub: inTrim ? scrub : null,
                        width: media.width,
                        height: media.height,
                      }
                    : null
                }
                VideoLayer={VideoLayer}
                still={reduceMotion || progress !== null}
                pageWidth={pageWidth}
                width={size.width}
                height={size.height}
                summary={summary}
                attempt={attempt}
                onStatus={setCanvasStatus}
              />
            }
          />
          {inAdjust ? (
            <Text
              size="sm"
              tone="muted"
              style={{ textAlign: "center" }}
              testID="card-adjust-hint"
            >
              {`${CARD_COPY.adjust.gestureHint} ${describeCardFraming(framing)}`}
            </Text>
          ) : inTrim && media?.kind === "video" && videoClip ? (
            <TrimControls
              clip={videoClip}
              seconds={media.seconds}
              frames={frames?.uri === media.uri ? frames.files : null}
              onChange={setClip}
              onScrub={setScrub}
            />
          ) : (
            <>
              <ChipRow label={CARD_COPY.backgroundLabel}>
                {(["dark", "light"] as const).map((b) => (
                  <Chip
                    key={b}
                    role="radio"
                    label={CARD_COPY.backgrounds[b]}
                    selected={background === b}
                    disabled={busy}
                    onPress={() => setBackground(b)}
                  />
                ))}
                {kit.pick ? (
                  <Chip
                    role="radio"
                    testID="card-media-chip"
                    label={mediaLabel}
                    selected={background === "photo" || background === "video"}
                    disabled={busy}
                    icon={
                      media?.kind === "video" ? "video" : "photo.on.rectangle"
                    }
                    thumbnail={media?.kind === "photo" ? media.base64 : null}
                    hint={media ? undefined : CARD_COPY.mediaMenu.library}
                    onPress={pressMediaChip}
                  />
                ) : null}
              </ChipRow>
              {media && kit.pick ? (
                <View style={{ gap: spacing.sm }}>
                  <ChipRow label={CARD_COPY.mediaRow}>
                    <Chip
                      role="button"
                      testID="card-change-media"
                      label={CARD_COPY.change}
                      accessibilityLabel={CARD_COPY.changeLabel}
                      selected={false}
                      disabled={busy}
                      icon="arrow.triangle.2.circlepath"
                      hint={CARD_COPY.changeHint}
                      onPress={showMediaMenu}
                    />
                    {framed ? (
                      <Chip
                        role="button"
                        testID="card-adjust"
                        label={CARD_COPY.adjust.action}
                        selected={false}
                        disabled={busy || canvasStatus === "failed"}
                        icon="crop"
                        hint={CARD_COPY.adjust.actionHint}
                        onPress={() => {
                          setFailure(null);
                          setAdjusting(true);
                        }}
                      />
                    ) : null}
                    {canTrim && media.kind === "video" ? (
                      <Chip
                        role="button"
                        testID="card-trim-chip"
                        label={CARD_COPY.trim.action}
                        selected={false}
                        disabled={busy}
                        icon="scissors"
                        hint={CARD_COPY.trim.actionHint}
                        onPress={() => startTrim(media)}
                      />
                    ) : null}
                  </ChipRow>
                  {isVideo && videoClip && media.kind === "video" ? (
                    <Text
                      variant="caption"
                      tone="muted"
                      testID="card-export-line"
                    >
                      {cardExportLine(videoClip, media.seconds, CARD_COPY)}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              <PositionGrid
                value={position ?? CARD_TEMPLATE_POSITION[template]}
                onChange={setPosition}
                disabled={busy}
              />
              {kit.pick && !kit.support.video ? (
                <Text variant="caption" tone="muted">
                  {CARD_COPY.needsUpdate}
                </Text>
              ) : null}
              {note ? (
                <Banner
                  message={note.message}
                  action={
                    note.settings
                      ? {
                          label: CARD_COPY.openSettings,
                          onPress: () => void Linking.openSettings(),
                        }
                      : undefined
                  }
                />
              ) : null}
              <ChipRow label={CARD_COPY.detailsLabel}>
                {details.map((d) => (
                  <Chip
                    key={d.key}
                    role="switch"
                    label={d.label}
                    selected={selection[d.key]}
                    disabled={busy}
                    onPress={() =>
                      setSelection((s) => ({ ...s, [d.key]: !s[d.key] }))
                    }
                  />
                ))}
              </ChipRow>
              {!hasDisplayName && !hasUsername ? (
                <Text variant="caption" tone="muted">
                  {CARD_COPY.identityMissing}
                </Text>
              ) : null}
              <Text
                variant="caption"
                tone="muted"
                style={{ paddingHorizontal: spacing.xs }}
              >
                {isVideo ? CARD_COPY.exportNoteVideo : CARD_COPY.exportNote}
              </Text>
            </>
          )}
        </ScrollView>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: spacing.md,
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.sm,
            paddingBottom: Math.max(insets.bottom, spacing.lg),
            // Pinned chrome (A4 design §10): the solid glass and its edge.
            borderTopWidth: 1,
            borderTopColor: colors.glassEdge,
            backgroundColor: colors.glassSolid,
          }}
        >
          {inTrim && media?.kind === "video" && videoClip && trimFrom ? (
            <TrimBar
              clip={videoClip}
              seconds={media.seconds}
              onCancel={() => {
                setClip(trimFrom);
                endTrim();
              }}
              onReset={() => setClip(defaultCardClip(media.seconds))}
              onDone={endTrim}
            />
          ) : inAdjust && mediaSize ? (
            <AdjustBar
              framing={framing}
              onMode={(mode) =>
                setFraming((f) => setCardFramingMode(f, mode, mediaSize))
              }
              onFlip={() => setFraming((f) => flipCardFraming(f, mediaSize))}
              onReset={() => setFraming(resetCardFraming())}
              onDone={() => setAdjusting(false)}
            />
          ) : progress !== null ? (
            <>
              <ExportProgress fraction={progress} />
              <Button
                label={CARD_COPY.cancelExport}
                accessibilityLabel={CARD_COPY.cancelExportLabel}
                variant="secondary"
                size="md"
                accessibilityHint="Stops making the video"
                onPress={() => exporting.current?.abort()}
              />
            </>
          ) : (
            <Button
              label={
                preparing
                  ? CARD_COPY.preparing
                  : isVideo
                    ? CARD_COPY.shareVideo
                    : CARD_COPY.share
              }
              size="lg"
              style={{ flex: 1 }}
              loading={preparing}
              disabled={canvasStatus !== "ready"}
              accessibilityHint={
                isVideo
                  ? "Makes the video, then opens the share sheet"
                  : "Opens the share sheet with this image"
              }
              onPress={() => void share()}
            />
          )}
        </View>
      </View>
    </>
  );
}
