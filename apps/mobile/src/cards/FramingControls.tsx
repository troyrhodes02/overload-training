import { useEffect, useRef } from "react";
import { View, type GestureResponderEvent } from "react-native";
import type { CardFraming } from "@overload/shared/cards/content";
import { CARD_COPY } from "@overload/shared/cards/copy";
import { CARD_FRAMING_LIMITS } from "@overload/shared/cards/render";
import {
  describeCardFraming,
  framingFromPointers,
  isDefaultCardFraming,
  stepCardMove,
  stepCardZoom,
  type CardMediaSize,
  type FramingGestureStart,
  type FramingPointer,
} from "@overload/shared/cards/framing";
import { Button } from "../ui/Button";
import { haptic } from "../ui/haptics";
import { SegmentedControl } from "../ui/SegmentedControl";
import { useTheme } from "../ui/ThemeProvider";
import { Chip } from "./ComposerControls";
import type { LiveFraming } from "./live-framing";

/**
 * Adjust mode on the iPhone (Pitch 28 R3, design §17.2, RD-59): a surface
 * over the card that one finger drags and two fingers pinch, and the
 * toolbar (Fill/Fit, Flip, Reset, Done). Built on React Native's own
 * responder system; no gesture library. Every change goes through the
 * shared framing functions, so it is clamped by the same rules the
 * renderer and the video export frame with.
 *
 * R4 (design §18.1, RD-66): pinch and pan are one gesture. Two fingers
 * zoom about the point between them while that point's travel pans, so the
 * spot under the fingers stays under them. Adding or lifting a finger
 * restarts from where the media is, so nothing jumps. Each move goes to the
 * live framing, which only the media layers read; the composer takes the
 * framing when the last finger lifts.
 */

function touchesOf(e: GestureResponderEvent): FramingPointer[] {
  return (e.nativeEvent.touches ?? [])
    .slice(0, 2)
    .map((t) => ({ pageX: t.pageX, pageY: t.pageY }));
}

const atLimit = (zoom: number) =>
  zoom <= CARD_FRAMING_LIMITS.minZoom || zoom >= CARD_FRAMING_LIMITS.maxZoom;

/**
 * The gesture surface: exactly over the card, with the Adjust ring. To
 * VoiceOver it is one adjustable element ("Photo or video, Fill, 160 %"):
 * swipe up or down to zoom, and four actions move it.
 */
export function FramingSurface({
  framing,
  live,
  media,
  width,
  height,
  onCommit,
}: {
  /** The committed framing (the composer's). */
  framing: CardFraming;
  /** Where each move goes while a finger is down. */
  live: LiveFraming;
  media: CardMediaSize;
  width: number;
  height: number;
  /** The framing when the fingers lift (or a VoiceOver step). */
  onCommit: (framing: CardFraming) => void;
}) {
  const { colors, radius } = useTheme();
  const start = useRef<FramingGestureStart | null>(null);
  // The framing the next gesture event starts from: the last one this
  // surface reported, or a newer one from the toolbar or a reset.
  const latest = useRef(framing);
  useEffect(() => {
    latest.current = framing;
  }, [framing]);

  /** (Re)start from the fingers down now, keeping the card's origin. */
  function begin(e: GestureResponderEvent) {
    const touches = touchesOf(e);
    if (touches.length === 0) {
      start.current = null;
      return;
    }
    const n = e.nativeEvent;
    const origin = start.current?.origin ?? {
      x: n.pageX - n.locationX,
      y: n.pageY - n.locationY,
    };
    start.current = { framing: latest.current, touches, origin };
  }

  function move(e: GestureResponderEvent) {
    const s = start.current;
    const touches = touchesOf(e);
    if (!s || touches.length !== s.touches.length) {
      // A finger went down or up without its own event: restart here.
      begin(e);
      return;
    }
    const next = framingFromPointers(s, touches, media, width);
    const was = latest.current;
    if (next.zoom !== was.zoom || next.x !== was.x || next.y !== was.y) {
      if (touches.length > 1 && atLimit(next.zoom) && !atLimit(was.zoom)) {
        void haptic.light();
      }
      latest.current = next;
      live.set(next);
    }
  }

  /** The last finger lifted (or the gesture was taken): commit once. */
  function finish() {
    start.current = null;
    if (latest.current !== framing) onCommit(latest.current);
  }

  function act(name: string) {
    const f = latest.current;
    const next =
      name === "increment"
        ? stepCardZoom(f, 1, media)
        : name === "decrement"
          ? stepCardZoom(f, -1, media)
          : name === "left" ||
              name === "right" ||
              name === "up" ||
              name === "down"
            ? stepCardMove(f, name, media)
            : null;
    if (!next) return;
    // Two quick VoiceOver swipes before a render each build on the last.
    latest.current = next;
    live.set(next);
    onCommit(next);
  }

  return (
    <View
      testID="card-framing-surface"
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={CARD_COPY.adjust.media}
      accessibilityValue={{ text: describeCardFraming(framing) }}
      accessibilityHint={CARD_COPY.adjust.mediaHint}
      accessibilityActions={[
        { name: "increment" },
        { name: "decrement" },
        { name: "left", label: CARD_COPY.adjust.move.left },
        { name: "right", label: CARD_COPY.adjust.move.right },
        { name: "up", label: CARD_COPY.adjust.move.up },
        { name: "down", label: CARD_COPY.adjust.move.down },
      ]}
      onAccessibilityAction={(e) => act(e.nativeEvent.actionName)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      // The template pager and the screen's scroll never take the gesture.
      onResponderTerminationRequest={() => false}
      onResponderGrant={begin}
      onResponderStart={begin}
      onResponderMove={move}
      onResponderEnd={begin}
      onResponderRelease={finish}
      onResponderTerminate={finish}
      style={{
        width,
        height,
        borderRadius: radius.xl,
        borderWidth: 2,
        borderColor: colors.primary,
      }}
    />
  );
}

/**
 * The Adjust toolbar, in place of Share (design §17.2): Fill | Fit, Flip,
 * Reset, and Done.
 */
export function AdjustBar({
  framing,
  onMode,
  onFlip,
  onReset,
  onDone,
}: {
  framing: CardFraming;
  onMode: (mode: CardFraming["mode"]) => void;
  onFlip: () => void;
  onReset: () => void;
  onDone: () => void;
}) {
  const { spacing } = useTheme();
  return (
    <View style={{ flex: 1, gap: spacing.sm }} testID="card-adjust-bar">
      <SegmentedControl
        label={CARD_COPY.adjust.modeLabel}
        options={[
          { value: "fill", label: CARD_COPY.adjust.fill },
          { value: "fit", label: CARD_COPY.adjust.fit },
        ]}
        value={framing.mode}
        onChange={onMode}
      />
      <View
        style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}
      >
        <Chip
          role="switch"
          label={CARD_COPY.adjust.flip}
          icon="arrow.left.and.right.righttriangle.left.righttriangle.right"
          selected={framing.flip}
          onPress={onFlip}
          testID="card-adjust-flip"
        />
        <Button
          label={CARD_COPY.adjust.reset}
          variant="secondary"
          size="md"
          disabled={isDefaultCardFraming(framing)}
          onPress={() => {
            void haptic.selection();
            onReset();
          }}
        />
        <Button
          label={CARD_COPY.adjust.done}
          size="md"
          style={{ flex: 1 }}
          onPress={onDone}
        />
      </View>
    </View>
  );
}
