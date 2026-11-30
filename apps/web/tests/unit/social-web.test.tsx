/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";

/**
 * Pitch 27B on the web (design W3, W4, W6): the share dialog's three actions
 * — Send in Overload (pick, confirm the person, send), Copy link (the URL
 * only, announced), Share via… (the three-line message) — the block import
 * through an invitation, and the privacy form.
 */
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), refresh: jest.fn() }),
}));
const mockPush = jest.fn();
const mockShare = jest.fn();
jest.mock("@/app/(app)/share/actions", () => ({
  shareWorkoutAction: (...a: unknown[]) => mockShare(...a),
  revokeShareAction: jest.fn(),
  addSharedToPlanAction: jest.fn(),
  recordSharedWorkoutAction: jest.fn(),
}));
const mockSend = jest.fn();
const mockFriends = jest.fn();
const mockAccept = jest.fn();
jest.mock("@/app/(app)/shared/actions", () => ({
  sendInvitationAction: (...a: unknown[]) => mockSend(...a),
  recipientFriendsAction: (...a: unknown[]) => mockFriends(...a),
  searchPeopleAction: jest.fn(async () => ({
    ok: true,
    data: { results: [] },
  })),
  acceptInvitationAction: (...a: unknown[]) => mockAccept(...a),
  addSharedBlockAction: jest.fn(),
}));
const mockUpdate = jest.fn();
jest.mock("@/app/(app)/people/actions", () => ({
  updateSocialAction: (...a: unknown[]) => mockUpdate(...a),
}));

import { ShareWorkoutButton } from "@/components/sharing/share-workout-button";
import { AddBlockForm } from "@/components/social/add-block-form";
import { PrivacyForm } from "@/components/social/privacy-form";

const SHARE = {
  id: "s1",
  kind: "template" as const,
  title: "Upper A",
  code: "7K3QMZ8DXW2P4RTB9HJC",
  url: "https://staging.example/share/7K3QMZ8DXW2P4RTB9HJC",
  exerciseCount: 2,
  expiresAt: "2026-12-28T00:00:00.000Z",
  createdAt: "2026-11-28T00:00:00.000Z",
};

// jsdom has no ResizeObserver; Radix's Switch and RadioGroup measure with it.
class NoopResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as { ResizeObserver?: unknown }).ResizeObserver ??=
  NoopResizeObserver;

let container: HTMLDivElement;
let root: Root;
const writeText = jest.fn(async () => {});
beforeEach(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  jest.clearAllMocks();
  Object.assign(navigator, { clipboard: { writeText } });
  mockShare.mockResolvedValue({ ok: true, data: SHARE });
  mockFriends.mockResolvedValue({
    ok: true,
    data: {
      friends: [
        { username: "sam_lifts", displayName: "Sam", relationship: "friends" },
      ],
      incoming: [],
      outgoing: [],
      blocked: [],
    },
  });
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const byText = (text: string) =>
  [...document.querySelectorAll("button")].find((b) =>
    b.textContent?.includes(text),
  ) as HTMLButtonElement | undefined;

async function click(el: HTMLElement | undefined) {
  if (!el) throw new Error("missing element");
  await act(async () => {
    el.click();
  });
  await act(async () => {});
}

async function openDialog() {
  await act(async () => {
    root.render(
      <ShareWorkoutButton
        source={{ kind: "template", sessionId: "sess-1" }}
        title="Upper A"
      />,
    );
  });
  await click(byText("Share"));
}

describe("share dialog (W4)", () => {
  it("Copy link copies only the URL and announces it", async () => {
    await openDialog();
    await click(byText("Copy link"));
    expect(writeText).toHaveBeenCalledWith(SHARE.url);
    expect(document.querySelector('[role="status"]')?.textContent).toBe(
      "Link copied",
    );
  });

  it("Share via… hands the system sheet the three-line message", async () => {
    const share = jest.fn(async () => {});
    Object.assign(navigator, { share });
    await openDialog();
    await click(byText("Share via…"));
    expect(share).toHaveBeenCalledWith({
      text: `Here's a workout from Overload:\n\n${SHARE.url}\n\nCode: 7K3Q-MZ8D-XW2P-4RTB-9HJC`,
    });
    delete (navigator as { share?: unknown }).share;
  });

  it("Send in Overload: pick a friend, confirm the person, send this workout", async () => {
    mockSend.mockResolvedValue({
      ok: true,
      data: { refreshed: false, invitation: { id: "i1" } },
    });
    await openDialog();
    await click(byText("Send in Overload"));
    await click(byText("@sam_lifts"));
    expect(document.body.textContent).toContain("Sam (@sam_lifts)");
    await click(
      [...document.querySelectorAll("button")].find(
        (b) => b.textContent === "Send",
      ),
    );
    expect(mockSend).toHaveBeenCalledWith({
      username: "sam_lifts",
      kind: "template",
      sourceId: "sess-1",
    });
    expect(document.body.textContent).toContain("Sent to @sam_lifts.");
  });

  it("explains that Stop sharing ends the link only", async () => {
    await openDialog();
    await click(byText("Stop sharing"));
    expect(document.body.textContent).toContain(
      "Stops this link from working. Copies people already added stay theirs.",
    );
  });
});

describe("Add block to my plan (W6)", () => {
  it("accepts an invitation with its version and opens the new draft", async () => {
    mockAccept.mockResolvedValue({
      ok: true,
      data: { mesocycleId: "m1", name: "Block" },
    });
    await act(async () => {
      root.render(
        <AddBlockForm
          invitationId="inv-1"
          version="0123456789abcdef"
          blockedReason={null}
        />,
      );
    });
    await click(byText("Add block to my plan"));
    expect(mockAccept).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "inv-1",
        body: { version: "0123456789abcdef" },
        requestKey: expect.stringMatching(/^web:/),
      }),
    );
    // Pitch 27C RD-20: the block page then says it was added as a draft.
    expect(mockPush).toHaveBeenCalledWith("/plan/m1?added=1");
  });
});

describe("privacy form (W3)", () => {
  const INITIAL = {
    username: "william",
    displayName: "William",
    bio: null,
    discoverable: false,
    incomingShares: "friends" as const,
  };
  /** The server's profile: each save applies its body and returns the row. */
  let stored: typeof INITIAL & { bio: string | null };
  beforeEach(() => {
    stored = { ...INITIAL };
    mockUpdate.mockImplementation(async (body: object) => {
      stored = { ...stored, ...body };
      return { ok: true, data: { ...stored } };
    });
  });
  async function renderForm() {
    await act(async () => {
      root.render(<PrivacyForm initial={INITIAL} />);
    });
  }
  async function submit() {
    await act(async () => {
      container.querySelector("form")!.requestSubmit();
    });
    await act(async () => {});
  }
  async function typeBio(text: string) {
    const bio = container.querySelector<HTMLTextAreaElement>("#social-bio")!;
    await act(async () => {
      Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        "value",
      )!.set!.call(bio, text);
      bio.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  const discoverySwitch = () =>
    container.querySelector<HTMLButtonElement>("#social-discoverable")!;

  it("an unchanged form sends nothing, so it can't undo a choice made elsewhere", async () => {
    await renderForm();
    await submit();
    expect(mockUpdate).toHaveBeenCalledWith({});
    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      "Saved.",
    );
  });

  it("a bio edit sends only the bio, never the privacy choices the page opened with (post-TestFlight cleanup)", async () => {
    await renderForm();
    await typeBio("Lifting since 2019.");
    await submit();
    expect(mockUpdate).toHaveBeenLastCalledWith({
      bio: "Lifting since 2019.",
    });
    // Then turning discovery on sends only that: the bio was already saved.
    await act(async () => discoverySwitch().click());
    await submit();
    expect(mockUpdate).toHaveBeenLastCalledWith({ discoverable: true });
  });

  it("after a save the form shows what is stored, including a choice made on the phone meanwhile", async () => {
    await renderForm();
    expect(discoverySwitch().getAttribute("aria-checked")).toBe("false");
    // The phone turns discovery on after this page opened.
    stored = { ...stored, discoverable: true };
    await typeBio("Edited on the web.");
    await submit();
    expect(mockUpdate).toHaveBeenLastCalledWith({
      bio: "Edited on the web.",
    });
    expect(stored.discoverable).toBe(true);
    expect(discoverySwitch().getAttribute("aria-checked")).toBe("true");
    // Turning it off from here is a real change, so it is sent.
    await act(async () => discoverySwitch().click());
    await submit();
    expect(mockUpdate).toHaveBeenLastCalledWith({ discoverable: false });
  });

  it("a failed save keeps the change pending, so the retry sends it again", async () => {
    mockUpdate.mockResolvedValueOnce({
      ok: false,
      error: { code: "internal_error", message: "Couldn't save." },
    });
    await renderForm();
    await typeBio("Retry me.");
    await submit();
    await submit();
    expect(mockUpdate.mock.calls.map((c) => c[0])).toEqual([
      { bio: "Retry me." },
      { bio: "Retry me." },
    ]);
  });
});
