/** Forms hold typed text that a reload would lose, and someone reading how to install the app is about to do it. */
const isBusy = () => /^#\/mine\/(new|edit)|~amount|~install/.test(location.hash);

/**
 * Keeps the app on the phone for use without a connection. A new version takes over while the app is in the
 * background, so nothing changes under the thumb.
 */
export async function keepOffline(): Promise<void> {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  // The first worker takes over a page that already has everything it needs. Only later ones bring something new.
  let first = navigator.serviceWorker.controller === null;
  let outdated = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    outdated = !first;
    first = false;
    // Another window can let the new version in while this one is still being used.
    if (outdated && !isBusy()) location.reload();
  });
  const registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`);
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void registration.update().catch(() => {});
    else if (isBusy()) return;
    else if (outdated) location.reload();
    else registration.waiting?.postMessage("activate");
  });
}
