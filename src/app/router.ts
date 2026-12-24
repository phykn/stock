import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

// Screens live in the hash, so the phone's back button and back swipe close them.
// "#/SPY/~amount" is the sheet "amount" over the screen "SPY". What follows a "?" is for launch.ts.

export interface Route {
  screen: string[];
  sheet: string | null;
}

function parse(hash: string): Route {
  let parts: string[];
  try {
    parts = hash.replace(/^#\/?|\?.*/g, "").split("/").filter(Boolean).map(decodeURIComponent);
  } catch {
    parts = [];
  }
  const sheet = parts.at(-1)?.startsWith("~") ? parts.pop()!.slice(1) : null;
  return { screen: parts, sheet };
}

const path = ({ screen, sheet }: Route) => [...screen, ...(sheet ? [`~${sheet}`] : [])].map(encodeURIComponent).join("/");
/** The screens under this one that the back button leads to, oldest first. Survives a reload. */
const trail = () => (history.state as { trail?: string[] } | null)?.trail ?? [];

let luggage: (route: Route) => string | null = () => null;
const address = (to: string) => {
  const text = luggage(parse(to));
  return `#/${to}${text ? `?${text}` : ""}`;
};

let current = parse(location.hash);
const listeners = new Set<() => void>();
/** How far each screen was scrolled when it was left, and which of its buttons had the focus. */
const left = new Map<string, { scroll: number; button: number }>();
const buttons = () => [...document.querySelectorAll<HTMLElement>("main button")];

/**
 * Shows what the address says. Returning to a screen brings back how far it was scrolled. The focus moves along, so
 * that a screen reader starts at the new heading, or where it was before.
 */
function show(returning = false): void {
  const from = current.screen.join("/");
  const was = { scroll: scrollY, button: buttons().indexOf(document.activeElement as HTMLElement) };
  current = parse(location.hash);
  const to = current.screen.join("/");
  flushSync(() => listeners.forEach((listener) => listener()));
  if (from === to) return;
  left.set(from, was);
  const before = returning ? left.get(to) : undefined;
  const heading = document.querySelector<HTMLElement>("main h1");
  heading?.setAttribute("tabindex", "-1");
  if (!current.sheet) (buttons()[before?.button ?? -1] ?? heading)?.focus({ preventScroll: true });
  scrollTo(0, before?.scroll ?? 0);
}

history.scrollRestoration = "manual";
/** Going back takes a moment. A second tap in the meantime must not go back once more. */
let leaving = false;
function back(steps: number): void {
  if (leaving) return;
  leaving = true;
  history.go(-steps);
}

window.addEventListener("popstate", () => {
  leaving = false;
  show(true);
  repack();
});

export const useRoute = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => current,
  );

export function open(to: string): void {
  history.pushState({ trail: [...trail(), path(current)] }, "", address(to));
  show();
}

export const openSheet = (sheet: string) => open(path({ screen: current.screen, sheet }));

/** Swaps the screen without leaving a step for the back button. */
export function replace(screen: string): void {
  history.replaceState(history.state, "", address(screen));
  show();
}

/** Goes back one step. Opened right on this screen, there is none, so it shows what lies under it. */
export function close(): void {
  if (trail().length) back(1);
  else replace(path({ screen: current.sheet ? current.screen : current.screen.length > 1 ? current.screen.slice(0, 1) : [], sheet: null }));
}

/** Goes to `screen`: back to it if it lies under this one, else in place of this one. */
export function finish(screen: string): void {
  const at = trail().lastIndexOf(screen);
  if (at >= 0) back(trail().length - at);
  else replace(screen);
}

/** Brings what the address carries up to date. */
export function repack(): void {
  const to = address(path(current));
  if (to !== location.hash) history.replaceState(history.state, "", to);
}

/** From now on an address ends with a "?" and this text, where there is one for its screen. */
export function carry(text: (route: Route) => string | null): void {
  luggage = text;
}
