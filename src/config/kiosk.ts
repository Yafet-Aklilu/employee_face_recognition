/** Close the camera if no face is detected for this long (scan mode only). */
export const NO_FACE_AUTO_CLOSE_MS = 20_000

/** Hard cap: always close the camera this long after it was started (scan mode only). */
export const SESSION_HARD_CAP_MS = 90_000

/** Show "Closing in N..." during the last N seconds of the no-face auto-close. */
export const AUTO_CLOSE_COUNTDOWN_SECONDS = 5

/** Ignore brief detection dips until this many consecutive no-face frames. */
export const FACE_LOSS_FRAME_THRESHOLD = 3

/** After the frame threshold, wait this long before treating the face as lost. */
export const FACE_LOSS_GRACE_MS = 1000

/** Ring fill duration while a face stays in view (legacy / non-match UI). */
export const DETECT_DURATION_MS = 1500

/** Max FaceMatcher distance to accept a match. */
export const MATCH_THRESHOLD = 0.5

/** Max FaceMatcher distance when checking registration samples against other faces. */
export const DUPLICATE_FACE_THRESHOLD = 0.5

/**
 * If the best and second-best matches are both under MATCH_THRESHOLD and closer
 * than this margin, treat the scan as ambiguous.
 */
export const AMBIGUITY_MARGIN = 0.06

/** Require this many consecutive matches to the same employee. */
export const CONSECUTIVE_MATCHES_REQUIRED = 3

/** How often to compute a face descriptor while a face is in view. */
export const MATCH_INTERVAL_MS = 600

/** Ignore a second clock event within this many seconds. */
export const CLOCK_COOLDOWN_SECONDS = 30

/** Minutes after shiftStart before an IN counts as late / before missing IN is absent. */
export const GRACE_MINUTES = 10

/** When true, require a blink before accepting a match. */
export const REQUIRE_BLINK = false

/** Minimum face box height as a fraction of video height for matching. */
export const MIN_FACE_HEIGHT_RATIO = 0.2

/** Business timezone for dayKey and shift calculations. */
export const TIMEZONE = 'Africa/Addis_Ababa'
