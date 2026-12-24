import { inAppBrowser, standalone } from "./install.ts";
import { replace, repack } from "./router.ts";
import { hasPlans, receive, refresh } from "./settings.ts";

/** Without a screen in the address, opens on the person's own plans if they wrote any down. */
export function launch(): void {
  const [screen, carried] = location.hash.split("?");
  const [place, settings] = carried?.split("=") ?? [];
  // Someone who got the address as a link is not the one it was packed for.
  const mine = settings && (place === "browser" ? !inAppBrowser : standalone);
  if (mine) receive(settings, place === "browser");
  if (mine || !screen) replace(hasPlans() ? "mine" : "");
  else repack();

  window.addEventListener("storage", refresh);
  document.addEventListener("visibilitychange", refresh);
}
