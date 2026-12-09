/**
 * Overload 2.0 A5 PR 3 (spec §11.1, §13 "Old routes"; design §5, §15, §16):
 * the iPhone Help & guides on the real Expo Router, with the app's own route
 * files. `/more/help` is a folder now and still answers the same URL, so
 * every link and older build lands on Help home; topics and articles deep
 * link into the You stack; an article's link opens its own tab; You's "?"
 * and Settings → Help & guides open Help; and "Not what you need?" carries
 * the search words to Send feedback inside the app, sending nothing.
 */
import { Text } from "react-native";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Stack, router } from "expo-router";
import {
  act,
  fireEvent,
  renderRouter,
  screen,
} from "expo-router/testing-library";
import { helpArticle } from "@overload/shared/help/catalog";
import { HELP_COPY } from "@overload/shared/help/copy";
import { ApiError } from "../src/api/errors";
import { createQueryClient, QUERY_KEYS } from "../src/api/queries";
import { FeedbackScreen } from "../src/account/FeedbackScreen";
import { resetFeedbackDraft } from "../src/account/feedback-model";
import { RootNavigator } from "../src/app-state/RootNavigator";
import { ThemeProvider } from "../src/ui/ThemeProvider";
import MoreRoute from "../src/app/(tabs)/more/index";
import SettingsRoute from "../src/app/(tabs)/more/settings";
import HelpHomeRoute from "../src/app/(tabs)/more/help/index";
import HelpArticleRoute from "../src/app/(tabs)/more/help/[articleId]";
import HelpTopicRoute from "../src/app/(tabs)/more/help/topic/[topicId]";
import { appConfig, meDto } from "./harness";

const mockApi = { request: jest.fn() };
jest.mock("../src/api/ApiProvider", () => ({ useApi: () => mockApi }));
jest.mock("../src/auth/session", () => ({
  useSession: () => ({ signOut: jest.fn() }),
}));
const mockTour = { start: jest.fn(() => true), active: false };
jest.mock("../src/tour/TourProvider", () => ({ useTour: () => mockTour }));

function label(text: string) {
  return function Screen() {
    return <Text>{text}</Text>;
  };
}

const routes = {
  _layout: () => <RootNavigator signedIn background="#fff" />,
  "(tabs)/_layout": () => <Stack screenOptions={{ headerShown: false }} />,
  "(tabs)/today/_layout": () => <Stack />,
  "(tabs)/today/index": label("Today screen"),
  "(tabs)/history/_layout": () => <Stack />,
  "(tabs)/history/index": label("History screen"),
  // As the app's You stack: a deep link still has You beneath it.
  "(tabs)/more/_layout": {
    default: () => <Stack />,
    unstable_settings: { initialRouteName: "index" },
  },
  "(tabs)/more/index": MoreRoute,
  "(tabs)/more/settings": SettingsRoute,
  "(tabs)/more/help/index": HelpHomeRoute,
  "(tabs)/more/help/[articleId]": HelpArticleRoute,
  "(tabs)/more/help/topic/[topicId]": HelpTopicRoute,
  feedback: () => <FeedbackScreen />,
};

let client: QueryClient;
function Wrapper({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 393, height: 852 },
        insets: { top: 59, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

/** renderRouter runs on fake timers: let `ms` pass in small steps. */
async function settle(ms = 40) {
  for (let t = 0; t < ms; t += 5) {
    await act(async () => {
      jest.advanceTimersByTime(5);
    });
  }
}

async function open(initialUrl: string) {
  const r = await renderRouter(routes, { initialUrl, wrapper: Wrapper });
  await settle();
  return r;
}

const press = async (name: string | RegExp) => {
  await fireEvent.press(screen.getByRole("button", { name }));
  await settle();
};

const title = (id: string) => helpArticle(id, "ios")!.title;

type NavState = { routes: { name: string; state?: NavState }[] };

/** The You stack's screens, bottom to top. */
function youStack(r: { getRouterState(): unknown }): string[] {
  const find = (s: NavState | undefined): string[] | null => {
    if (!s) return null;
    if (s.routes.some((x) => x.name.startsWith("help/"))) {
      return s.routes.map((x) => x.name);
    }
    for (const x of s.routes) {
      const hit = find(x.state);
      if (hit) return hit;
    }
    return null;
  };
  return find(r.getRouterState() as NavState) ?? [];
}

beforeEach(() => {
  jest.clearAllMocks();
  resetFeedbackDraft();
  client = createQueryClient();
  const defaults = client.getDefaultOptions();
  client.setDefaultOptions({
    ...defaults,
    queries: {
      ...defaults.queries,
      gcTime: Infinity,
      retry: false,
      staleTime: Infinity,
    },
  });
  client.setQueryData(QUERY_KEYS.appConfig, appConfig());
  client.setQueryData(QUERY_KEYS.me, meDto());
  mockApi.request.mockImplementation(async () => {
    throw new ApiError("not_found", "nope", 404);
  });
});

describe("deep links into Help", () => {
  it("/more/help (the route every build knows) is Help home", async () => {
    const r = await open("/more/help");
    expect(r.getPathname()).toBe("/more/help");
    expect(screen.getByLabelText(HELP_COPY.searchLabel)).toBeTruthy();
    expect(screen.getByRole("header", { name: "Topics" })).toBeTruthy();
  });

  it("/more/help?q= opens with the search", async () => {
    await open("/more/help?q=what%20is%20rir");
    expect(screen.getByLabelText(HELP_COPY.searchLabel).props.value).toBe(
      "what is rir",
    );
    expect(screen.getByText(title("what-is-rir"))).toBeTruthy();
  });

  it("/more/help/<article> opens the article in the You stack", async () => {
    const r = await open("/more/help/why-deload");
    expect(r.getPathname()).toBe("/more/help/why-deload");
    expect(
      screen.getByRole("header", { name: title("why-deload") }),
    ).toBeTruthy();
  });

  it("/more/help/topic/<topic> opens the topic", async () => {
    await open("/more/help/topic/progress");
    expect(
      screen.getByRole("button", {
        name: new RegExp(`^${title("how-calls-work")}, `),
      }),
    ).toBeTruthy();
  });

  it("an old or web-only link lands on the moved notice, then Help home in its place", async () => {
    const r = await open("/more/help/subscribe-on-iphone");
    expect(screen.getByText("This guide has moved.")).toBeTruthy();
    await press("Go to Help & guides");
    expect(r.getPathname()).toBe("/more/help");
    expect(screen.getByLabelText(HELP_COPY.searchLabel)).toBeTruthy();
    expect(youStack(r)).toEqual(["index", "help/index"]);
  });

  it("the moved notice reached from Help home goes back to it, never stacking a second", async () => {
    const r = await open("/more");
    await press("Help");
    await act(async () => {
      router.push("/more/help/not-a-guide");
    });
    await settle();
    expect(screen.getByText("This guide has moved.")).toBeTruthy();
    expect(youStack(r)).toEqual(["index", "help/index", "help/[articleId]"]);
    await press("Go to Help & guides");
    expect(r.getPathname()).toBe("/more/help");
    expect(youStack(r)).toEqual(["index", "help/index"]);
  });

  it("an unknown topic shows the moved notice (RD-A5-91)", async () => {
    const r = await open("/more/help/topic/nope");
    expect(screen.getByText("This guide has moved.")).toBeTruthy();
    await press("Go to Help & guides");
    expect(r.getPathname()).toBe("/more/help");
  });

  it("/more/help?section=contact is Help home, at Still stuck?", async () => {
    const r = await open("/more/help?section=contact");
    expect(r.getPathname()).toBe("/more/help");
    expect(screen.getByRole("header", { name: "Still stuck?" })).toBeTruthy();
  });

  it("/more/help?section=tours is Help home, at Guided tours (A5 PR 5)", async () => {
    const r = await open("/more/help?section=tours");
    expect(r.getPathname()).toBe("/more/help");
    expect(screen.getByRole("header", { name: "Guided tours" })).toBeTruthy();
  });

  it("a link can't put words in Send feedback: ?message= is ignored (RD-A5-92)", async () => {
    await open("/feedback?category=question&message=injected%20words");
    expect(screen.getByLabelText("Message").props.value).toBe("");
    expect(
      screen.getByRole("button", { name: "Question" }).props.accessibilityState
        ?.selected,
    ).toBe(true);
  });
});

describe("into Help and through it", () => {
  it("You's ? opens Help; a topic, then an article, push in the You stack", async () => {
    const r = await open("/more");
    await press("Help");
    expect(r.getPathname()).toBe("/more/help");
    await press(/^Progress and deloads, /);
    expect(r.getPathname()).toBe("/more/help/topic/progress");
    await press(new RegExp(`^${title("how-calls-work")}, `));
    expect(r.getPathname()).toBe("/more/help/how-calls-work");
    expect(
      screen.getByRole("header", { name: title("how-calls-work") }),
    ).toBeTruthy();
  });

  it("Settings → Take a tour opens Help at Guided tours (RD-A5-19)", async () => {
    const r = await open("/more/settings");
    await press("Take a tour");
    expect(r.getPathname()).toBe("/more/help");
    expect(r.getSearchParams()).toEqual({ section: "tours" });
    expect(screen.getByRole("header", { name: "Guided tours" })).toBeTruthy();
  });

  it("Settings → Help & guides opens Help home", async () => {
    const r = await open("/more/settings");
    await press("Help & guides");
    expect(r.getPathname()).toBe("/more/help");
  });

  it("an article's link opens its screen in its own tab", async () => {
    const r = await open("/more/help/why-deload");
    await press("Open History → Exercises");
    expect(r.getPathname()).toBe("/history");
    expect(screen.getByText("History screen")).toBeTruthy();
  });

  it("Not what you need? opens Send feedback with the words, and nothing is sent", async () => {
    const r = await open("/more/help");
    await fireEvent.changeText(
      screen.getByLabelText(HELP_COPY.searchLabel),
      "kettlebell swing tempo",
    );
    await settle(500);
    await press(/^Not what you need\?/);
    expect(r.getPathname()).toBe("/feedback");
    expect(screen.getByLabelText("Message").props.value).toBe(
      "kettlebell swing tempo",
    );
    expect(
      screen.getByRole("button", { name: "Question" }).props.accessibilityState
        ?.selected,
    ).toBe(true);
    // The words travelled in memory, never in the route (RD-A5-92).
    expect(r.getPathnameWithParams()).not.toContain("kettlebell");
    expect(JSON.stringify(r.getRouterState())).not.toContain("kettlebell");
    // Help itself asked the server for nothing (You and Settings read their
    // own profile data, which is not Help's).
    const paths = mockApi.request.mock.calls.map(([p]) => p as string);
    expect(paths.filter((p) => p.includes("feedback"))).toEqual([]);
  });
});
