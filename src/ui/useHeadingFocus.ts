import { useEffect, useRef } from "react";

/** Moves the focus to the heading when `shown` changes and the button that did it is gone, for parts of one screen. */
export function useHeadingFocus(shown: unknown): void {
  const last = useRef(shown);
  useEffect(() => {
    if (last.current === shown) return;
    last.current = shown;
    if (document.activeElement !== document.body) return;
    const heading = document.querySelector<HTMLElement>("main h1");
    heading?.setAttribute("tabindex", "-1");
    heading?.focus({ preventScroll: true });
  }, [shown]);
}
