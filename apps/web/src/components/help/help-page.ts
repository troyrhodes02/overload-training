/**
 * The signed-in Help pages' frame (Overload 2.0 A5, design §10, §18): one
 * centred column (720) below 1024, and the three panes inside the 1,200 px
 * canvas from 1024. The page's root carries `data-wide-page`, so the shell
 * gives it the room.
 */
export const HELP_PAGE =
  "mx-auto grid w-full max-w-[720px] pb-24 md:pb-0 lg:max-w-[1200px]";

/** The reading pane: a Layered card from 1024; the page itself on a phone. */
export const READING_PANE =
  "min-w-0 lg:layered-card lg:rounded-card lg:px-7 lg:py-6";

/** The public Help pages (design §18): one column, 960 at most. */
export const PUBLIC_HELP_PAGE =
  "mx-auto w-full max-w-[960px] px-4 py-10 md:px-6 md:py-16";
