import { useEffect } from "react";
import { View } from "react-native";
import { useVideoPlayer, VideoView, type VideoPlayer } from "expo-video";
import type { CardVideoLayerProps } from "./CardCanvas";

/**
 * The card preview's video (Pitch 28 R1, design §16.5, RD-41): the picked
 * clip, muted, looping its first `span` seconds, under the card's
 * transparent overlay. R3 (RD-57, RD-61): placed, sized, and mirrored by
 * the renderer's placement (`placement`, in points), the same rule the
 * export frames every frame with; without one it covers the card. With
 * Reduce Motion it holds the first frame. It never
 * takes the audio session from other apps.
 *
 * Loaded only on a build with expo-video's native module (the R1 build,
 * `cardMediaSupport().video`), through `loadCardVideoLayer` in CardCanvas.
 */
/** Back to the first frame (outside the component: the player is native state). */
function rewind(player: VideoPlayer) {
  player.currentTime = 0;
}

export function CardVideoLayer({
  uri,
  span,
  still,
  pages,
  placement = null,
}: CardVideoLayerProps) {
  const player = useVideoPlayer(uri, (p) => {
    p.muted = true;
    p.loop = true;
    p.audioMixingMode = "mixWithOthers";
    p.timeUpdateEventInterval = 0.25;
  });

  useEffect(() => {
    if (still) {
      player.pause();
      rewind(player);
      return;
    }
    player.play();
    // Loop the span the export uses, not the whole clip.
    const sub = player.addListener("timeUpdate", ({ currentTime }) => {
      if (currentTime >= span) rewind(player);
    });
    return () => sub.remove();
  }, [player, span, still]);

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
