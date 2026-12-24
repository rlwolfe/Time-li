// App-wide constants. Configure FEEDBACK_EMAIL locally before release (spec 25).

/** Name shown in the app header and used in the feedback subject. */
export const APP_NAME = "Time-li";

/** Optional feedback address; the app uses this placeholder when it is unset. */
export const FEEDBACK_EMAIL =
  process.env.EXPO_PUBLIC_FEEDBACK_EMAIL?.trim() ||
  "REPLACE_WITH_FEEDBACK_EMAIL@example.com";

/** Default subject of the feedback email (spec 25). */
export const FEEDBACK_SUBJECT = "feedback for Time-li";

/** Link in the halachic disclaimer shown when Mikva mode is on (spec 27). */
export const YOATZOT_URL = "https://yoatzot.org";

/** "Buy the Developer a Coffee" row in Preferences > About (spec 27). Opens in the browser. */
export const SUPPORT_URL = "https://buymeacoffee.com/rabr";
