import { useMemo, useRef } from "react";
import type { PointerEvent, ReactNode } from "react";
import type { Crowd } from "../market/people.ts";
import { CROWD } from "../market/people.ts";
import { bloom } from "./bloom.ts";
import { useDrag } from "./drag.ts";
import { tick } from "./haptics.ts";

interface Props {
  crowd: Crowd;
  room: number;
  picked: number;
  /** Spoken description of the picked person. */
  text: string;
  onPick: (person: number) => void;
  children: ReactNode;
}

/** The flower as something to touch: a tap or a sideways drag picks the nearest person. Up and down still scrolls. */
export function Field({ crowd, room, picked, text, onPick, children }: Props) {
  const seeds = useMemo(() => bloom(crowd.sizes), [crowd]);
  const before = useRef(picked);

  const pick = (event: PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * 2 - 1;
    const y = ((event.clientY - box.top) / box.height) * 2 - 1;
    let nearest = 0;
    let best = Infinity;
    seeds.forEach((seed, i) => {
      const distance = Math.hypot(seed.x / room - x, seed.y / room - y) - seed.r / room;
      if (distance < best) [nearest, best] = [i, distance];
    });
    if (nearest === picked) return;
    tick();
    onPick(nearest);
  };

  const drag = useDrag(pick, () => onPick(before.current));

  return (
    <div
      className="field"
      role="slider"
      tabIndex={0}
      aria-label="운 나쁜 사람부터 운 좋은 사람까지"
      aria-valuemin={1}
      aria-valuemax={CROWD}
      aria-valuenow={picked + 1}
      aria-valuetext={text}
      onKeyDown={(event) => {
        const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 10, PageDown: -10, Home: -CROWD, End: CROWD }[event.key];
        if (!step) return;
        event.preventDefault();
        onPick(Math.min(CROWD - 1, Math.max(0, picked + step)));
      }}
      onPointerDownCapture={() => (before.current = picked)}
      {...drag}
    >
      {children}
    </div>
  );
}
