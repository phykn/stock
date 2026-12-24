import { addMonths, lowerBound } from "../../feed/dates.js";
import type { Run } from "./dca.ts";
import { multiple } from "./dca.ts";
import type { Market, Series } from "./market.ts";
import type { Crowd } from "./people.ts";
import { CROWD, crowd } from "./people.ts";

/** Below a month there is nothing to compare yet. */
const MIN_DAYS = 20;
/** A year of trading. People who began closer together went through the same thing. */
const YEAR = 250;
/** Fewer separate years than this are luck, not history. */
const MIN_TIMES = 3;
const LATER = [3, 5];

export interface Later {
  /** Years they went on collecting after `now`. */
  years: number;
  crowd: Crowd;
}

export interface Peers {
  /** One hundred people who had collected just as long, lined up by how they stood then. */
  now: Crowd;
  /** Of 100 people at the same point, how many were doing worse. */
  worseOff: number;
  /** What became of them when they went on; empty when there were too few to tell. */
  later: Later[];
}

/** How many of these first days, oldest first, lie at least a year apart. */
function separateTimes(starts: readonly number[]): number {
  let times = 0;
  let last = -Infinity;
  for (const from of starts) if (from - last >= YEAR) [times, last] = [times + 1, from];
  return times;
}

/** Compares a result after `days` trading days with everyone in history who had collected just as long. */
export function peers({ dates }: Market, series: Series, days: number, mine: number): Peers | null {
  if (days < MIN_DAYS) return null;
  const all: Run[] = [];
  for (let from = series.start; from + days <= dates.length; from++) {
    const to = from + days - 1;
    all.push({ from, to, multiple: multiple(series, from, to) });
  }
  const now = separateTimes(all.map(({ from }) => from)) >= MIN_TIMES ? crowd(all) : null;
  if (!now) return null;
  const later = LATER.flatMap((years): Later[] => {
    const theirs = all.flatMap(({ from, to: then }): Run[] => {
      const to = lowerBound(dates, addMonths(dates[then]!, years * 12));
      return to < dates.length ? [{ from, to, multiple: multiple(series, from, to) }] : [];
    });
    const people = separateTimes(theirs.map(({ from }) => from)) >= MIN_TIMES ? crowd(theirs) : null;
    return people ? [{ years, crowd: people }] : [];
  });
  return { now, worseOff: Math.min(CROWD, Math.round((CROWD * all.filter((run) => run.multiple < mine).length) / all.length)), later };
}
