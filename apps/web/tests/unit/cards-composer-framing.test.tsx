/**
 * @jest-environment jsdom
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { SetCardSourceDto } from "@overload/shared/contracts/cards";
import type { CardFraming } from "@overload/shared/cards/content";
import { CARD_COPY } from "@overload/shared/cards/copy";

/**
 * Pitch 28 R3 (design §17.3, RD-57, review R3 #6): the web composer itself
 * frames what it exports. Rendered for real, with the drawing and the
 * recorder stubbed: Adjust → Fit → Flip, then the downloaded image is the
 * preview drawn with that framing, and the recorded video is asked for the
 * same framing; the overlay is never framed. A finger left down when Adjust
 * closes never turns a later one-finger drag into a pinch.
 */

const SOURCE: SetCardSourceDto = {
  kind: "set",
  loggedSetId: "s",
  loggedSessionId: "w",
  exerciseName: "Hack Squat",
  weightLbs: 225,
  reps: 8,
  performedOnIso: "2026-12-01",
  identity: { displayName: null, username: null },
};

jest.mock("next/link", () => ({
  __esModule: true,
  default: ({ href, children }: { href: string; children: unknown }) => (
    <a href={href}>{children as never}</a>
  ),
}));
jest.mock("sonner", () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
jest.mock("@/app/(app)/cards/actions", () => ({
  refreshCardSourceAction: jest.fn(async () => ({ ok: true, data: SOURCE })),
}));

const mockDraw = jest.fn();
jest.mock("@overload/shared/cards/render", () => ({
  ...jest.requireActual("@overload/shared/cards/render"),
  drawProgressCard: (...args: unknown[]) => mockDraw(...args),
}));

const mockRecord = jest.fn<Promise<Blob>, [unknown]>(
  async () => new Blob(["v"], { type: "video/mp4" }),
);
const mockPreview = jest.fn<() => void, [unknown]>(() => () => {});
/** The picked clip's length (R5): 8 s unless a test says otherwise. */
let mockClipSeconds = 8;
jest.mock("@/components/cards/card-video", () => ({
  CardVideoCancelled: class extends Error {},
  cardRecorderType: () => ({ mime: "video/mp4", extension: "mp4" }),
  disposeCardVideo: jest.fn(),
  drawVideoFrame: jest.fn(),
  loadCardVideo: jest.fn(async () => ({
    ok: true,
    video: {
      url: "blob:clip",
      element: { videoWidth: 1920, videoHeight: 1080 },
      seconds: mockClipSeconds,
      bytes: 1000,
    },
  })),
  recordCardVideo: (o: unknown) => mockRecord(o),
  startVideoPreview: (o: unknown) => mockPreview(o),
}));

const mockFrames = jest.fn<Promise<string[]>, unknown[]>(async () => [
  "data:image/jpeg;base64,AA==",
]);
jest.mock("@/components/cards/card-trim", () => ({
  ...jest.requireActual("@/components/cards/card-trim"),
  makeWebCardFrames: (...a: unknown[]) => mockFrames(...a),
}));

import { toast } from "sonner";
import { ProgressCardComposer } from "@/components/cards/progress-card-composer";

const FIT_FLIPPED: CardFraming = {
  mode: "fit",
  zoom: 1,
  x: 0,
  y: 0,
  flip: true,
};

let root: Root;
let host: HTMLDivElement;

beforeAll(() => {
  (
    globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
  ).IS_REACT_ACT_ENVIRONMENT = true;
  // A 2D context that accepts every call.
  const ctx = new Proxy(
    {},
    { get: (_t, key) => (key === "canvas" ? undefined : () => undefined) },
  );
  HTMLCanvasElement.prototype.getContext = (() =>
    ctx) as unknown as HTMLCanvasElement["getContext"];
  HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback) {
    cb(new Blob(["i"], { type: "image/jpeg" }));
  };
  // The mark never loads in jsdom: say so, so the assets settle.
  Object.defineProperty(HTMLImageElement.prototype, "src", {
    configurable: true,
    set() {
      setTimeout(() => this.onerror?.(new Event("error")));
    },
  });
  window.matchMedia = (() => ({ matches: false })) as never;
  window.requestAnimationFrame = (cb) =>
    setTimeout(() => cb(0), 0) as unknown as number;
  window.cancelAnimationFrame = (id) => clearTimeout(id);
  (globalThis as { createImageBitmap?: unknown }).createImageBitmap =
    async () => ({
      width: 1600,
      height: 900,
      close() {},
    });
  URL.createObjectURL = () => "blob:out";
  URL.revokeObjectURL = () => {};
  HTMLAnchorElement.prototype.click = () => {};
});

beforeEach(async () => {
  mockClipSeconds = 8;
  mockFrames.mockClear();
  mockDraw.mockClear();
  mockRecord.mockClear();
  mockPreview.mockClear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => {
    root.render(
      <ProgressCardComposer
        initialSource={SOURCE}
        backHref="/history"
        backLabel="Workout"
      />,
    );
  });
  await settle();
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

async function settle() {
  for (let i = 0; i < 4; i++) {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 5));
    });
  }
}

function button(name: string | RegExp): HTMLElement {
  const all = [...host.querySelectorAll<HTMLElement>('button, [role="radio"]')];
  const b = all.find((el) =>
    typeof name === "string"
      ? el.textContent?.trim() === name
      : name.test(el.textContent ?? ""),
  );
  if (!b) throw new Error(`no button ${String(name)}`);
  return b;
}

async function click(el: HTMLElement) {
  await act(async () => el.click());
  await settle();
}

async function choose(file: File) {
  const input = host.querySelector<HTMLInputElement>(
    '[data-testid="card-photo-input"]',
  )!;
  Object.defineProperty(input, "files", { configurable: true, value: [file] });
  await act(async () => {
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await settle();
}

async function adjustFitFlip() {
  await click(button(CARD_COPY.adjust.action));
  await click(button(CARD_COPY.adjust.fit));
  await click(button(new RegExp(CARD_COPY.adjust.flip)));
}

const canvas = () =>
  host.querySelector<HTMLCanvasElement>('[data-testid="card-preview"]')!;

function pointer(type: string, id: number, x: number, y: number) {
  const e = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y });
  Object.assign(e, { pointerId: id });
  return e;
}

describe("the web composer frames its exports (R3)", () => {
  it("a photo: the downloaded image is the preview drawn Fit and flipped", async () => {
    await choose(new File(["p"], "lift.png", { type: "image/png" }));
    await adjustFitFlip();
    expect(canvas().getAttribute("role")).toBe("application");
    expect(canvas().getAttribute("aria-label")).toMatch(/Fit, 100 %, flipped/);
    await click(button(CARD_COPY.adjust.done));
    expect(canvas().getAttribute("role")).toBe("img");
    // The download is the preview canvas's pixels, as last drawn (tiles
    // draw every template; the preview draws the chosen one).
    const designs = mockDraw.mock.calls
      .map((c) => c[2] as { template: string })
      .filter((d) => d.template === "classic");
    expect(designs.at(-1)).toEqual({
      template: "classic",
      background: "photo",
      framing: FIT_FLIPPED,
    });
    await click(button(CARD_COPY.download));
    expect(toast.success).toHaveBeenCalledWith(CARD_COPY.downloaded);
  });

  it("a video: every recorded frame is asked for the framing; the overlay isn't framed", async () => {
    await choose(new File(["v"], "lift.mp4", { type: "video/mp4" }));
    await adjustFitFlip();
    expect(mockPreview.mock.calls.at(-1)?.[0]).toMatchObject({
      framing: FIT_FLIPPED,
    });
    await click(button(CARD_COPY.adjust.done));
    mockDraw.mockClear();
    await click(button(CARD_COPY.downloadVideo));
    expect(mockRecord).toHaveBeenCalledTimes(1);
    expect(mockRecord.mock.calls[0]![0]).toMatchObject({
      framing: FIT_FLIPPED,
    });
    // The overlay drawn for the recording carries no framing.
    for (const call of mockDraw.mock.calls) {
      expect(call[2]).toEqual({ template: "classic", background: "video" });
    }
  });

  it("an unchanged framing records exactly as R1 did", async () => {
    await choose(new File(["v"], "lift.mp4", { type: "video/mp4" }));
    await click(button(CARD_COPY.downloadVideo));
    expect(mockRecord.mock.calls[0]![0]).toMatchObject({
      framing: { mode: "fill", zoom: 1, x: 0, y: 0, flip: false },
    });
  });

  it("a finger left down when Adjust closes doesn't turn the next drag into a pinch", async () => {
    await choose(new File(["p"], "lift.png", { type: "image/png" }));
    await click(button(CARD_COPY.adjust.action));
    // Finger 1 rests on the card while Done is tapped.
    await act(async () => {
      canvas().dispatchEvent(pointer("pointerdown", 1, 100, 100));
    });
    await click(button(CARD_COPY.adjust.done));
    await click(button(CARD_COPY.adjust.action));
    // A one-finger drag: it moves, and never zooms.
    await act(async () => {
      canvas().dispatchEvent(pointer("pointerdown", 2, 100, 100));
      canvas().dispatchEvent(pointer("pointermove", 2, 160, 100));
      canvas().dispatchEvent(pointer("pointerup", 2, 160, 100));
    });
    await settle();
    expect(canvas().getAttribute("aria-label")).toMatch(/Fill, 100 %/);
  });
});

describe("the web composer places the card's text (R4, RD-68, RD-71)", () => {
  const radios = () => [
    ...host.querySelectorAll<HTMLButtonElement>(
      '[role="radiogroup"][aria-labelledby="card-position-label"] [role="radio"]',
    ),
  ];
  const checked = () =>
    radios()
      .filter((r) => r.getAttribute("aria-checked") === "true")
      .map((r) => r.getAttribute("aria-label"));
  const lastDesign = (template = "classic") =>
    mockDraw.mock.calls
      .map((c) => c[2] as Record<string, unknown>)
      .filter((d) => d.template === template)
      .at(-1);
  const key = async (el: HTMLElement, k: string) => {
    await act(async () => {
      el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
    });
    await settle();
  };
  const tile = (name: string) =>
    [...host.querySelectorAll<HTMLElement>('[role="radio"]')].find(
      (el) => el.textContent?.trim() === name,
    )!;

  it("nine radios in reading order, one tab stop, each template's default", async () => {
    expect(radios().map((r) => r.getAttribute("aria-label"))).toEqual([
      "Top left",
      "Top center",
      "Top right",
      "Middle left",
      "Middle center",
      "Middle right",
      "Bottom left",
      "Bottom center",
      "Bottom right",
    ]);
    expect(checked()).toEqual(["Bottom left"]);
    expect(radios().filter((r) => r.tabIndex === 0)).toHaveLength(1);
    expect(
      host.querySelector('[data-testid="card-position-name"]')!.textContent,
    ).toBe("Bottom left");
    // Nothing picked: the drawing names no position (R3's cards exactly).
    expect(lastDesign()).toEqual({ template: "classic", background: "dark" });
    await click(tile(CARD_COPY.templates.panel));
    expect(checked()).toEqual(["Bottom center"]);
  });

  it("arrow keys move the selection in two dimensions; the preview follows", async () => {
    const start = radios()[6]!;
    start.focus();
    await key(start, "ArrowUp");
    expect(checked()).toEqual(["Middle left"]);
    expect(document.activeElement?.getAttribute("aria-label")).toBe(
      "Middle left",
    );
    await key(document.activeElement as HTMLElement, "ArrowRight");
    expect(checked()).toEqual(["Middle center"]);
    await key(document.activeElement as HTMLElement, "ArrowUp");
    await key(document.activeElement as HTMLElement, "ArrowUp");
    expect(checked()).toEqual(["Top center"]);
    await key(document.activeElement as HTMLElement, "End");
    expect(checked()).toEqual(["Bottom right"]);
    await key(document.activeElement as HTMLElement, "ArrowRight");
    expect(checked()).toEqual(["Top left"]);
    expect(lastDesign()).toEqual({
      template: "classic",
      background: "dark",
      position: "top-left",
    });
  });

  it("a picked position holds across templates and media, and reaches the download and every recorded frame's overlay", async () => {
    await click(radios()[2]!); // Top right
    expect(lastDesign()).toMatchObject({ position: "top-right" });
    // The tiles draw every template there too.
    expect(lastDesign("spotlight")).toMatchObject({ position: "top-right" });
    await click(tile(CARD_COPY.templates.panel));
    expect(checked()).toEqual(["Top right"]);
    await choose(new File(["v"], "lift.mp4", { type: "video/mp4" }));
    expect(checked()).toEqual(["Top right"]);
    mockDraw.mockClear();
    await click(button(CARD_COPY.downloadVideo));
    expect(mockRecord).toHaveBeenCalledTimes(1);
    // The recording's overlay: the chosen template and position, no framing.
    expect(mockDraw.mock.calls.at(-1)![2]).toEqual({
      template: "panel",
      background: "video",
      position: "top-right",
    });
  });

  it("clicking the shown default chooses it: it then holds on every template", async () => {
    await click(radios()[6]!); // Bottom left, Classic's default
    expect(lastDesign()).toMatchObject({ position: "bottom-left" });
    await click(tile(CARD_COPY.templates.panel));
    expect(checked()).toEqual(["Bottom left"]);
  });

  it("Adjust hides the grid; Done brings back the same choice", async () => {
    await choose(new File(["p"], "lift.png", { type: "image/png" }));
    await click(radios()[4]!);
    await click(button(CARD_COPY.adjust.action));
    expect(radios()).toHaveLength(0);
    await click(button(CARD_COPY.adjust.done));
    expect(checked()).toEqual(["Middle center"]);
    await click(button(CARD_COPY.download));
    expect(lastDesign()).toMatchObject({
      background: "photo",
      position: "middle-center",
    });
  });
});

describe("positionForKey", () => {
  it("steps in reading order across rows, moves rows, and stops at the edges", async () => {
    const { positionForKey } = await import("@/components/cards/card-position");
    expect(positionForKey("ArrowRight", 2)).toBe(3);
    expect(positionForKey("ArrowRight", 8)).toBe(0);
    expect(positionForKey("ArrowLeft", 0)).toBe(8);
    expect(positionForKey("ArrowDown", 1)).toBe(4);
    expect(positionForKey("ArrowDown", 7)).toBe(7);
    expect(positionForKey("ArrowUp", 2)).toBe(2);
    expect(positionForKey("Home", 5)).toBe(0);
    expect(positionForKey("End", 5)).toBe(8);
    expect(positionForKey("Enter", 5)).toBeNull();
  });
});

describe("the web composer's 60 s videos and Change media (R5 Step 1, design §19, RD-74 to RD-77)", () => {
  const exportLine = () =>
    host.querySelector('[data-testid="card-export-line"]')?.textContent ?? null;
  const video = () => new File(["v"], "lift.mp4", { type: "video/mp4" });
  const photo = () => new File(["p"], "lift.jpg", { type: "image/jpeg" });
  const pressed = (name: string) =>
    button(name).getAttribute("aria-pressed") ??
    button(name).getAttribute("data-state");

  it("the owner's 47 s clip: the whole clip is previewed, said, and recorded", async () => {
    mockClipSeconds = 47;
    await choose(video());
    expect(exportLine()).toBe("Exports the whole clip · 0:47");
    expect(mockPreview.mock.calls.at(-1)?.[0]).toMatchObject({
      clip: { start: 0, end: 47 },
    });
    expect(host.textContent).toContain(CARD_COPY.mediaVideo("0:47"));
    await click(button(CARD_COPY.downloadVideo));
    expect(mockRecord.mock.calls[0]![0]).toMatchObject({
      seconds: 47,
      clip: { start: 0, end: 47 },
    });
  });

  it("a 72 s clip: its first 60 s, and the line says so", async () => {
    mockClipSeconds = 72;
    await choose(video());
    expect(exportLine()).toBe("Exports 0:00.0–1:00.0 of 1:12 · Up to 60 s");
    expect(host.textContent).toContain(CARD_COPY.mediaVideo("1:00"));
    expect(mockPreview.mock.calls.at(-1)?.[0]).toMatchObject({
      clip: { start: 0, end: 60 },
    });
    await click(button(CARD_COPY.downloadVideo));
    expect(mockRecord.mock.calls[0]![0]).toMatchObject({
      seconds: 72,
      clip: { start: 0, end: 60 },
    });
  });

  it("the line shows only for a video background", async () => {
    await choose(video());
    expect(exportLine()).not.toBeNull();
    await click(button("Dark"));
    expect(exportLine()).toBeNull();
  });

  it("Change… and Remove appear once media is chosen", async () => {
    expect(() => button(CARD_COPY.changeWeb)).toThrow();
    expect(() => button(CARD_COPY.remove)).toThrow();
    await choose(photo());
    expect(button(CARD_COPY.changeWeb).getAttribute("aria-label")).toBe(
      CARD_COPY.changeLabel,
    );
    expect(button(CARD_COPY.remove).getAttribute("aria-label")).toBe(
      CARD_COPY.removeLabel,
    );
  });

  it("changing media keeps the template, details, and position; framing and range reset", async () => {
    const tile = (name: string) =>
      [...host.querySelectorAll<HTMLElement>('[role="radio"]')].find(
        (el) => el.textContent?.trim() === name,
      )!;
    await choose(photo());
    await click(tile(CARD_COPY.templates.panel));
    const topRight = host.querySelector<HTMLElement>(
      '[role="radiogroup"][aria-labelledby="card-position-label"] [aria-label="Top right"]',
    )!;
    await click(topRight);
    const dateBefore = pressed(CARD_COPY.details.date);
    await click(button(CARD_COPY.details.date));
    const dateAfter = pressed(CARD_COPY.details.date);
    expect(dateAfter).not.toBe(dateBefore);
    await adjustFitFlip();
    await click(button(CARD_COPY.adjust.done));
    mockClipSeconds = 72;
    await choose(video());
    mockDraw.mockClear();
    await click(button(CARD_COPY.downloadVideo));
    const recorded = mockRecord.mock.calls.at(-1)![0] as Record<
      string,
      unknown
    >;
    expect(recorded).toMatchObject({
      clip: { start: 0, end: 60 },
      framing: { mode: "fill", zoom: 1, x: 0, y: 0, flip: false },
    });
    expect(mockDraw.mock.calls.at(-1)![2]).toEqual({
      template: "panel",
      background: "video",
      position: "top-right",
    });
    expect(pressed(CARD_COPY.details.date)).toBe(dateAfter);
  });

  it("Remove drops the media and returns to Dark", async () => {
    await choose(video());
    await click(button(CARD_COPY.remove));
    expect(exportLine()).toBeNull();
    expect(() => button(CARD_COPY.changeWeb)).toThrow();
    expect(button(CARD_COPY.mediaWeb)).toBeTruthy();
    expect(button("Dark").getAttribute("aria-checked")).toBe("true");
  });
});

describe("the web composer's Trim (R5 Step 2, design §19.4, RD-81)", () => {
  const video = () => new File(["v"], "lift.mp4", { type: "video/mp4" });
  const q = (id: string) =>
    host.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const readout = () => q("card-trim-readout")?.textContent ?? null;
  const key = async (el: HTMLElement, k: string) => {
    await act(async () => {
      el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true }));
    });
  };
  const lastClip = () =>
    (mockPreview.mock.calls.at(-1)?.[0] as { clip: unknown; still: boolean })
      .clip;
  async function openTrim(seconds = 72) {
    mockClipSeconds = seconds;
    await choose(video());
    await click(q("card-trim-button")!);
  }
  /** 288 px across: 4 px a second of a 72 s clip. */
  function sized() {
    q("card-trim-timeline")!.getBoundingClientRect = () =>
      ({
        left: 100,
        width: 288,
        top: 0,
        height: 48,
        right: 388,
        bottom: 48,
      }) as DOMRect;
  }
  const pointer = (type: string, x: number) => {
    const e = new MouseEvent(type, { bubbles: true, clientX: x });
    Object.assign(e, { pointerId: 1 });
    return e;
  };

  it("Trim is offered for a video background only", async () => {
    expect(q("card-trim-button")).toBeNull();
    await choose(new File(["p"], "a.jpg", { type: "image/jpeg" }));
    expect(q("card-trim-button")).toBeNull();
    mockClipSeconds = 72;
    await choose(video());
    expect(q("card-trim-button")).not.toBeNull();
  });

  it("the panel: readout, sliders, frames made once, the Position grid set aside", async () => {
    await openTrim();
    expect(readout()).toBe("Start 0:00.0Length 1:00.0End 1:00.0");
    const start = q("card-trim-start")!;
    expect(start.getAttribute("role")).toBe("slider");
    expect(start.getAttribute("aria-label")).toBe(CARD_COPY.trim.startHandle);
    expect(start.getAttribute("aria-valuetext")).toBe("0:00.0");
    expect(mockFrames).toHaveBeenCalledTimes(1);
    expect(mockFrames.mock.calls[0]!.slice(0, 2)).toEqual(["blob:clip", 72]);
    expect(
      host.querySelectorAll('[data-testid="card-trim-timeline"] img'),
    ).toHaveLength(1);
    expect(
      host.querySelector('[aria-labelledby="card-position-label"]'),
    ).toBeNull();
    await click(button(CARD_COPY.trim.done));
    await click(q("card-trim-button")!);
    expect(mockFrames).toHaveBeenCalledTimes(1);
  });

  it("keys: arrows half a second, Page Up 5 s, Home and End to the limits", async () => {
    await openTrim();
    const start = q("card-trim-start")!;
    await key(start, "ArrowRight");
    expect(readout()).toBe("Start 0:00.5Length 0:59.5End 1:00.0");
    await key(start, "PageUp");
    expect(readout()).toBe("Start 0:05.5Length 0:54.5End 1:00.0");
    await key(start, "End");
    expect(readout()).toBe("Start 0:59.0Length 0:01.0End 1:00.0");
    await key(start, "Home");
    expect(readout()).toBe("Start 0:00.0Length 1:00.0End 1:00.0");
    const end = q("card-trim-end")!;
    await key(end, "End");
    // Past 60 s the start comes along.
    expect(readout()).toBe("Start 0:12.0Length 1:00.0End 1:12.0");
    await key(end, "PageDown");
    expect(readout()).toBe("Start 0:12.0Length 0:55.0End 1:07.0");
  });

  it("a pointer drags a handle (the preview holds its frame) and slides the range", async () => {
    await openTrim();
    sized();
    const timeline = q("card-trim-timeline")!;
    await act(async () => {
      timeline.dispatchEvent(pointer("pointerdown", 101));
      timeline.dispatchEvent(pointer("pointermove", 141)); // +10 s
    });
    await settle();
    expect(readout()).toBe("Start 0:10.0Length 0:50.0End 1:00.0");
    expect(mockPreview.mock.calls.at(-1)?.[0]).toMatchObject({
      still: true,
      clip: { start: 10 },
    });
    await act(async () => timeline.dispatchEvent(pointer("pointerup", 141)));
    await settle();
    expect(lastClip()).toEqual({ start: 10, end: 60 });
    // Slide from the middle of the range by +12 s: stops at the clip's end.
    await act(async () => {
      timeline.dispatchEvent(pointer("pointerdown", 250));
      timeline.dispatchEvent(pointer("pointermove", 298));
      timeline.dispatchEvent(pointer("pointerup", 298));
    });
    await settle();
    expect(readout()).toBe("Start 0:22.0Length 0:50.0End 1:12.0");
  });

  it("Cancel restores, Reset defaults, Done keeps; the recording uses the range", async () => {
    await openTrim();
    await key(q("card-trim-start")!, "PageUp");
    await click(button(CARD_COPY.trim.done));
    expect(host.textContent).toContain("Exports 0:05.0–1:00.0 of 1:12");
    await click(q("card-trim-button")!);
    await key(q("card-trim-start")!, "PageUp");
    await click(
      host.querySelector<HTMLElement>(
        `button[aria-label="${CARD_COPY.trim.cancelLabel}"]`,
      )!,
    );
    expect(host.textContent).toContain("Exports 0:05.0–1:00.0 of 1:12");
    await click(q("card-trim-button")!);
    await click(button(new RegExp(CARD_COPY.trim.reset)));
    expect(readout()).toBe("Start 0:00.0Length 1:00.0End 1:00.0");
    await key(q("card-trim-end")!, "End");
    await click(button(CARD_COPY.trim.done));
    await click(button(CARD_COPY.downloadVideo));
    expect(mockRecord.mock.calls.at(-1)![0]).toMatchObject({
      seconds: 72,
      clip: { start: 12, end: 72 },
    });
  });

  it("new media closes Trim and starts a fresh range", async () => {
    await openTrim();
    await key(q("card-trim-start")!, "PageUp");
    mockClipSeconds = 47;
    await choose(video());
    expect(q("card-trim-panel")).toBeNull();
    expect(host.textContent).toContain("Exports the whole clip · 0:47");
  });

  it("no export while Trim is open: the range isn't settled (review)", async () => {
    await openTrim();
    await key(q("card-trim-start")!, "PageUp");
    const download = button(CARD_COPY.downloadVideo) as HTMLButtonElement;
    expect(download.disabled).toBe(true);
    await click(download);
    expect(mockRecord).not.toHaveBeenCalled();
    await click(button(CARD_COPY.trim.done));
    await click(button(CARD_COPY.downloadVideo));
    expect(mockRecord.mock.calls.at(-1)![0]).toMatchObject({
      clip: { start: 5, end: 60 },
    });
  });

  it("new media drops the old clip's frames, and its late result (review, RD-82)", async () => {
    let finish: (v: string[]) => void = () => undefined;
    mockFrames.mockImplementationOnce(
      () => new Promise<string[]>((r) => (finish = r)),
    );
    await openTrim();
    const signal = mockFrames.mock.calls[0]![2] as AbortSignal;
    mockClipSeconds = 47;
    await choose(video());
    expect(signal.aborted).toBe(true);
    await act(async () => finish(["data:image/jpeg;base64,OLD"]));
    await click(q("card-trim-button")!);
    // Fresh frames for the new clip, never the old one's.
    expect(mockFrames).toHaveBeenCalledTimes(2);
    expect(host.innerHTML).not.toContain("OLD");
  });
});
