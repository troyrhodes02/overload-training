/**
 * The Layered icon map (Overload 2.0 design.md §6): one concept, one icon on
 * both clients. The web uses the Lucide name (lucide-react, 1.75 stroke at
 * 20 px, 2 at 16 px); the iPhone uses the SF Symbol, with the filled variant
 * only for a selected tab. A test checks every Lucide name exists; new UI
 * picks its icon from here, and a new concept is added here first.
 */

export type IconSpec = {
  /** Lucide icon name (kebab-case), for the web. */
  lucide: string;
  /** SF Symbol name, for the iPhone. */
  sf: string;
  /** The filled SF Symbol for a selected tab, where one is used. */
  sfSelected?: string;
};

export const icons = {
  today: { lucide: "sun", sf: "sun.max", sfSelected: "sun.max.fill" },
  history: { lucide: "rotate-ccw-clock", sf: "clock.arrow.circlepath" },
  plan: {
    lucide: "calendar-range",
    sf: "list.bullet.rectangle",
    sfSelected: "list.bullet.rectangle.fill",
  },
  goals: { lucide: "target", sf: "target" },
  you: {
    lucide: "circle-user-round",
    sf: "person.crop.circle",
    sfSelected: "person.crop.circle.fill",
  },
  settings: { lucide: "settings", sf: "gearshape" },
  help: { lucide: "circle-question-mark", sf: "questionmark.circle" },
  gym: { lucide: "map-pin", sf: "mappin" },
  start: { lucide: "play", sf: "play.fill" },
  swapDay: { lucide: "calendar-sync", sf: "calendar.badge.clock" },
  skipWorkout: { lucide: "skip-forward", sf: "forward.end" },
  wingIt: { lucide: "zap", sf: "bolt" },
  swapExercise: { lucide: "arrow-left-right", sf: "arrow.left.arrow.right" },
  correct: { lucide: "pencil", sf: "pencil" },
  didntDo: { lucide: "circle-minus", sf: "minus.circle" },
  addExercise: { lucide: "circle-plus", sf: "plus.circle" },
  allExercises: { lucide: "list-ordered", sf: "list.number" },
  logSet: { lucide: "check", sf: "checkmark" },
  increase: { lucide: "plus", sf: "plus" },
  decrease: { lucide: "minus", sf: "minus" },
  progress: { lucide: "trending-up", sf: "chart.line.uptrend.xyaxis" },
  deload: { lucide: "trending-down", sf: "chart.line.downtrend.xyaxis" },
  holdFlat: { lucide: "minus", sf: "minus" },
  newBestSet: { lucide: "trophy", sf: "trophy" },
  friends: { lucide: "users", sf: "person.2" },
  addFriend: { lucide: "user-plus", sf: "person.badge.plus" },
  sharedInbox: { lucide: "inbox", sf: "tray" },
  send: { lucide: "send", sf: "paperplane" },
  /** Share a block, a workout or a card (the system share symbol). */
  share: { lucide: "share-2", sf: "square.and.arrow.up" },
  private: { lucide: "lock", sf: "lock" },
  proNote: { lucide: "sparkles", sf: "sparkles" },
  exercises: { lucide: "dumbbell", sf: "dumbbell" },
  gyms: { lucide: "building-complex", sf: "building.2" },
  planLibrary: { lucide: "library", sf: "books.vertical" },
  blocks: { lucide: "layers", sf: "square.stack.3d.up" },
  whatsNew: { lucide: "sparkles", sf: "sparkles" },
  feedback: { lucide: "message-square", sf: "bubble.left" },
  search: { lucide: "search", sf: "magnifyingglass" },
  progressCard: { lucide: "image", sf: "photo" },
  edit: { lucide: "square-pen", sf: "square.and.pencil" },
  close: { lucide: "x", sf: "xmark" },
  /** A row's or a header's menu of actions (A4b RD-15, RD-32). */
  moreActions: { lucide: "ellipsis", sf: "ellipsis.circle" },
  /** Reorder: move one place earlier or later (A4b RD-15). */
  moveUp: { lucide: "chevron-up", sf: "chevron.up" },
  moveDown: { lucide: "chevron-down", sf: "chevron.down" },
  /** Add a new item (a block, a session; A4b RD-15). */
  add: { lucide: "plus", sf: "plus" },
  /** Sort a list (A4 §8.3: History → Exercises' Recent / A–Z). */
  sort: { lucide: "arrow-up-down", sf: "arrow.up.arrow.down" },
  /** A Pro value withheld: the locked tile or segment (A4 §4 Locked). */
  locked: { lucide: "lock", sf: "lock" },
  /** Open a shared workout from a link or code (A4 §8.3; Plan → Plan Library). */
  openShared: { lucide: "download", sf: "square.and.arrow.down.on.square" },
  /** A row that opens another screen: the trailing disclosure chevron. */
  disclosure: { lucide: "chevron-right", sf: "chevron.right" },
  /** A goal reached: the calm card's check and the history outcome (A4 G1). */
  goalReached: { lucide: "circle-check", sf: "checkmark.circle" },
  /** Archived: a goal moved to the history by hand (A4 G2). */
  archive: { lucide: "archive", sf: "archivebox" },
  // A4 S1 Settings (spec §8.3; RD-A4-27: JavaScript only, OTA-safe).
  accountDetails: { lucide: "user", sf: "person.crop.circle" },
  profilePrivacy: { lucide: "shield-check", sf: "checkmark.shield" },
  timeZone: { lucide: "clock", sf: "clock" },
  planAccess: { lucide: "badge-check", sf: "checkmark.seal" },
  appearance: { lucide: "palette", sf: "paintpalette" },
  tour: { lucide: "compass", sf: "safari" },
  export: { lucide: "download", sf: "square.and.arrow.down" },
  privacyPolicy: { lucide: "file-text", sf: "doc.text" },
  about: { lucide: "info", sf: "info.circle" },
  diagnostics: { lucide: "activity", sf: "waveform.path.ecg" },
  signOut: { lucide: "log-out", sf: "rectangle.portrait.and.arrow.right" },
  /**
   * Spec §8.3 names `trash-2`; the installed Lucide keeps that only as an
   * alias, so the canonical `trash` stands in (the map test needs canonical).
   */
  deleteAccount: { lucide: "trash", sf: "trash" },
  /** A row that leaves the app (Privacy Policy): the trailing external mark. */
  external: { lucide: "external-link", sf: "arrow.up.right.square" },
  /** What a plan includes: the check before each line (A4 S2). */
  included: { lucide: "check", sf: "checkmark" },
  /** The web-only Admin row for an allowlisted account (A4 S1, RD-A4-20). */
  admin: { lucide: "shield", sf: "shield" },
  // A4 slice 5 (RD-A4-45): the icons the shipped card composer and share
  // screens already drew, mapped as their Layered restyle requires.
  /** Copy a share link. */
  copyLink: { lucide: "copy", sf: "doc.on.doc" },
  /** A share link (Links you've shared; a link that isn't available). */
  shareLink: { lucide: "link", sf: "link" },
  /** The composer: change the photo or video. */
  changeMedia: { lucide: "refresh-cw", sf: "arrow.triangle.2.circlepath" },
  /** The composer: adjust the photo or video's framing. */
  adjustMedia: { lucide: "crop", sf: "crop" },
  /** The composer: trim a video. */
  trimVideo: { lucide: "scissors", sf: "scissors" },
  /** The composer: a video background. */
  video: { lucide: "film", sf: "film" },
  /** The composer: reset the framing or the trim. */
  resetMedia: { lucide: "rotate-ccw", sf: "arrow.counterclockwise" },
  // A5 Help & Learning Center (spec §11.3; RD-A5-30: JavaScript only, OTA-safe).
  /** An article row's tile. */
  helpArticle: { lucide: "file-text", sf: "doc.text" },
  /** An article's deep link into the app. */
  openInApp: { lucide: "arrow-up-right", sf: "arrow.up.right" },
  /** Read the guide. */
  readGuide: { lucide: "book-open", sf: "book" },
  /** Email support. */
  email: { lucide: "mail", sf: "envelope" },
  topicGettingStarted: { lucide: "circle-play", sf: "play.circle" },
  topicLogging: { lucide: "notebook-pen", sf: "square.and.pencil" },
  topicProgress: { lucide: "trending-up", sf: "chart.line.uptrend.xyaxis" },
  topicPlans: { lucide: "calendar-range", sf: "calendar" },
  topicGoals: { lucide: "target", sf: "target" },
  topicSharing: { lucide: "users", sf: "person.2" },
  topicAccount: { lucide: "circle-check", sf: "checkmark.circle" },
  topicPrivacy: { lucide: "shield", sf: "shield" },
  /** The Fix a logged workout tour's disc. */
  tourFixWorkout: { lucide: "square-pen", sf: "square.and.pencil" },
  // Overload 2.0 B Profile & Friends (design §13; RD-B-33, RD-B-44:
  // JavaScript only, OTA-safe; every SF Symbol is in the installed
  // expo-symbols' name list).
  /** The Highlights tab (`trophy` stays `newBestSet`'s alone, RD-B-44). */
  highlights: { lucide: "star", sf: "star" },
  /** The Workouts tab, and a workout structure's kind. */
  workouts: { lucide: "calendar-check", sf: "calendar.badge.checkmark" },
  /** An achievement row's tile. */
  achievement: { lucide: "medal", sf: "medal" },
  /** The owner note: only you see this. */
  ownerOnly: { lucide: "eye-off", sf: "eye.slash" },
  /** A shared planned workout's kind (template). */
  sharedTemplate: { lucide: "copy", sf: "doc.on.doc" },
  /** An outgoing friend request ("Requested ▾"). */
  requested: { lucide: "clock", sf: "clock" },
  /** A blocked account (the note, Blocked accounts). */
  blockedPerson: { lucide: "ban", sf: "nosign" },
  /** A person who can't be found. */
  personNotFound: { lucide: "user-x", sf: "person.crop.circle.badge.xmark" },
  /** Open History's calendar at a month. */
  calendar: { lucide: "calendar", sf: "calendar" },
  /** The ▾ of a relationship menu. */
  menuOpen: { lucide: "chevron-down", sf: "chevron.down" },
} as const satisfies Record<string, IconSpec>;

export type IconConcept = keyof typeof icons;

/** The five destinations, in order, with their icons (design.md §7). */
export const destinationIcons = [
  "today",
  "history",
  "plan",
  "goals",
  "you",
] as const satisfies readonly IconConcept[];
