import { useRef } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { useDrag } from "./drag.ts";
import { tick } from "./haptics.ts";

interface Props {
  label: string;
  min: number;
  max: number;
  value: number;
  /** The value in words, such as "10년". */
  say: (value: number) => string;
  onChange: (value: number) => void;
}

/** A slider that follows the thumb from anywhere on the track. The native one on iPhone only moves when its knob is hit. */
export function Slider({ label, min, max, value, say, onChange }: Props) {
  const track = useRef<HTMLDivElement>(null);

  const set = (next: number) => {
    const clamped = Math.min(max, Math.max(min, next));
    if (clamped === value) return;
    tick();
    onChange(clamped);
  };

  const follow = (event: PointerEvent) => {
    const box = track.current!.getBoundingClientRect();
    set(Math.round(min + ((event.clientX - box.left) / box.width) * (max - min)));
  };

  const before = useRef(value);
  const drag = useDrag(follow, () => onChange(before.current));

  const onKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 }[event.key];
    const target = event.key === "Home" ? min : event.key === "End" ? max : step === undefined ? undefined : value + step;
    if (target === undefined) return;
    event.preventDefault();
    set(target);
  };

  return (
    <div
      className="slider"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={say(value)}
      onKeyDown={onKeyDown}
      onPointerDownCapture={() => (before.current = value)}
      {...drag}
    >
      <div className="slider-track" ref={track}>
        <span className="slider-end">{value > min && say(min)}</span>
        <span className="slider-end">{value < max && say(max)}</span>
        <b className="slider-knob" style={{ left: `${((value - min) / (max - min)) * 100}%` }}>
          {say(value)}
        </b>
      </div>
    </div>
  );
}
