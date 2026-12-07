import { isNative } from "./native/platform";

/** The public website. The iOS app opens legal pages here, because pages inside the app bundle can't open in Safari. */
export const SITE_URL = (((import.meta.env ?? {}) as Record<string, string | undefined>).VITE_SITE_URL || "https://daily-15-tomcarewsupercos-projects.vercel.app").replace(/\/$/, "");

/** Link to a page in public/, such as 'privacy' or 'support'. */
export const legalUrl = (page: "privacy" | "support"): string => (isNative ? `${SITE_URL}/${page}` : `./${page}.html`);
