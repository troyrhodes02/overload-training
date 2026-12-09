import { useState } from "react";
import { AccessibilityInfo, ActionSheetIOS, Alert } from "react-native";
import { router } from "expo-router";
import type { MesocycleStatusValue } from "@overload/shared/enums";
import { useIntentKeys } from "../api/idempotency";
import { useRemoveSession } from "../api/plan-builder";
import { haptic } from "../ui/haptics";
import {
  BUILDER_HREF,
  removeSessionAlert,
  saveFailure,
  sessionMenu,
} from "./builder-model";

type MenuSession = { id: string; name: string; exerciseCount: number };

/**
 * A session's menu (B1 rows, S1 header): Rename · Change day (drafts only) ·
 * Duplicate to… · Remove, as an action sheet (RD-11). Remove asks first in
 * the web's words and is styled as authoring, not destructive (RD-12); a
 * trained session is refused by the server, and its words show in the
 * caller's Banner.
 */
export function useSessionActions({
  mesocycleId,
  status,
  where,
  onRemoved,
}: {
  mesocycleId: string;
  status: MesocycleStatusValue;
  where: "row" | "header";
  onRemoved?: () => void;
}) {
  const remove = useRemoveSession();
  const keys = useIntentKeys();
  const [failure, setFailure] = useState<string | null>(null);

  function confirmRemove(session: MenuSession) {
    const { title, body } = removeSessionAlert(
      session.name,
      session.exerciseCount,
    );
    Alert.alert(title, body, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove session",
        onPress: () => {
          setFailure(null);
          const intent = `remove:${session.id}`;
          remove
            .mutateAsync({
              key: keys.keyFor(intent),
              mesocycleId,
              sessionId: session.id,
            })
            .then(() => {
              keys.done(intent);
              void haptic.success();
              AccessibilityInfo.announceForAccessibility(
                `${session.name} removed`,
              );
              onRemoved?.();
            })
            .catch((error: unknown) => {
              void haptic.warning();
              setFailure(saveFailure(error));
            });
        },
      },
    ]);
  }

  function open(session: MenuSession) {
    const items = sessionMenu(status, where);
    if (items.length === 0) return;
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title: session.name,
        options: [...items.map((i) => i.label), "Cancel"],
        cancelButtonIndex: items.length,
      },
      (index) => {
        const item = items[index];
        if (!item) return;
        setFailure(null);
        switch (item.action) {
          case "rename":
            router.push(BUILDER_HREF.rename(mesocycleId, session.id));
            return;
          case "changeDay":
            router.push(
              BUILDER_HREF.chooseDay(mesocycleId, session.id, "move"),
            );
            return;
          case "duplicate":
            router.push(
              BUILDER_HREF.chooseDay(mesocycleId, session.id, "duplicate"),
            );
            return;
          case "remove":
            confirmRemove(session);
            return;
        }
      },
    );
  }

  return {
    open,
    failure,
    clearFailure: () => setFailure(null),
    busy: remove.isPending,
  };
}
