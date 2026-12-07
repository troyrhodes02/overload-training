/**
 * @jest-environment jsdom
 */
import { startVideoPreview } from "@/components/cards/card-video";

/**
 * The web preview's loop (Pitch 28 R5, RD-76, review): the range loops in
 * the draw loop, never with the element's own `loop`, which wraps to 0:00
 * and would show footage before a later start. Mid-seek the last picture
 * stays, so a stale frame outside the range is never drawn.
 */
function fakeVideo() {
  return {
    loop: true,
    muted: false,
    ended: false,
    seeking: false,
    currentTime: 0,
    videoWidth: 0,
    videoHeight: 0,
    play: jest.fn(async () => undefined),
    pause: jest.fn(),
  };
}

function fakeCtx() {
  const draws: number[] = [];
  const ctx = {
    canvas: { width: 1080, height: 1920 },
    fillStyle: "",
    fillRect: jest.fn(),
    drawImage: jest.fn(() => draws.push(1)),
    save: jest.fn(),
    restore: jest.fn(),
    scale: jest.fn(),
  };
  return { ctx, draws };
}

let frames: FrameRequestCallback[] = [];
beforeEach(() => {
  frames = [];
  jest
    .spyOn(window, "requestAnimationFrame")
    .mockImplementation((cb) => frames.push(cb));
  jest
    .spyOn(window, "cancelAnimationFrame")
    .mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());
/** Run the next animation frame. */
const tick = () => frames.shift()!(0);

function start(clip: { start: number; end: number }, still = false) {
  const video = fakeVideo();
  const { ctx, draws } = fakeCtx();
  const stop = startVideoPreview({
    ctx: ctx as unknown as CanvasRenderingContext2D,
    video: video as unknown as HTMLVideoElement,
    overlay: {} as CanvasImageSource,
    clip,
    follow: false,
    still,
  });
  return { video, draws, stop };
}

it("never loops natively; starts at the range's start", () => {
  const { video } = start({ start: 30, end: 72 });
  expect(video.loop).toBe(false);
  expect(video.currentTime).toBe(30);
  expect(video.play).toHaveBeenCalled();
});

it("a range to the clip's end restarts at its start when the clip ends, not at 0:00", () => {
  const { video } = start({ start: 30, end: 72 });
  video.currentTime = 71.99;
  video.ended = true;
  tick();
  expect(video.currentTime).toBe(30);
  expect(video.play).toHaveBeenCalledTimes(2);
});

it("seeks back at the range's end, and keeps the last picture mid-seek", () => {
  const { video, draws } = start({ start: 10, end: 40 });
  const drawn = draws.length;
  video.currentTime = 40;
  tick();
  expect(video.currentTime).toBe(10);
  // The seek has not landed: nothing new is drawn.
  video.seeking = true;
  tick();
  expect(draws.length).toBe(drawn + 1);
  video.seeking = false;
  tick();
  expect(draws.length).toBe(drawn + 2);
});

it("held (Reduce Motion): paused at the start, no restart at the end", () => {
  const { video } = start({ start: 5, end: 20 }, true);
  expect(video.pause).toHaveBeenCalled();
  expect(video.currentTime).toBe(5);
  video.ended = true;
  tick();
  expect(video.play).not.toHaveBeenCalled();
});
