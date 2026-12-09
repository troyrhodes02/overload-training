"use client";

import { useReducer } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  SETTINGS_COPY,
  settingsRowTitle,
} from "@overload/shared/settings/rows";
import { IconTile, Row } from "@/components/layered/grouped-list";

/**
 * The Export your data row in Settings → Your data (Public Accounts design
 * doc Screen 8, D4; spec §9, R7; a row since Overload 2.0 A4 design.md §9
 * S1). One Free button that downloads everything the account owns as a
 * single JSON file. It is never gated — capture, history, and export are
 * always free (CLAUDE.md) — so there is no upgrade note here.
 *
 * The download itself is served by GET /settings/export (a route handler that
 * resolves the account from the session). This island holds NO data access and
 * no credentials: it only fetches that URL and hands the bytes to the browser.
 *
 * States (a reducer, so they are unit-testable):
 *   - idle        the row reads "Export your data".
 *   - preparing   the row says "Preparing…" with a spinner and is disabled
 *                 while the whole-account file is assembled; the row keeps
 *                 its size.
 *   - error       the row says "Couldn't prepare your export. Try again." in
 *                 the destructive text color, announced; pressing it again
 *                 retries. Nothing partial is downloaded.
 * Success is a Sonner toast ("Your data is downloading."), after which the
 * state returns to idle.
 */

export type ExportState = "idle" | "preparing" | "error";

export type ExportAction =
  { type: "start" } | { type: "succeed" } | { type: "fail" };

export function exportReducer(
  state: ExportState,
  action: ExportAction,
): ExportState {
  switch (action.type) {
    case "start":
      return "preparing";
    case "succeed":
      // Back to idle; the toast carries the success signal.
      return "idle";
    case "fail":
      return "error";
    default:
      return state;
  }
}

const EXPORT_URL = "/settings/export";

/** Reads the filename the server chose from the Content-Disposition header. */
export function filenameFromDisposition(
  header: string | null,
  fallback: string,
): string {
  if (!header) return fallback;
  const match = /filename="?([^"]+)"?/i.exec(header);
  return match ? match[1] : fallback;
}

export function ExportRow() {
  const [state, dispatch] = useReducer(exportReducer, "idle");

  async function onExport() {
    dispatch({ type: "start" });
    try {
      const response = await fetch(EXPORT_URL, {
        headers: { Accept: "application/json" },
      });
      if (!response.ok) throw new Error(`export failed: ${response.status}`);
      const blob = await response.blob();
      const filename = filenameFromDisposition(
        response.headers.get("Content-Disposition"),
        "overload-export.json",
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
      dispatch({ type: "succeed" });
      toast.success("Your data is downloading.", { duration: 4000 });
    } catch {
      // The copy never reveals internals; the lifter simply retries.
      dispatch({ type: "fail" });
    }
  }

  const preparing = state === "preparing";

  return (
    <Row
      onClick={onExport}
      disabled={preparing}
      lead={<IconTile icon={Download} />}
      title={settingsRowTitle("export", "web")}
      subtitle={
        preparing ? (
          SETTINGS_COPY.exportPreparing
        ) : state === "error" ? (
          <span role="alert" className="text-destructive-text">
            {SETTINGS_COPY.exportFailed}
          </span>
        ) : undefined
      }
      trail={
        preparing ? (
          <Loader2
            aria-hidden
            className="size-4 animate-spin text-text-secondary motion-reduce:animate-none"
          />
        ) : undefined
      }
      chevron={!preparing}
    />
  );
}
