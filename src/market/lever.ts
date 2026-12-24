import type { Market, Series } from "./market.ts";

/**
 * What a fund that makes `times` the daily move of `series` in dollars would have been worth in won since that series
 * began. What such a fund costs is left out, so the real one would have done worse.
 */
export function multiplied({ fx }: Market, series: Series, times: number): Pick<Series, "start" | "level"> {
  const { start } = series;
  const level = new Float64Array(series.level.length);
  let dollars = 1;
  for (let i = start; i < level.length; i++) {
    if (i > start) dollars *= 1 + times * ((series.level[i]! * fx[i - 1]!) / (series.level[i - 1]! * fx[i]!) - 1);
    level[i] = dollars * fx[i]!;
  }
  return { start, level };
}
