import { useId, useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";
import type { AccountPoint } from "../market/account.ts";

const HEIGHT = 206;
/** Leaves room above the curve for the sum it ends with. */
const TOP = 40;
/** And below it for the other one. */
const BOTTOM = 32;
/** Air between a sum and its curve. */
const GAP = 5;

interface Props {
  points: AccountPoint[];
  /** Read aloud instead of the picture. */
  label: string;
  /** Written under the left and right end. */
  from: string;
  to: string;
  /** What was put in and what it became, written at the right end of the two lines. */
  putIn: ReactNode;
  value: ReactNode;
  /** Text for a touched point. */
  describe: (point: AccountPoint) => { title: string; body: string };
}

/** Account value against the money put in: red where it is ahead, blue where it is behind. */
export function AccountChart({ points, label, from, to, putIn: spent, value: became, describe }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  const [width, setWidth] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const sums = { spent: useRef<HTMLSpanElement>(null), became: useRef<HTMLSpanElement>(null) };
  const [room, setRoom] = useState({ spent: 0, became: 0 });

  useLayoutEffect(() => {
    const next = { spent: sums.spent.current!.offsetWidth, became: sums.became.current!.offsetWidth };
    if (next.spent !== room.spent || next.became !== room.became) setRoom(next);
  });

  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) => setWidth(entry!.contentRect.width));
    observer.observe(box.current!);
    return () => observer.disconnect();
  }, []);

  const first = points[0]!;
  const last = points.at(-1)!;
  const top = Math.max(...points.map((point) => Math.max(point.value, point.putIn)));
  const x = (point: AccountPoint) => ((point.at - first.at) / Math.max(1, last.at - first.at)) * width;
  const y = (amount: number) => TOP + (1 - amount / top) * (HEIGHT - TOP - BOTTOM);
  const line = (pick: (point: AccountPoint) => number) => points.map((point) => `${x(point).toFixed(1)},${y(pick(point)).toFixed(1)}`).join("L");
  const value = line((point) => point.value);
  const putIn = line((point) => point.putIn);
  const between = `M${value}L${putIn.split("L").reverse().join("L")}Z`;

  const follow = (event: PointerEvent) => {
    const at = first.at + ((event.clientX - box.current!.getBoundingClientRect().left) / width) * (last.at - first.at);
    let nearest = 0;
    points.forEach((point, i) => {
      if (Math.abs(point.at - at) < Math.abs(points[nearest]!.at - at)) nearest = i;
    });
    setPicked(nearest);
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    setPicked(Math.min(points.length - 1, Math.max(0, (picked ?? points.length - 1) + step)));
  };

  const point = picked === null ? null : points[picked]!;
  const note = point && describe(point);
  const marked = point ?? last;

  /** At the right end above or below everything that is drawn there, as far as the text reaches. */
  const beside = (above: boolean, wide: number) => {
    const heights = points.filter((one) => x(one) >= width - wide - GAP).flatMap((one) => [y(one.putIn), y(one.value)]);
    return above ? { bottom: HEIGHT - Math.min(...heights) + GAP } : { top: Math.max(...heights) + (GAP - 2) };
  };
  const ahead = last.value >= last.putIn;

  return (
    <figure className="chart">
      <div
        className="chart-area"
        style={{ height: HEIGHT }}
        ref={box}
        role="img"
        aria-label={label}
        tabIndex={0}
        onPointerDown={follow}
        onPointerMove={(event) => {
          if (event.pointerType === "mouse" || event.buttons) follow(event);
        }}
        onPointerLeave={() => setPicked(null)}
        onPointerUp={(event) => event.pointerType !== "mouse" && setPicked(null)}
        onPointerCancel={() => setPicked(null)}
        onKeyDown={onKeyDown}
        onBlur={() => setPicked(null)}
      >
        {width > 0 && (
          <svg width={width} height={HEIGHT} aria-hidden="true">
            <clipPath id={`${id}-ahead`}>
              <path d={`M${putIn}L${width},0L0,0Z`} />
            </clipPath>
            <clipPath id={`${id}-behind`}>
              <path d={`M${putIn}L${width},${HEIGHT}L0,${HEIGHT}Z`} />
            </clipPath>
            <path d={between} className="chart-ahead" clipPath={`url(#${id}-ahead)`} />
            <path d={between} className="chart-behind" clipPath={`url(#${id}-behind)`} />
            <path d={`M${putIn}`} className="chart-putin" />
            {point && <line x1={x(point)} x2={x(point)} y1={0} y2={HEIGHT} className="chart-cursor" />}
            <circle cx={x(marked)} cy={y(marked.value)} r={5} className="chart-dot" />
          </svg>
        )}
        <span ref={sums.spent} className="chart-sum" aria-hidden="true" data-away={!!point || undefined} style={beside(!ahead, room.spent)}>
          넣은 돈 {spent}
        </span>
        <span ref={sums.became} className="chart-sum chart-became" data-lost={!ahead || undefined} aria-hidden="true" data-away={!!point || undefined} style={beside(ahead, room.became)}>
          {became}
        </span>
        {point && note && (
          <div className="chart-note" style={{ left: `clamp(0px, ${x(point)}px - 5rem, ${width}px - 10rem)` }}>
            <b>{note.title}</b>
            <span>{note.body}</span>
          </div>
        )}
      </div>
      <figcaption>
        <span>{from}</span>
        <span>{to}</span>
      </figcaption>
    </figure>
  );
}
