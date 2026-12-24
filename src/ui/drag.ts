import { useRef } from "react";
import type { PointerEvent } from "react";

const DRAG_PX = 8;

/**
 * Follows a thumb that taps or moves sideways. One that moves up or down is scrolling the page and changes nothing;
 * `restore` takes back what was followed when the browser decides so only later.
 */
export function useDrag(follow: (event: PointerEvent) => void, restore: () => void) {
  const touch = useRef({ id: -1, x: 0, y: 0, dragging: false });
  const isMine = (event: PointerEvent) => touch.current.id === event.pointerId;
  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.isPrimary) touch.current = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    },
    onPointerMove: (event: PointerEvent) => {
      const state = touch.current;
      if (!isMine(event)) return;
      if (!state.dragging) {
        const [dx, dy] = [Math.abs(event.clientX - state.x), Math.abs(event.clientY - state.y)];
        if (Math.max(dx, dy) < DRAG_PX) return;
        if (dy >= dx) {
          state.id = -1;
          return;
        }
        state.dragging = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      follow(event);
    },
    onPointerUp: (event: PointerEvent) => {
      if (!isMine(event)) return;
      touch.current.id = -1;
      if (!touch.current.dragging) follow(event);
    },
    onPointerCancel: (event: PointerEvent) => {
      if (isMine(event) && touch.current.dragging) restore();
      touch.current.id = -1;
    },
  };
}
