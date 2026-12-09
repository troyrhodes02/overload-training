import { Fragment } from "react";
import { Text as RNText, View } from "react-native";
import {
  onPlatform,
  type HelpBlock,
  type HelpTone,
} from "@overload/shared/help/types";
import {
  deloadCadenceSegments,
  plainHelpText,
  renderHelpText,
  type HelpSegment,
} from "@overload/shared/help/values";
import { chipFor } from "../workout/insight-model";
import { Chip } from "../ui/Surface";
import { Text } from "../ui/Text";
import { fontFamily } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";
import { HELP_PLATFORM, type HelpBlockFact } from "./help-model";

/** Reading text: the `body` role at a 24-point line (design §4). */
const READING = { lineHeight: 24 } as const;

/**
 * Inline help text (spec §7.3): plain words with **bold**, the only mark,
 * inside the surrounding Text so it keeps that size at every text size.
 */
export function Segments({ segments }: { segments: readonly HelpSegment[] }) {
  const { colors } = useTheme();
  return (
    <>
      {segments.map((s, i) =>
        s.bold ? (
          <RNText
            key={i}
            style={{
              fontFamily: fontFamily.semibold,
              color: colors.foreground,
            }}
          >
            {s.text}
          </RNText>
        ) : (
          <Fragment key={i}>{s.text}</Fragment>
        ),
      )}
    </>
  );
}

/** A help text with its placeholders filled from the shared constants. */
export function HelpText({ text }: { text: string }) {
  return <Segments segments={renderHelpText(text)} />;
}

/** The shipped call tag a callout leads with (design §4); words, not color. */
function toneChip(tone: HelpTone | undefined) {
  if (tone === "progress") return chipFor("progress");
  if (tone === "deload") return chipFor("deload");
  if (tone === "holdFlat") return chipFor("stalled");
  if (tone === "deloadWeek")
    return { label: "Deload week", tone: "muted" as const };
  return null;
}

/**
 * An article's body on iPhone (spec §7.3; design §9 HC4, `p3h-article-*`):
 * paragraphs, sub-headings (VoiceOver headers), numbered steps on raised
 * discs that grow with the text, and callouts led by the shipped call tag.
 * Blocks for another platform are left out. The deload callout names the
 * lifter's own block when the app already holds it, else the general words.
 */
export function ArticleBody({
  blocks,
  blockFact = null,
}: {
  blocks: readonly HelpBlock[];
  blockFact?: HelpBlockFact | null;
}) {
  const { colors, radius, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.lg }}>
      {blocks.map((b, i) => {
        if (b.type === "p") {
          if (!onPlatform(b, HELP_PLATFORM)) return null;
          return (
            <Text key={i} variant="body" style={READING}>
              <HelpText text={b.text} />
            </Text>
          );
        }
        if (b.type === "h") {
          return (
            <Text
              key={i}
              variant="headline"
              accessibilityRole="header"
              style={{ marginBottom: -spacing.xs }}
            >
              <HelpText text={b.text} />
            </Text>
          );
        }
        if (b.type === "steps") {
          if (!onPlatform(b, HELP_PLATFORM)) return null;
          return (
            <View key={i} testID="help-steps" style={{ gap: spacing.md }}>
              {b.items.map((item, n) => (
                <View
                  key={n}
                  accessible
                  accessibilityLabel={`Step ${n + 1} of ${b.items.length}: ${plainHelpText(item)}`}
                  style={{ flexDirection: "row", gap: spacing.md }}
                >
                  <View
                    testID="help-step-disc"
                    style={{
                      minWidth: 26,
                      minHeight: 26,
                      paddingHorizontal: spacing.xs,
                      borderRadius: radius.full,
                      borderWidth: 1,
                      borderColor: colors.edge,
                      backgroundColor: colors.surfaceRaised,
                      alignItems: "center",
                      justifyContent: "center",
                      alignSelf: "flex-start",
                    }}
                  >
                    <Text
                      variant="caption"
                      style={{ fontFamily: fontFamily.semibold }}
                    >
                      {n + 1}
                    </Text>
                  </View>
                  <Text variant="body" style={[READING, { flex: 1 }]}>
                    <HelpText text={item} />
                  </Text>
                </View>
              ))}
            </View>
          );
        }
        const fact = b.fact === "deloadCadence" ? blockFact : null;
        const chip = toneChip(b.tone);
        const words = fact
          ? deloadCadenceSegments(fact)
              .map((s) => s.text)
              .join("")
          : plainHelpText(b.text);
        return (
          <View
            key={i}
            testID="help-callout"
            accessible
            accessibilityLabel={[
              chip?.label,
              b.lead ? plainHelpText(b.lead) : null,
              words,
            ]
              .filter(Boolean)
              .join(". ")}
            style={{
              gap: spacing.sm,
              padding: spacing.md + 2,
              borderRadius: radius.panel,
              borderWidth: 1,
              borderColor: colors.edgeStrong,
              backgroundColor: colors.surfaceRaised,
            }}
          >
            {chip ? <Chip label={chip.label} tone={chip.tone} /> : null}
            <Text variant="callout" tone="muted" style={{ lineHeight: 22 }}>
              {b.lead ? (
                <>
                  <RNText
                    style={{
                      fontFamily: fontFamily.semibold,
                      color: colors.foreground,
                    }}
                  >
                    {plainHelpText(b.lead)}
                  </RNText>{" "}
                </>
              ) : null}
              {fact ? (
                <Segments segments={deloadCadenceSegments(fact)} />
              ) : (
                <HelpText text={b.text} />
              )}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
