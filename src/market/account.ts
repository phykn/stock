import { multiple } from "./dca.ts";
import type { Series } from "./market.ts";

export interface AccountPoint {
  /** Trading day. */
  at: number;
  putIn: number;
  value: number;
}

/** The account day by day in units of one purchase, thinned to about `count` points. Days in `keep` are always there. */
export function accountCurve(series: Series, from: number, to: number, count: number, keep: readonly number[] = []): AccountPoint[] {
  const step = Math.max(1, (to - from) / Math.max(1, count - 1));
  const days = new Set([from, to, ...keep]);
  for (let at = from; at < to; at += step) days.add(Math.round(at));
  return [...days]
    .sort((a, b) => a - b)
    .map((at) => {
      const putIn = at - from + 1;
      return { at, putIn, value: multiple(series, from, at) * putIn };
    });
}
