/**
 * Every word the Help screens show, shared so the iPhone, the signed-in web
 * and the public web say the same thing (Overload 2.0 A5, spec §7.5). The
 * recommendation sheet's titles and explanations live in contextual.ts, and
 * the Overload 2.0 invitation's words with its rules (A5 PR 6).
 */
export const HELP_COPY = {
  title: "Help & guides",
  searchPlaceholder: "Search help or ask a question",
  searchLabel: "Search help",
  guidedTours: "Guided tours",
  topics: "Topics",
  suggested: "Suggested",
  bestMatch: "Best match",
  moreResults: "More results",
  readGuide: "Read the guide",
  readFullGuide: "Read the full guide",
  related: "Related",
  helpArticle: "Help article",
  minRead: (n: number) => `${n} min read`,
  min: (n: number) => `${n} min`,
  updatedFor2: "Updated for Overload 2.0",
  replayAnyTime: "replay any time",
  sec: (n: number) => `${n} sec`,
  articleCount: (n: number) => `${n} ${n === 1 ? "article" : "articles"}`,
  noMatch: (q: string) => `No guides match “${q}”.`,
  tryFewer: "Try fewer words, or one of these:",
  notWhatYouNeed: "Not what you need?",
  askUs: "Ask us; a person reads every question",
  stillStuck: "Still stuck?",
  stillStuckAsk: "Still stuck? Ask us",
  stillStuckContact: "Still stuck? Contact us",
  sendFeedback: "Send feedback",
  emailSupport: "Email support",
  moved: "This guide has moved.",
  goToHelp: "Go to Help & guides",
  shareGuide: "Share this guide",
  linkCopied: "Link copied",
  backToSet: "Back to the set",
  /** The help sheet's way back from an article to its first page (CX2). */
  back: "Back",
  /** The help sheet's close capsule. */
  close: "Close",
  /** Closes a help sheet opened outside a workout (RD-A5-97). */
  done: "Done",
  /** A help sheet whose article could not load (the chunk, offline). */
  loadFailed: "Couldn't load this guide.",
  tryAgain: "Try again",
  takeTour: (length: string) => `Take the ${length} tour`,
  onWebsite: "on the Overload website",
  guidesFound: (n: number) =>
    n === 0 ? "No guides found" : `${n} ${n === 1 ? "guide" : "guides"} found`,
  noGuidesFound: "No guides found",
  questions: "Questions",
  pro: "Pro",
} as const;
