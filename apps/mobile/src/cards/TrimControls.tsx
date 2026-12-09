import { useRef, useState } from "react";
import {
  Image,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from "react-native";
import { CARD_COPY } from "@overload/shared/cards/copy";
import {
  CARD_VIDEO,
  cardTrimTargetAt,
  clipLength,
  dragCardTrim,
  formatClipLength,
  formatClipTime,
  isDefaultCardClip,
  moveClipEdge,
  type CardClip,
  type CardTrimTarget,
} from "@overload/shared/cards/video";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";

/**
 * Trim on the iPhone (Pitch 28 R5, design §19.3, RD-80): the readout, the
 * timeline across the whole clip with its frames, and the two handles.
 * Built on React Native's own responder system, like Adjust. Every move
 * goes through the shared rules (`dragCardTrim`, `moveClipEdge`), so the
 * range is always 1 to 60 s and inside the clip, exactly as the web's.
 *
 * While a finger is down the preview holds the frame at the moving edge
 * (`onScrub`); on release it loops the range again.
 */

/** Half a handle's 44-point touch area. */
const HANDLE_SLOP = 22;
const TIMELINE_HEIGHT = 48;

export function TrimControls({
  clip,
  seconds,
  frames,
  onChange,
  onScrub,
}: {
  clip: CardClip;
  /** The source's length. */
  seconds: number;
  /** The timeline's frames (file URIs), or null for a plain bar. */
  frames: readonly string[] | null;
  onChange: (clip: CardClip) => void;
  onScrub: (seconds: number | null) => void;
}) {
  const { colors, spacing, radius, overlay } = useTheme();
  const [width, setWidth] = useState(0);
  const drag = useRef<{
    target: CardTrimTarget;
    from: CardClip;
    x0: number;
    limited: boolean;
  } | null>(null);

  const at = (t: number) => (seconds > 0 ? (t / seconds) * width : 0);
  const left = at(clip.start);
  const right = at(clip.end);

  function begin(e: GestureResponderEvent) {
    // Not laid out yet: nothing to measure against.
    if (width <= 0) return;
    const x = e.nativeEvent.locationX;
    const target = cardTrimTargetAt(clip, seconds, width, x, HANDLE_SLOP);
    drag.current = {
      target,
      from: clip,
      x0: e.nativeEvent.pageX,
      limited: false,
    };
    onScrub(
      target === "end" ? Math.max(clip.start, clip.end - 0.05) : clip.start,
    );
  }

  function move(e: GestureResponderEvent) {
    const d = drag.current;
    if (!d) return;
    const r = dragCardTrim(
      d.from,
      d.target,
      e.nativeEvent.pageX - d.x0,
      width,
      seconds,
    );
    // One tick as a limit is reached, not one per frame against it.
    if (r.limited && !d.limited) void haptic.selection();
    d.limited = r.limited;
    if (r.clip.start !== clip.start || r.clip.end !== clip.end) {
      onChange(r.clip);
    }
    onScrub(r.edge);
  }

  function finish() {
    drag.current = null;
    onScrub(null);
  }

  /** VoiceOver: swipe up or down moves a handle half a second. */
  function step(edge: "start" | "end", by: number) {
    const next = moveClipEdge(clip, edge, clip[edge] + by, seconds);
    if (next.start === clip.start && next.end === clip.end) {
      void haptic.selection();
      return;
    }
    onChange(next);
  }

  const readout = `${CARD_COPY.trim.start} ${formatClipTime(clip.start)}, ${CARD_COPY.trim.length} ${formatClipTime(clipLength(clip))}, ${CARD_COPY.trim.end} ${formatClipTime(clip.end)}`;

  const handle = (edge: "start" | "end") => (
    <View
      testID={`card-trim-${edge}`}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={
        edge === "start" ? CARD_COPY.trim.startHandle : CARD_COPY.trim.endHandle
      }
      accessibilityValue={{ text: formatClipTime(clip[edge]) }}
      accessibilityHint={CARD_COPY.trim.handleHint}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) =>
        step(
          edge,
          e.nativeEvent.actionName === "increment"
            ? CARD_VIDEO.trimStepSeconds
            : -CARD_VIDEO.trimStepSeconds,
        )
      }
      pointerEvents="none"
      style={{
        position: "absolute",
        top: 0,
        bottom: 0,
        width: HANDLE_SLOP * 2,
        left: (edge === "start" ? left : right) - HANDLE_SLOP,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <View
        style={{
          width: 6,
          height: TIMELINE_HEIGHT - 8,
          borderRadius: 3,
          backgroundColor: colors.primary,
        }}
      />
    </View>
  );

  return (
    <View style={{ gap: spacing.sm }} testID="card-trim">
      <View
        accessible
        accessibilityLabel={readout}
        testID="card-trim-readout"
        style={{ flexDirection: "row", justifyContent: "space-between" }}
      >
        {(
          [
            [CARD_COPY.trim.start, clip.start],
            [CARD_COPY.trim.length, clipLength(clip)],
            [CARD_COPY.trim.end, clip.end],
          ] as const
        ).map(([label, t]) => (
          <Text key={label} size="sm">
            <Text size="sm" tone="muted">
              {`${label} `}
            </Text>
            {formatClipTime(t)}
          </Text>
        ))}
      </View>
      <View
        testID="card-trim-timeline"
        accessibilityLabel={CARD_COPY.trim.timeline}
        onLayout={(e: LayoutChangeEvent) =>
          setWidth(e.nativeEvent.layout.width)
        }
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={begin}
        onResponderMove={move}
        onResponderRelease={finish}
        onResponderTerminate={finish}
        style={{ height: TIMELINE_HEIGHT }}
      >
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            right: 0,
            flexDirection: "row",
            overflow: "hidden",
            borderRadius: radius.md,
            backgroundColor: colors.surfaceRaised,
          }}
        >
          {frames
            ? frames.map((uri) => (
                <Image
                  key={uri}
                  source={{ uri }}
                  resizeMode="cover"
                  accessibilityIgnoresInvertColors
                  style={{ flex: 1, height: TIMELINE_HEIGHT }}
                />
              ))
            : null}
        </View>
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: 0,
            width: left,
            borderTopLeftRadius: radius.md,
            borderBottomLeftRadius: radius.md,
            backgroundColor: overlay,
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left: right,
            right: 0,
            borderTopRightRadius: radius.md,
            borderBottomRightRadius: radius.md,
            backgroundColor: overlay,
          }}
        />
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: 0,
            bottom: 0,
            left,
            width: Math.max(0, right - left),
            borderWidth: 2,
            borderRadius: radius.md,
            borderColor: colors.primary,
          }}
        />
        {handle("start")}
        {handle("end")}
      </View>
      <View
        style={{ flexDirection: "row", justifyContent: "space-between" }}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
      >
        <Text size="xs" tone="muted">
          0:00
        </Text>
        <Text size="xs" tone="muted">
          {CARD_COPY.trim.limit}
        </Text>
        <Text size="xs" tone="muted">
          {formatClipLength(seconds)}
        </Text>
      </View>
    </View>
  );
}

/** Trim's bar (design §19.3): Cancel, Reset, Done. */
export function TrimBar({
  clip,
  seconds,
  onCancel,
  onReset,
  onDone,
}: {
  clip: CardClip;
  seconds: number;
  onCancel: () => void;
  onReset: () => void;
  onDone: () => void;
}) {
  const { spacing } = useTheme();
  return (
    <View
      testID="card-trim-bar"
      accessibilityLabel={CARD_COPY.trim.title}
      style={{
        flex: 1,
        flexDirection: "row",
        alignItems: "center",
        gap: spacing.sm,
      }}
    >
      <Button
        label={CARD_COPY.trim.cancel}
        accessibilityLabel={CARD_COPY.trim.cancelLabel}
        variant="secondary"
        size="md"
        style={{ flex: 1 }}
        onPress={onCancel}
      />
      <Button
        label={CARD_COPY.trim.reset}
        variant="secondary"
        size="md"
        style={{ flex: 1 }}
        disabled={isDefaultCardClip(clip, seconds)}
        onPress={() => {
          void haptic.selection();
          onReset();
        }}
      />
      <Button
        label={CARD_COPY.trim.done}
        size="md"
        style={{ flex: 1 }}
        onPress={onDone}
      />
    </View>
  );
}
