import { change } from "../format.ts";

/** Lower than this, today's number would touch the one for the deepest fall. */
const APART = 78;

interface Props {
  /** Price ÷ its highest price until then, evenly spread over the record. */
  lows: number[];
  /** The same today, drawn across as a line. */
  now?: number;
  /** Read aloud instead of the picture. */
  label: string;
  /** Written under the left and right end. */
  from: string;
  to: string;
}

/** Every fall hangs from the top. The dotted line is how deep the price stands now. */
export function Falls({ lows, now }: Pick<Props, "lows" | "now">) {
  const deepest = Math.min(...lows);
  const y = (low: number) => depth(low, deepest);
  return (
    <svg className="falls-picture" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path d={`M0,0L${lows.map((low, i) => `${((i / (lows.length - 1)) * 100).toFixed(2)},${y(low).toFixed(1)}`).join("L")}L100,0Z`} />
      {now !== undefined && <line x1={0} x2={100} y1={y(now)} y2={y(now)} />}
    </svg>
  );
}

/** Percent of the way from the high down to the deepest fall. */
const depth = (low: number, deepest: number) => ((1 - low) / (1 - deepest)) * 100;

/** How deep under its last high the price has been, and for how long. */
export function FallChart({ lows, now, label, from, to }: Props) {
  const deepest = Math.min(...lows);
  const at = now === undefined ? undefined : depth(now, deepest);
  return (
    <figure className="falls" data-now={now !== undefined || undefined}>
      <div role="img" aria-label={label}>
        <Falls lows={lows} {...(now === undefined ? {} : { now })} />
        {at !== undefined && at < APART && <b style={{ top: `${at}%` }}>{change(now!)}</b>}
        <b style={{ left: `clamp(1.5rem, calc((100% - var(--room)) * ${lows.indexOf(deepest) / (lows.length - 1)}), 100% - 1.5rem)` }}>{change(deepest)}</b>
      </div>
      <figcaption>
        <span>{from}</span>
        <span>{to}</span>
      </figcaption>
    </figure>
  );
}
