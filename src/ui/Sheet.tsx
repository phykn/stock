import { useEffect, useRef } from "react";
import type { PointerEvent, ReactNode } from "react";

const CLOSE_AFTER_PX = 90;
const FLICK_PX_PER_MS = 0.5;
const DOUBLE_TAP_MS = 350;
const DOUBLE_TAP_PX = 30;

/** Swallows the second half of a double tap, which would press whatever the closed sheet had covered. */
function guard({ clientX, clientY, timeStamp }: MouseEvent): void {
  const isSame = (event: MouseEvent) => Math.hypot(event.clientX - clientX, event.clientY - clientY) < DOUBLE_TAP_PX;
  const listening = new AbortController();
  const options = { capture: true, signal: listening.signal };
  window.addEventListener("pointerdown", (event) => !isSame(event) && listening.abort(), options);
  window.addEventListener(
    "click",
    (event) => {
      if (!isSame(event)) return;
      event.preventDefault();
      event.stopPropagation();
    },
    options,
  );
  setTimeout(() => listening.abort(), timeStamp + DOUBLE_TAP_MS - performance.now());
}

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** A panel that slides up from the bottom. Closes with the button, a tap outside, a drag down, or Escape. */
export function Sheet({ title, onClose, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const opened = useRef(0);
  const drag = useRef({ id: -1, from: 0, at: 0, time: 0, speed: 0 });

  useEffect(() => {
    const element = dialog.current!;
    const opener = document.activeElement;
    element.showModal();
    opened.current = performance.now();
    // The browser would focus the first field, and a phone would cover half the sheet with its keyboard.
    heading.current!.focus();
    let tapped: MouseEvent | undefined;
    const onClick = (event: MouseEvent) => (tapped = event);
    element.addEventListener("click", onClick, true);
    return () => {
      if (tapped?.detail) guard(tapped);
      element.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);

  const move = (offset: number, animate: boolean) => {
    const { style } = dialog.current!;
    style.transition = animate ? "" : "none";
    style.transform = offset > 0 ? `translateY(${offset}px)` : "";
  };

  const onPointerDown = (event: PointerEvent) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, from: event.clientY, at: event.clientY, time: event.timeStamp, speed: 0 };
  };
  const onPointerMove = (event: PointerEvent) => {
    const state = drag.current;
    if (state.id !== event.pointerId) return;
    state.speed = (event.clientY - state.at) / Math.max(1, event.timeStamp - state.time);
    state.at = event.clientY;
    state.time = event.timeStamp;
    move(event.clientY - state.from, false);
  };
  const onPointerEnd = (event: PointerEvent) => {
    const state = drag.current;
    if (state.id !== event.pointerId) return;
    state.id = -1;
    if (state.at - state.from > CLOSE_AFTER_PX || state.speed > FLICK_PX_PER_MS) onClose();
    else move(0, true);
  };

  return (
    <dialog
      ref={dialog}
      className="sheet"
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // The second half of a double tap that opened the sheet lands beside it.
        if (event.target === event.currentTarget && event.timeStamp - opened.current > DOUBLE_TAP_MS) onClose();
      }}
    >
      <div className="sheet-body">
        <div className="sheet-grip" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}>
          <h2 ref={heading} tabIndex={-1}>
            {title}
          </h2>
        </div>
        {children}
      </div>
    </dialog>
  );
}
