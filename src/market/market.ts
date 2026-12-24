import { toDay } from "../../feed/dates.js";
import { decodeDates, decodeSteps, toLevel } from "../../feed/pack.js";
import type { MarketFile } from "../../feed/pack.js";

/** Stands among the tickers for a Korean savings account. */
export const SAVINGS = "SAVINGS";

/** What changing won into dollars costs when the broker does it automatically at night (토스증권, 2026). */
export const EXCHANGE_COST = 0.005;

const INTEREST_TAX = 0.154;

export interface Series {
  ticker: string;
  /** Index of its first trading day in `Market.dates`. */
  start: number;
  /** KRW value with dividends reinvested after tax, 1 on the first day. Lines up with `Market.dates`; 0 before `start`. */
  level: Float64Array;
  /** Running sum of 1 ÷ level, so any stretch of equal daily purchases can be priced without a loop. */
  units: Float64Array;
  /** Lost on each purchase, as a share of what is bought. */
  cost: number;
}

export interface Market {
  dates: string[];
  /** Won per dollar on each day. */
  fx: Float64Array;
  series: ReadonlyMap<string, Series>;
}

/** Running sum of 1 ÷ level. */
function unitsOf(level: Float64Array): Float64Array {
  let sum = 0;
  return level.map((value) => (value ? (sum += 1 / value) : 0));
}

/** A savings account that pays the going rate of each month, after tax. Months not published yet get the newest rate. */
function savingsSeries(dates: readonly string[], rates: readonly number[]): Series {
  const [year, month] = [Number(dates[0]!.slice(0, 4)), Number(dates[0]!.slice(5, 7))];
  const level = new Float64Array(dates.length);
  level[0] = 1;
  for (let i = 1; i < dates.length; i++) {
    const at = (Number(dates[i]!.slice(0, 4)) - year) * 12 + Number(dates[i]!.slice(5, 7)) - month;
    const rate = (rates[at] ?? rates.at(-1)!) / 10_000;
    level[i] = level[i - 1]! * (1 + (rate * (1 - INTEREST_TAX) * (toDay(dates[i]!) - toDay(dates[i - 1]!))) / 365);
  }
  return { ticker: SAVINGS, start: 0, level, units: unitsOf(level), cost: 0 };
}

const isWhole = (values: ArrayLike<number>, days: number) => values.length === days && Array.from(values).every((value) => value > 0 && value < Infinity);

/** `tail` holds the days after the end of `base`; it is ignored when it does not start where `base` ends. */
export function openMarket(base: MarketFile, tail?: MarketFile | null): Market {
  const dates = decodeDates(base);
  const tickers = Object.keys(base.series);
  const joined = tail && tail.first === dates.at(-1) && tickers.every((ticker) => tail.series[ticker]?.start === 0) ? tail : null;
  if (joined) dates.push(...decodeDates(joined).slice(1));

  const series = new Map<string, Series>();
  for (const ticker of tickers) {
    const file = base.series[ticker]!;
    const more = joined?.series[ticker];
    const levels = decodeSteps(more ? [...file.steps, ...more.steps] : file.steps).map(toLevel);
    if (!isWhole(levels, dates.length - file.start)) throw new Error(`the prices of ${ticker} are damaged`);
    const level = new Float64Array(dates.length);
    level.set(levels, file.start);
    series.set(ticker, { ticker, start: file.start, level, units: unitsOf(level), cost: EXCHANGE_COST });
  }
  if (base.savings?.length) series.set(SAVINGS, savingsSeries(dates, base.savings));
  const logs = decodeSteps(joined ? [...base.fxSteps, ...joined.fxSteps] : base.fxSteps);
  const end = logs.at(-1)!;
  const fx = Float64Array.from(logs, (log) => (joined ?? base).krwPerUsd * toLevel(log - end));
  if (!isWhole(fx, dates.length)) throw new Error("the exchange rates are damaged");
  return { dates, fx, series };
}
