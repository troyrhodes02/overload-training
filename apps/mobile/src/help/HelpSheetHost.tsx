import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import type {
  CallHelpInput,
  HelpContextId,
} from "@overload/shared/help/contextual";
import { HelpSheet, type HelpPlace } from "./HelpSheet";

/** What a "?" asks the host to show. */
export type HelpSheetRequest = {
  context: HelpContextId;
  call: CallHelpInput | null;
  place: HelpPlace;
  /** The sheet has gone: VoiceOver focus goes back to the "?". */
  onDismiss: () => void;
};

const HostContext = createContext<((r: HelpSheetRequest) => void) | null>(null);

/** The enclosing host's `show`, or null where a "?" keeps its own sheet. */
export function useHelpSheetHost(): ((r: HelpSheetRequest) => void) | null {
  return useContext(HostContext);
}

/**
 * Renders the help sheets of every "?" beneath it as its own child, beside
 * the screen rather than inside it (A5 PR 4 review, RD-A5-113).
 *
 * React Native's responder system follows the React tree, not the native
 * one, so a sheet rendered inside the workout card's swipe view would hand
 * a pan inside the sheet to the card, which would page the workout under
 * it. The workout screen wraps its content in this host, so the card's "?"
 * (the call, RIR and gym weight) open a sheet that is no descendant of the
 * card's responder. Elsewhere a "?" renders its own sheet as before.
 */
export function HelpSheetHost({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<HelpSheetRequest | null>(null);
  const [open, setOpen] = useState(false);
  const show = useCallback((r: HelpSheetRequest) => {
    setRequest(r);
    setOpen(true);
  }, []);
  return (
    <HostContext.Provider value={show}>
      {children}
      {request ? (
        <HelpSheet
          visible={open}
          context={request.context}
          call={request.call}
          place={request.place}
          onClose={() => setOpen(false)}
          onDismiss={() => {
            setRequest(null);
            request.onDismiss();
          }}
        />
      ) : null}
    </HostContext.Provider>
  );
}
