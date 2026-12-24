import { depths, everyone, hardestDay, multiple, runs } from "./dca.ts";
import type { Run } from "./dca.ts";
import type { Market, Series } from "./market.ts";
import type { Crowd } from "./people.ts";
import { TYPICAL, crowd } from "./people.ts";

/** Longest time anyone can be followed. */
export const MAX_YEARS = 20;

const known = new WeakMap<Market, Map<string, unknown>>();

function remembered<T>(market: Market, key: string, make: () => T): T {
  let all = known.get(market);
  if (!all) known.set(market, (all = new Map()));
  if (!all.has(key)) all.set(key, make());
  return all.get(key) as T;
}

/** What the money was worth on someone's hardest day ÷ money put in until then. */
const lowest = (series: Series) => (run: Run) => multiple(series, run.from, hardestDay(series, run));

/** The one hundred people who collected `ticker` for `years` years; null when its history is too short. */
export const crowdOf = (market: Market, ticker: string, years: number): Crowd | null =>
  remembered(market, `${ticker}/${years}`, () => {
    const series = market.series.get(ticker)!;
    return crowd(runs(market.dates, series, years * 12), undefined, lowest(series));
  });

/**
 * The same people lined up by their hardest day. Those who are not done yet are left out, as their hardest day may
 * still come, except that the first in line is whoever ever stood worst.
 */
export function hardestCrowdOf(market: Market, ticker: string, years: number): Crowd | null {
  return remembered(market, `${ticker}/${years}/hardest`, () => {
    const series = market.series.get(ticker)!;
    const resultOf = lowest(series);
    const done = crowd(runs(market.dates, series, years * 12), resultOf);
    if (!done) return null;
    const [worst, size] = everyone(market.dates, series, years * 12)
      .map((run) => [run, resultOf(run)] as const)
      .reduce((a, b) => (b[1] < a[1] ? b : a));
    const sizes = [size, ...done.sizes.slice(1)];
    return { people: [worst, ...done.people.slice(1)], sizes, winners: sizes.filter((one) => one >= 1).length };
  });
}

/**
 * The usual result ÷ money put in of those who collected `other` on the same first days as everyone who collected
 * `ticker`. A record that began after a crisis looks better than an older one, and only this compares the two fairly.
 */
export function sameDays(market: Market, ticker: string, other: string, years: number): number | null {
  const { start } = market.series.get(ticker)!;
  const { dates, series } = market;
  return remembered(market, `${ticker}/${years}/${other}`, () => crowd(runs(dates, series.get(other)!, years * 12).filter(({ from }) => from >= start))?.sizes[TYPICAL] ?? null);
}

/** How deep anyone has ever stood within `years` years of beginning: the money's worth then ÷ money put in, 1 if never less. */
export const depthOf = (market: Market, ticker: string, years: number): number =>
  remembered(market, `${ticker}/depths`, () => depths(market.dates, market.series.get(ticker)!, MAX_YEARS))[years - 1]!;

/** The most years for which there is a crowd. */
export function longestYears(market: Market, ticker: string): number {
  let years = MAX_YEARS;
  while (!crowdOf(market, ticker, years)) years--;
  return years;
}

/** From how many years on nobody has ended with less than they put in; null when somebody always has. */
export const safeYears = (market: Market, ticker: string): number | null =>
  remembered(market, `${ticker}/safe`, () => {
    let safe: number | null = null;
    for (let years = longestYears(market, ticker); years > 0; years--) {
      if (crowdOf(market, ticker, years)!.people[0]!.multiple < 1) break;
      safe = years;
    }
    return safe;
  });
