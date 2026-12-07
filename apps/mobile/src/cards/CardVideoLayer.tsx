import { useEffect } from "react";
import { View } from "react-native";
import { useVideoPlayer, VideoView, type VideoPlayer } from "expo-video";
import type { CardVideoLayerProps } from "./CardCanvas";

/**
 * The card preview's video (Pitch 28 R1, design §16.5, RD-41): the picked
 * clip, muted, looping the range the card uses, under the card's
 * transparent overlay. R5 (RD-75, RD-76): the range is `clip`
 * (`[start, end)`), the very one the export makes, so the preview never
 * shows footage the file won't have. R3 (RD-57, RD-61): placed, sized, and
 * mirrored by the renderer's placement (`placement`, in points), the same
 * rule the export frames every frame with; without one it covers the card.
 * With Reduce Motion it holds the range's first frame. It never takes the
 * audio session from other apps.
 *
 * Loaded only on a build with expo-video's native module (the R1 build,
 * `cardMediaSupport().video`), through `loadCardVideoLayer` in CardCanvas.
 */
/** Seek (outside the component: the player is native state). */
function seek(player: VideoPlayer, seconds: number) {
  player.currentTime = seconds;
}

/** How often the loop checks the playhead: within ~3 frames of the end. */
const LOOP_TICK_SECONDS = 0.1;

export function CardVideoLayer({
  uri,
  clip,
  still,
  scrub = null,
  pages,
  placement = null,
}: CardVideoLayerProps) {
  const player = useVideoPlayer(uri, (p) => {
    p.muted = true;
    // R5 (review): the layer loops the range itself. A native loop would
    // wrap to 0:00 and show footage before the range's start for a moment.
    p.loop = false;
    p.audioMixingMode = "mixWithOthers";
    p.timeUpdateEventInterval = LOOP_TICK_SECONDS;
  });
  const { start, end } = clip;

  useEffect(() => {
    // R5 (design §19.3): a moving Trim handle holds the frame at its edge.
    if (scrub !== null) {
      player.pause();
      seek(player, scrub);
      return;
    }
    if (still) {
      player.pause();
      seek(player, start);
      return;
    }
    const restart = () => {
      seek(player, start);
      player.play();
    };
    restart();
    // Loop the range the export uses, not the whole clip: back to its start
    // at its end, or when the clip itself ends (a range to the clip's end).
    const tick = player.addListener("timeUpdate", ({ currentTime }) => {
      if (currentTime >= end || currentTime < start - LOOP_TICK_SECONDS) {
        seek(player, start);
      }
    });
    const ended = player.addListener("playToEnd", restart);
    return () => {
      tick.remove();
      ended.remove();
    };
  }, [player, start, end, still, scrub]);

  // R4 (RD-67): one player, one view per page, so the clip plays on every
  // template at once and a swipe moves playing pages. Each view sits in its
  // page's clipped box; the key is the page, so a move never remounts one.
  return (
    <>
      {pages.map((box, i) => (
        <View
          key={i}
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{
            position: "absolute",
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
            borderRadius: box.radius,
            overflow: "hidden",
          }}
        >
          <VideoView
            player={player}
            contentFit={placement ? "fill" : "cover"}
            nativeControls={false}
            allowsPictureInPicture={false}
            allowsVideoFrameAnalysis={false}
            pointerEvents="none"
            style={
              placement
                ? {
                    position: "absolute",
                    left: placement.left,
                    top: placement.top,
                    width: placement.width,
                    height: placement.height,
                    transform: placement.flip ? [{ scaleX: -1 }] : undefined,
                  }
                : { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }
            }
          />
        </View>
      ))}
    </>
  );
}
