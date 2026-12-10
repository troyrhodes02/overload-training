import { useRef, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { Stack, router, usePreventRemove } from "expo-router";
import type { AccountInventoryDto } from "@overload/shared/contracts/account";
import { useDeleteAccount, useDeletionInventory } from "../api/account";
import { useApi } from "../api/ApiProvider";
import { ApiError } from "../api/errors";
import { useSession } from "../auth/session";
import { afterAccountDeleted } from "../accounts/after-deletion";
import { FINISH_ON_WEB_NOTICE } from "../accounts/signed-out-notice";
import { HELP_CONTACT_HREF } from "../help/help-model";
import { Banner } from "../ui/Banner";
import { Button } from "../ui/Button";
import { FormScreen } from "../ui/FormScreen";
import { GroupedList, ListRow } from "../ui/GroupedList";
import { haptic } from "../ui/haptics";
import { LoadErrorState } from "../ui/LoadErrorState";
import { SkeletonCard } from "../ui/Skeleton";
import { Text } from "../ui/Text";
import { TextField, type TextInputHandle } from "../ui/TextField";
import { useTheme } from "../ui/ThemeProvider";
import {
  BILLING_NOTE,
  DELETE_MESSAGES,
  INVENTORY_ROWS,
  checkAgainView,
  deletionFailure,
  type DeletionView,
} from "./deletion-model";

/** A link line is 20 points; 12 above and below make a 44-point target. */
export const LINK_PAD = 12;

/**
 * A9 Delete account (Pitch 21j design §6 A9, §15; RD-16, RD-17, RD-19).
 * What will go, in the lifter's own numbers; the billing note; the current
 * password; then a system alert. Only the server's confirmation (or the
 * account's token no longer verifying) counts as deleted; then nothing
 * private stays on the phone.
 */
export function DeleteAccountScreen() {
  const inventory = useDeletionInventory();
  if (!inventory.data) {
    return (
      <>
        <Stack.Screen options={{ title: "Delete account" }} />
        <FormScreen>
          {inventory.isError ? (
            <LoadErrorState
              error={inventory.error}
              subject="Your account"
              request="GET /me/deletion-inventory"
              onRetry={() => void inventory.refetch()}
              retrying={inventory.isFetching}
            />
          ) : (
            <SkeletonCard rows={5} />
          )}
        </FormScreen>
      </>
    );
  }
  return <DeleteForm inventory={inventory.data} />;
}

function DeleteForm({ inventory }: { inventory: AccountInventoryDto }) {
  const { spacing } = useTheme();
  const api = useApi();
  const session = useSession();
  const remove = useDeleteAccount();
  const [password, setPassword] = useState("");
  const [view, setView] = useState<DeletionView>({
    kind: "form",
    fieldError: null,
    formError: null,
  });
  const passwordRef = useRef<TextInputHandle>(null);
  const busy =
    view.kind === "deleting" ||
    view.kind === "checking" ||
    view.kind === "deleted" ||
    view.kind === "finishOnWeb";
  // No leaving mid-request: the answer decides what the phone shows.
  usePreventRemove(busy, () => {});

  const rows = INVENTORY_ROWS.filter((r) => inventory[r.key] > 0);

  const finish = async () => {
    setView({ kind: "deleted" });
    void haptic.warning();
    await afterAccountDeleted(session);
  };
  // The data is gone but the sign-in isn't, and the app can't finish that:
  // sign out with the reason, and the website finishes it (review #1).
  const finishOnWeb = async () => {
    setView({ kind: "finishOnWeb" });
    void haptic.warning();
    await afterAccountDeleted(session, FINISH_ON_WEB_NOTICE);
  };

  async function submit() {
    setView({ kind: "deleting" });
    passwordRef.current?.blur();
    try {
      const { outcome } = await remove.mutateAsync(password);
      if (outcome === "deleted") return finish();
      return finishOnWeb();
    } catch (error) {
      const next = deletionFailure(error);
      if (next.kind === "finishOnWeb") return finishOnWeb();
      if (next.kind === "form") setPassword("");
      setView(next);
      if (next.kind === "form" && next.fieldError) {
        passwordRef.current?.focus();
      }
    }
  }

  function confirm() {
    if (!password) {
      setView({
        kind: "form",
        fieldError: DELETE_MESSAGES.missingPassword,
        formError: null,
      });
      return;
    }
    Alert.alert(
      "Delete your Overload account?",
      "Your training history and everything in your account will be permanently deleted.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => void submit(),
        },
      ],
    );
  }

  async function checkAgain() {
    setView({ kind: "checking" });
    try {
      await api.request("/me");
      const inv = await api.request<AccountInventoryDto>(
        "/me/deletion-inventory",
      );
      setView(checkAgainView({ kind: "present", inventory: inv }));
    } catch (error) {
      // signed_out: the refresh was refused, so the sign-in is gone.
      // unauthorized: the refresh worked but no account answers — half closed.
      const code = error instanceof ApiError ? error.code : null;
      const next = checkAgainView(
        code === "signed_out"
          ? { kind: "gone" }
          : code === "unauthorized"
            ? { kind: "halfClosed" }
            : { kind: "unreachable" },
      );
      if (next.kind === "deleted") return finish();
      if (next.kind === "finishOnWeb") return finishOnWeb();
      setView(next);
    }
  }

  if (view.kind === "unconfirmed" || view.kind === "checking") {
    return (
      <>
        <Stack.Screen
          options={{ title: "Delete account", gestureEnabled: false }}
        />
        <FormScreen>
          <Banner
            message={
              view.kind === "unconfirmed"
                ? view.message
                : DELETE_MESSAGES.unconfirmed
            }
          />
          <Button
            label="Check again"
            loading={view.kind === "checking"}
            onPress={() => void checkAgain()}
          />
        </FormScreen>
      </>
    );
  }

  const formError = view.kind === "form" ? view.formError : null;
  const fieldError = view.kind === "form" ? view.fieldError : null;
  return (
    <>
      <Stack.Screen
        options={{ title: "Delete account", gestureEnabled: !busy }}
      />
      <FormScreen>
        <Text size="2xl" weight="semibold" accessibilityRole="header">
          Delete your account
        </Text>
        <Text>
          This permanently deletes your account and everything in it. It
          can&apos;t be undone.
        </Text>
        {rows.length > 0 ? (
          <GroupedList>
            {rows.map((r) => (
              <ListRow
                key={r.key}
                title={r.label}
                value={inventory[r.key].toLocaleString("en-US")}
              />
            ))}
          </GroupedList>
        ) : (
          <Text tone="muted">Your account has no training data yet.</Text>
        )}
        <View style={{ gap: spacing.sm }}>
          <Text size="sm" tone="muted">
            The shared exercise library isn&apos;t affected.
          </Text>
          <Text size="sm" tone="muted">
            {BILLING_NOTE}
          </Text>
          {/* Two links, each a 44-point touch area with 8 points between
              them (A6 RD-A6-32, RD-A6-118). The 12 points above and below
              each 20-point line are padding inside the link, not hitSlop:
              the New Architecture only hit-tests outside a view's parent
              when a child overflows it, so slop past the links' container
              took no touches. The container's -12 margins keep every line
              where it was: 8 below the billing note, 32 apart, 16 above the
              password field. Its last 12 points overflow the group, which
              is the case the New Architecture does hit-test. */}
          <View
            testID="delete-links"
            style={{ gap: 8, marginVertical: -LINK_PAD }}
          >
            <Pressable
              testID="delete-contact-link"
              accessibilityRole="link"
              style={{ paddingVertical: LINK_PAD }}
              onPress={() => router.push(HELP_CONTACT_HREF)}
              disabled={busy}
            >
              <Text size="sm" tone="primary">
                Contact support
              </Text>
            </Pressable>
            <Pressable
              testID="delete-export-link"
              accessibilityRole="link"
              style={{ paddingVertical: LINK_PAD }}
              onPress={() => router.push("/more/export")}
              disabled={busy}
            >
              <Text size="sm" tone="primary">
                Before you go, you can export your data.
              </Text>
            </Pressable>
          </View>
        </View>
        {formError ? <Banner message={formError} /> : null}
        <TextField
          ref={passwordRef}
          label="Password"
          value={password}
          secureTextEntry
          textContentType="password"
          autoComplete="current-password"
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="go"
          editable={!busy}
          error={fieldError}
          hint="Enter your password to confirm."
          onChangeText={(t) => {
            setPassword(t);
            if (view.kind === "form" && view.fieldError) {
              setView({ ...view, fieldError: null });
            }
          }}
          onSubmitEditing={confirm}
        />
        <View style={{ gap: spacing.xs }}>
          {/* The shared pill (OD-15): pressed deepens the fill; disabled and
              deleting are the inactive look, with a spinner while deleting. */}
          <Button
            label="Delete account permanently"
            variant="destructive"
            loading={busy}
            disabled={!password}
            onPress={confirm}
          />
          <Button
            label="Cancel"
            variant="text"
            disabled={busy}
            onPress={() => router.back()}
          />
        </View>
      </FormScreen>
    </>
  );
}
