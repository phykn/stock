import { addMonths } from "../../feed/dates.js";
import type { Series } from "./market.ts";

/** Value ÷ money put in after buying the same amount on every trading day from `from` to `to`. */
export function multiple(series: Series, from: number, to: number): number {
  const before = from > 0 ? series.units[from - 1]! : 0;
  return (series.level[to]! * (series.units[to]! - before)) / (to - from + 1) / (1 + series.cost);
}

export interface Run {
  from: number;
  to: number;
  multiple: number;
}

const endings = new WeakMap<readonly string[], Map<number, Int32Array>>();

/** For every first day, the last trading day before its anniversary `months` later; -1 when that is still to come. */
function lastDays(dates: readonly string[], months: number): Int32Array {
  let known = endings.get(dates);
  if (!known) endings.set(dates, (known = new Map()));
  let ends = known.get(months);
  if (!ends) {
    ends = new Int32Array(dates.length).fill(-1);
    for (let from = 0, end = 0; from < dates.length; from++) {
      const until = addMonths(dates[from]!, months);
      while (end < dates.length && dates[end]! < until) end++;
      if (end === dates.length) break;
      ends[from] = end - 1;
    }
    known.set(months, ends);
  }
  return ends;
}

/** One run for every possible first day: `months` long, ending on the last trading day before the anniversary. */
export function runs(dates: readonly string[], series: Series, months: number): Run[] {
  const ends = lastDays(dates, months);
  const list: Run[] = [];
  for (let from = series.start; from < ends.length && ends[from]! >= 0; from++) {
    list.push({ from, to: ends[from]!, multiple: multiple(series, from, ends[from]!) });
  }
  return list;
}

/** An account a few weeks old swings too much to call any of its days hard. */
const SETTLED_DAYS = 60;
/** One beginner a week shows the hard days as well as one a day does, and five times faster. */
const WEEK = 5;

/** Like `runs`, but with one beginner a week, and those who began too recently to be done stand where they are today. */
export function everyone(dates: readonly string[], series: Series, months: number): Run[] {
  const ends = lastDays(dates, months);
  const today = dates.length - 1;
  const list: Run[] = [];
  for (let from = series.start; from + SETTLED_DAYS <= today; from += WEEK) {
    const to = ends[from]! < 0 ? today : ends[from]!;
    list.push({ from, to, multiple: multiple(series, from, to) });
  }
  return list;
}

/** The day on which the account stood worst against the money put in until then. */
export function hardestDay({ level, units }: Series, { from, to }: Pick<Run, "from" | "to">): number {
  // Runs over all of history, so this is multiple() without a call and without the cost, which is the same every day.
  const before = from > 0 ? units[from - 1]! : 0;
  let hardest = to;
  let lowest = Infinity;
  for (let i = Math.min(to, from + SETTLED_DAYS); i <= to; i++) {
    const result = (level[i]! * (units[i]! - before)) / (i - from + 1);
    if (result < lowest) [hardest, lowest] = [i, result];
  }
  return hardest;
}

/** The least that anyone's money has been worth within 1, 2, … `most` years of beginning, ÷ money put in until then; 1 if never less. */
export function depths(dates: readonly string[], series: Series, most: number): number[] {
  // As numbers such as 20090309, whole years between two dates are the difference ÷ 10,000.
  const stamps = Int32Array.from(dates, (date) => Number(date.replaceAll("-", "")));
  const { start, level, cost } = series;
  const lows = Array.from({ length: most }, () => 1);
  let high = 0;
  for (let day = start; day < level.length; day++) {
    high = Math.max(high, level[day]!);
    // Nobody bought dearer than at the highest price so far, which spares most days a closer look.
    if (level[day]! / high / (1 + cost) >= lows[0]!) continue;
    for (let from = start; from <= day - SETTLED_DAYS; from += WEEK) {
      const year = Math.floor((stamps[day]! - stamps[from]!) / 10_000);
      if (year < most) lows[year] = Math.min(lows[year]!, multiple(series, from, day));
    }
  }
  for (let year = 1; year < most; year++) lows[year] = Math.min(lows[year]!, lows[year - 1]!);
  return lows;
}

interface Fall {
  high: number;
  low: number;
  /** Price at the low ÷ price at the high. */
  multiple: number;
}

/** The largest fall of the price itself from an earlier high, new money aside. */
export function worstDrop({ start, level }: Pick<Series, "start" | "level">): Fall {
  let high = start;
  let worst = { high, low: high, multiple: 1 };
  for (let i = start; i < level.length; i++) {
    if (level[i]! >= level[high]!) high = i;
    else if (level[i]! / level[high]! < worst.multiple) worst = { high, low: i, multiple: level[i]! / level[high]! };
  }
  return worst;
}

/** Price ÷ its highest price until then, at the worst moment of each of `count` equal stretches of the whole record. */
export function belowHigh({ start, level }: Pick<Series, "start" | "level">, count: number): number[] {
  const lows = Array.from({ length: count }, () => 1);
  let high = 0;
  for (let i = start; i < level.length; i++) {
    high = Math.max(high, level[i]!);
    const at = Math.floor(((i - start) * count) / (level.length - start));
    lows[at] = Math.min(lows[at]!, level[i]! / high);
  }
  return lows;
}

export interface Dip {
  /** Day of the last high. */
  high: number;
  /** Today's price ÷ the price at that high. */
  multiple: number;
  /** Every earlier fall that went at least as deep: its high, and the day that price was reached again. */
  before: { high: number; back: number }[];
}

/** How far the price stands below its last high today, and how often it fell that far before. */
export function dip({ start, level }: Pick<Series, "start" | "level">): Dip {
  const falls: { high: number; back: number; lowest: number }[] = [];
  let high = start;
  let lowest = 1;
  for (let i = start; i < level.length; i++) {
    if (level[i]! < level[high]!) {
      lowest = Math.min(lowest, level[i]! / level[high]!);
      continue;
    }
    if (lowest < 1) falls.push({ high, back: i, lowest });
    high = i;
    lowest = 1;
  }
  const now = level.at(-1)! / level[high]!;
  return { high, multiple: now, before: falls.filter((fall) => fall.lowest <= now).map(({ high, back }) => ({ high, back })) };
}
