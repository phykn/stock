import type { Run } from "./dca.ts";
import { runs } from "./dca.ts";
import type { Market, Series } from "./market.ts";
import { SAVINGS } from "./market.ts";
import { CROWD } from "./people.ts";

const WEEK = 5;
const MONTH = 21;

const median = (values: readonly number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** Value ÷ money put in when the same total is spent every `step` trading days instead of each day. */
function every(series: Series, run: Run, step: number): number {
  let units = 0;
  let buys = 0;
  for (let i = run.from; i <= run.to; i += step) {
    units += 1 / series.level[i]!;
    buys++;
  }
  return (units * series.level[run.to]!) / buys / (1 + series.cost);
}

/** What buying weekly or monthly usually made of the same money, ÷ what buying every day did. */
export function byRhythm(market: Market, series: Series, years: number): { week: number; month: number } {
  const all = runs(market.dates, series, years * 12);
  const against = (step: number) => median(all.map((run) => every(series, run, step) / run.multiple)) ?? 1;
  return { week: against(WEEK), month: against(MONTH) };
}

/**
 * Value ÷ money put in for someone who keeps the daily money in a savings account until the price is `fall` below its
 * highest point since they began, then buys with all of it and goes on every day.
 */
export function waited(series: Series, savings: Series, run: Run, fall: number): number {
  let high = 0;
  for (let i = run.from; i <= run.to; i++) {
    const price = series.level[i]!;
    high = Math.max(high, price);
    if (price > high * (1 - fall)) continue;
    const before = run.from > 0 ? savings.units[run.from - 1]! : 0;
    const cash = savings.level[i]! * (savings.units[i]! - before);
    const units = cash / price + series.units[run.to]! - series.units[i]!;
    return (units * series.level[run.to]!) / (run.to - run.from + 1) / (1 + series.cost);
  }
  const before = run.from > 0 ? savings.units[run.from - 1]! : 0;
  return (savings.level[run.to]! * (savings.units[run.to]! - before)) / (run.to - run.from + 1);
}

export interface Waiting {
  /** Of 100 people, how many ended with more by waiting for a fall than by beginning at once. */
  ahead: number;
  /** Their usual result ÷ the one of beginning at once; 1 when nobody was ahead. */
  better: number;
  /** The same for everyone else. */
  worse: number;
  /** Everyone's average result ÷ the one of beginning at once. */
  overall: number;
}

export function byWaiting(market: Market, series: Series, years: number, fall: number): Waiting {
  const savings = market.series.get(SAVINGS)!;
  const all = runs(market.dates, series, years * 12).map((run) => waited(series, savings, run, fall) / run.multiple);
  const ahead = all.filter((ratio) => ratio > 1);
  return {
    ahead: Math.round((CROWD * ahead.length) / all.length),
    better: median(ahead) ?? 1,
    worse: median(all.filter((ratio) => ratio <= 1)) ?? 1,
    overall: all.reduce((sum, ratio) => sum + ratio, 0) / all.length,
  };
}
