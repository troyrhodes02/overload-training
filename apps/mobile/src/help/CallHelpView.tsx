import { Text as RNText, View } from "react-native";
import type { CallHelp } from "@overload/shared/help/contextual";
import { plainHelpText } from "@overload/shared/help/values";
import { Chip } from "../ui/Surface";
import { Text } from "../ui/Text";
import { fontFamily } from "../ui/theme";
import { useTheme } from "../ui/ThemeProvider";
import { HelpSteps, HelpText, toneChip } from "./ArticleBody";

/**
 * CX1 The call sheet's explanation on iPhone (Overload 2.0 A5, design §12
 * CX1; `p3t-workoutHelp-*`; spec §8.7, RD-A5-8): the call's own chip and
 * action, the plan's range and the call's evidence exactly as the engine
 * wrote them, then the kind's explanation and two steps from `callHelp`.
 * Nothing here computes, rounds or rewords a value. The chip keeps its words
 * (never colour alone), and every line grows with Dynamic Type.
 */
export function CallHelpView({ model }: { model: CallHelp }) {
  const { colors, spacing } = useTheme();
  const chip = toneChip(model.tag ?? undefined);
  return (
    <View testID="call-help" style={{ gap: spacing.md }}>
      <View
        accessible
        accessibilityLabel={[chip?.label, model.action]
          .filter(Boolean)
          .join(": ")}
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          gap: spacing.sm,
        }}
      >
        {chip ? <Chip label={chip.label} tone={chip.tone} /> : null}
        <Text testID="call-help-action" variant="bodyStrong">
          {model.action}
        </Text>
      </View>
      <Text
        variant="body"
        style={{ lineHeight: 24 }}
        accessibilityLabel={[
          model.planLine,
          model.evidence,
          plainHelpText(model.explanation),
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {model.planLine ? `${model.planLine} ` : ""}
        <RNText
          testID="call-help-evidence"
          style={{ fontFamily: fontFamily.semibold, color: colors.foreground }}
        >
          {model.evidence}
        </RNText>{" "}
        <HelpText text={model.explanation} />
      </Text>
      {model.steps.length > 0 ? <HelpSteps items={model.steps} /> : null}
    </View>
  );
}
