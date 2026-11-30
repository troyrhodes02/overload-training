/**
 * Pitch 27B bounds (spec §3, RD-21, RD-28). Pure constants shared by the
 * server and both clients.
 */

/** Characters a username search needs before it runs. */
export const PEOPLE_QUERY_MIN = 3;
/** Results one search returns. */
export const PEOPLE_RESULTS_MAX = 10;
export const DISPLAY_NAME_MAX = 40;
export const BIO_MAX = 160;
/** Friend requests one account may have waiting at once. */
export const FRIEND_REQUESTS_PENDING_MAX = 50;
/** Direct invitations one account may have waiting at once. */
export const INVITATIONS_PENDING_MAX = 50;
