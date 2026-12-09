import { useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { parseName } from "@overload/shared/plan/validation";
import { useLibraryBlock } from "../api/library";
import { useRenameSession } from "../api/plan-builder";
import { Banner } from "../ui/Banner";
import { haptic } from "../ui/haptics";
import { StateView } from "../ui/StateView";
import { TextField } from "../ui/TextField";
import { useModalClose } from "../ui/use-modal-close";
import { allSessions, fieldErrors, saveFailure } from "./builder-model";
import {
  confirmDiscard,
  FormScroll,
  ModalHeader,
  ModalLoad,
} from "./builder-ui";

const TITLE = "Rename";

/**
 * R1 Rename (A4b design R1): one field; names need not be unique. E4 is an
 * absolute edit, so a retry just sets the same name again.
 */
export function RenameSessionScreen({
  mesocycleId,
  sessionId,
}: {
  mesocycleId: string;
  sessionId: string;
}) {
  const close = useModalClose();
  const query = useLibraryBlock(mesocycleId);
  const session = query.data
    ? allSessions(query.data.block).find((s) => s.id === sessionId)
    : undefined;
  if (!query.data) {
    return (
      <ModalLoad
        title={TITLE}
        error={query.error}
        retrying={query.isFetching}
        onRetry={() => void query.refetch()}
        onCancel={close}
      />
    );
  }
  if (!session || query.data.block.status === "archived") {
    return (
      <>
        <ModalHeader title={TITLE} onCancel={close} />
        <FormScroll>
          <StateView
            icon="list.bullet.rectangle"
            title="This session isn't in your plan anymore"
            action={{ label: "Close", onPress: close }}
          />
        </FormScroll>
      </>
    );
  }
  return (
    <RenameForm
      mesocycleId={mesocycleId}
      sessionId={sessionId}
      initial={session.name}
      close={close}
    />
  );
}

function RenameForm({
  mesocycleId,
  sessionId,
  initial,
  close,
}: {
  mesocycleId: string;
  sessionId: string;
  initial: string;
  close: () => void;
}) {
  const rename = useRenameSession();
  const [name, setName] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const saving = useRef(false);
  const dirty = name.trim() !== initial.trim();

  async function save() {
    if (saving.current) return;
    const details: Record<string, string> = {};
    const trimmed = parseName(name, details);
    if (details.name) {
      setError(details.name);
      void haptic.warning();
      return;
    }
    saving.current = true;
    setFailure(null);
    try {
      await rename.mutateAsync({
        mesocycleId,
        sessionId,
        body: { name: trimmed },
      });
      void haptic.success();
      AccessibilityInfo.announceForAccessibility("Saved");
      close();
    } catch (e) {
      void haptic.warning();
      const fields = fieldErrors(e, ["name"] as const);
      if (fields?.name) setError(fields.name);
      else setFailure(saveFailure(e));
    } finally {
      saving.current = false;
    }
  }

  return (
    <>
      <ModalHeader
        title={TITLE}
        onCancel={() => confirmDiscard(dirty, close)}
        confirm={{
          label: "Save",
          disabled: !dirty,
          loading: rename.isPending,
          onPress: () => void save(),
        }}
      />
      <FormScroll>
        {failure ? <Banner message={failure} /> : null}
        <TextField
          label="Name"
          value={name}
          autoCapitalize="words"
          autoCorrect={false}
          autoFocus
          returnKeyType="done"
          onSubmitEditing={() => void save()}
          error={error}
          onChangeText={(t) => {
            setName(t);
            setError(null);
          }}
        />
      </FormScroll>
    </>
  );
}
