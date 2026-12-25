/**
 * Social profiles linked from the storefront footer.
 *
 * A profile is shown only when its URL points at an actual profile: leaving
 * the environment variable empty (or setting it to the network's home page)
 * hides the icon instead of sending visitors to a generic page.
 */

/**
 * @param {string|undefined} value Candidate profile URL.
 * @returns {string} The URL when it is an https link with a profile path, else "".
 */
export function toProfileUrl(value) {
  try {
    const url = new URL(String(value || "").trim());
    const hasProfilePath = url.pathname.replace(/\/+$/, "") !== "";
    return url.protocol === "https:" && hasProfilePath ? url.toString() : "";
  } catch {
    return "";
  }
}

// Next.js inlines `NEXT_PUBLIC_*` values at build time, so each variable has
// to be read by its full name.
const CONFIGURED_PROFILES = [
  { id: "instagram", label: "Instagram", url: process.env.NEXT_PUBLIC_INSTAGRAM_URL },
  {
    id: "facebook",
    label: "Facebook",
    url: process.env.NEXT_PUBLIC_FACEBOOK_URL ?? "https://www.facebook.com/share/1F6GeU8Ry8/",
  },
];

/** @type {Array<{id: string, label: string, href: string}>} Profiles to show, in display order. */
export const SOCIAL_LINKS = CONFIGURED_PROFILES.map(({ id, label, url }) => ({
  id,
  label,
  href: toProfileUrl(url),
})).filter((profile) => profile.href);
