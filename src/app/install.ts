import { useSyncExternalStore } from "react";
import { carry, repack } from "./router.ts";
import { hasPlans, onChange, settingsAsText } from "./settings.ts";

interface InstallEvent extends Event {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
}

/** "ask": Android offers to install. "guide": the person has to do it from a menu. */
export type InstallWay = "ask" | "guide" | null;

/** Opened from the home screen. */
export const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
const isApplePhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

/** Apps such as KakaoTalk open links in a browser of their own, which cannot install anything. */
export const inAppBrowser = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent);

let offer: InstallEvent | null = null;
const listeners = new Set<() => void>();
const change = (next: InstallEvent | null) => {
  offer = next;
  listeners.forEach((listener) => listener());
};

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  change(event as InstallEvent);
});
window.addEventListener("appinstalled", () => change(null));

export const useInstallWay = (): InstallWay =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => (standalone ? null : offer ? "ask" : isApplePhone || inAppBrowser ? "guide" : null),
  );

export async function askToInstall(): Promise<void> {
  const asked = offer;
  change(null);
  await asked?.prompt();
}

// A home-screen app on an iPhone gets nothing from Safari but an address: the start_url of the manifest, which Safari
// reads as the page opens, or without a manifest the address on screen. Only the latter can carry settings.
if (!isApplePhone) document.head.append(Object.assign(document.createElement("link"), { rel: "manifest", href: "/manifest.webmanifest" }));

/**
 * The address that a home-screen app or another browser starts from holds the settings, because nothing else gets
 * there. Only on the person's own screens, so that a link to an ETF never tells what someone owns; an app's own browser,
 * from which links are passed on most, adds them only while it shows how to get out of it.
 */
carry(({ screen, sheet }) => {
  if (standalone || (!isApplePhone && !inAppBrowser)) return null;
  if (sheet !== "install" && (inAppBrowser || screen[0] !== "mine" || !hasPlans())) return null;
  return `${inAppBrowser ? "browser" : "home"}=${settingsAsText()}`;
});
onChange(repack);
