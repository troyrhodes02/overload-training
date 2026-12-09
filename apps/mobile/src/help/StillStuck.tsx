import { useState } from "react";
import { Linking, View } from "react-native";
import { router } from "expo-router";
import { HELP_COPY } from "@overload/shared/help/copy";
import { useAppConfig } from "../api/queries";
import { Banner } from "../ui/Banner";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { Text } from "../ui/Text";
import { useTheme } from "../ui/ThemeProvider";
import { feedbackQuestionRoute, helpSymbol } from "./help-model";

/**
 * Still stuck? (design §6; RD-A5-29): the old Get help, so nothing is lost.
 * Send feedback opens the form with Question chosen; Email support opens Mail
 * with the address the server configures in `app-config` (never an invented
 * one), shown as a selectable caption under the group. Until the address
 * arrives, or with none configured, the row is absent. No price, no purchase
 * words: this is a person reading a question.
 */
export function StillStuck() {
  const { spacing } = useTheme();
  const address = useAppConfig().data?.supportEmail ?? null;
  const [mailFailed, setMailFailed] = useState(false);

  const email = async () => {
    if (!address) return;
    setMailFailed(false);
    try {
      await Linking.openURL(`mailto:${address}`);
    } catch {
      setMailFailed(true);
    }
  };

  return (
    <View testID="help-still-stuck" style={{ gap: spacing.sm }}>
      {mailFailed && address ? (
        <Banner
          message={`Couldn't open Mail. You can write to ${address} from any email app.`}
        />
      ) : null}
      <GroupedList header={HELP_COPY.stillStuck}>
        <ListRow
          title={HELP_COPY.sendFeedback}
          subtitle={HELP_COPY.askUs}
          iconTile={helpSymbol("feedback")}
          accessory="chevron"
          onPress={() => router.push("/feedback?category=question")}
        />
        {address ? (
          <ListRow
            title={HELP_COPY.emailSupport}
            iconTile={helpSymbol("email")}
            accessory="external"
            accessibilityHint="Opens Mail"
            onPress={() => void email()}
          />
        ) : null}
      </GroupedList>
      {address ? (
        <Text variant="caption" tone="muted" align="center" selectable>
          {address}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * "Not what you need?" (design §7; RD-A5-7, RD-A5-85): always ends the
 * results. It opens Send feedback with Question chosen and the search words
 * in the message box, carried in the app's own navigation, never in a
 * request; the lifter edits and sends, or doesn't.
 */
export function NotWhatYouNeed({ query }: { query: string }) {
  return (
    <GroupedList>
      <ListRow
        title={HELP_COPY.notWhatYouNeed}
        subtitle={HELP_COPY.askUs}
        iconTile={helpSymbol("feedback")}
        accessory="chevron"
        onPress={() => router.push(feedbackQuestionRoute(query))}
      />
    </GroupedList>
  );
}
