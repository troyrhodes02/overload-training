/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

/**
 * Overload 2.0 A5 (RD-A5-85, from the independent review of PR 2): Send
 * feedback reads Help's search words from `#message=` once it is in the
 * browser, so the words never reach the server (not on a prefetch, not on the
 * click, not in the server render). Only the first form takes them; the lifter
 * edits and sends it, or not.
 */
jest.mock("@/app/(app)/feedback/actions", () => ({
  submitFeedbackAction: jest.fn(),
}));
jest.mock("next/link", () => {
  const { createElement } = jest.requireActual<typeof import("react")>("react");
  return {
    __esModule: true,
    default: ({
      href,
      children,
      ...rest
    }: { href: string; children: React.ReactNode } & Record<string, unknown>) =>
      createElement("a", { href, ...rest }, children),
  };
});

import { SendFeedback } from "@/components/send-feedback/send-feedback-form";
import { feedbackQuestionHref } from "@/lib/feedback/prefill";

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no ResizeObserver; Radix's RadioGroup measures with it.
class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??=
  NoopResizeObserver;

let host: HTMLDivElement;
let root: Root;
const fetchSpy = jest.fn();

beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  (globalThis as { fetch?: unknown }).fetch = fetchSpy;
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  window.history.replaceState(null, "", "/");
  fetchSpy.mockReset();
});

const textarea = () => host.querySelector("textarea")!;

it("fills the message from the hash after mount, with Question chosen, and sends nothing", () => {
  window.history.replaceState(
    null,
    "",
    feedbackQuestionHref("  How do I add a set?  "),
  );
  expect(window.location.search).toBe("?category=question");
  act(() => root.render(<SendFeedback prefill={{ category: "question" }} />));
  expect(textarea().value).toBe("How do I add a set?");
  expect(
    host.querySelector("#fb-category-question")?.getAttribute("aria-checked"),
  ).toBe("true");
  expect(fetchSpy).not.toHaveBeenCalled();
  expect(host.textContent).not.toContain("Sent. Thanks");
});

it("trims the words to the shipped limit", () => {
  window.history.replaceState(null, "", feedbackQuestionHref("x".repeat(2500)));
  act(() => root.render(<SendFeedback prefill={{ category: "question" }} />));
  expect(textarea().value).toHaveLength(2000);
});

it("with no hash, the message starts empty", () => {
  window.history.replaceState(null, "", "/feedback?category=question");
  act(() => root.render(<SendFeedback prefill={{ category: "question" }} />));
  expect(textarea().value).toBe("");
});

it("ignores a repeated message", () => {
  window.history.replaceState(
    null,
    "",
    "/feedback?category=question#message=a&message=b",
  );
  act(() => root.render(<SendFeedback prefill={{ category: "question" }} />));
  expect(textarea().value).toBe("");
});
