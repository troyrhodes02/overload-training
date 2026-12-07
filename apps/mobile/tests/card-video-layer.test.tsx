import { render } from "@testing-library/react-native";
import { CardVideoLayer } from "../src/cards/CardVideoLayer";

/**
 * The preview's loop (Pitch 28 R5, RD-76, review): the layer loops the
 * range itself, never with the player's own loop, which would wrap to 0:00
 * and show footage before a later start.
 */
type Listener = (e: { currentTime: number }) => void;
const mockPlayer = {
  muted: false,
  loop: true,
  audioMixingMode: "",
  timeUpdateEventInterval: 0,
  currentTime: 0,
  play: jest.fn(),
  pause: jest.fn(),
  listeners: {} as Record<string, Listener[]>,
  addListener(event: string, fn: Listener) {
    (this.listeners[event] ??= []).push(fn);
    return {
      remove: () => {
        this.listeners[event] = this.listeners[event]!.filter((f) => f !== fn);
      },
    };
  },
  emit(event: string, currentTime = 0) {
    for (const fn of this.listeners[event] ?? []) fn({ currentTime });
  },
};
jest.mock("expo-video", () => ({
  useVideoPlayer: (_uri: string, setup: (p: unknown) => void) => {
    setup(mockPlayer);
    return mockPlayer;
  },
  VideoView: () => null,
}));

const PAGE = { left: 0, top: 0, width: 100, height: 178, radius: 0 };
const layer = (props: Partial<Parameters<typeof CardVideoLayer>[0]> = {}) => (
  <CardVideoLayer
    uri="file:///cache/clip.mov"
    clip={{ start: 30, end: 72 }}
    still={false}
    pages={[PAGE]}
    {...props}
  />
);

beforeEach(() => {
  mockPlayer.listeners = {};
  mockPlayer.currentTime = 0;
  mockPlayer.play.mockClear();
  mockPlayer.pause.mockClear();
});

it("never loops natively; starts at the range's start and plays", async () => {
  await render(layer());
  expect(mockPlayer.loop).toBe(false);
  expect(mockPlayer.muted).toBe(true);
  expect(mockPlayer.currentTime).toBe(30);
  expect(mockPlayer.play).toHaveBeenCalledTimes(1);
});

it("a range to the clip's end restarts at its start when the clip ends, not at 0:00", async () => {
  await render(layer());
  mockPlayer.currentTime = 72;
  mockPlayer.emit("playToEnd");
  expect(mockPlayer.currentTime).toBe(30);
  expect(mockPlayer.play).toHaveBeenCalledTimes(2);
});

it("a range inside the clip seeks back at its end, and when the playhead is before it", async () => {
  await render(layer({ clip: { start: 10, end: 40 } }));
  mockPlayer.currentTime = 40;
  mockPlayer.emit("timeUpdate", 40);
  expect(mockPlayer.currentTime).toBe(10);
  mockPlayer.currentTime = 2;
  mockPlayer.emit("timeUpdate", 2);
  expect(mockPlayer.currentTime).toBe(10);
  mockPlayer.currentTime = 25;
  mockPlayer.emit("timeUpdate", 25);
  expect(mockPlayer.currentTime).toBe(25);
});

it("held (Reduce Motion or a moving Trim handle): paused, no loop listeners", async () => {
  const { rerender } = await render(layer({ still: true }));
  expect(mockPlayer.pause).toHaveBeenCalled();
  expect(mockPlayer.currentTime).toBe(30);
  expect(mockPlayer.listeners.playToEnd ?? []).toHaveLength(0);
  await rerender(layer({ scrub: 50 }));
  expect(mockPlayer.currentTime).toBe(50);
  expect(mockPlayer.listeners.timeUpdate ?? []).toHaveLength(0);
});
