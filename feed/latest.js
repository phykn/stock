import { fromDay, toDay } from "./dates.js";
import { packMarket } from "./pack.js";
import { fetchBars, fetchFx } from "./source.js";
import { CALENDAR, TICKERS } from "./tickers.js";

/** @import { MarketFile } from "./pack.js" */

const MAX_DAYS_BACK = 5 * 366;
/** While the market is open, Yahoo leaves out the day before when the answer would begin with it. */
const DAYS_BEFORE = 14;

/**
 * The trading days from `from` (the last one a phone already has) to the latest finished one.
 * @param {string} from
 * @param {number} [now] milliseconds
 * @returns {Promise<MarketFile>}
 */
export async function fetchLatest(from, now = Date.now()) {
  const earlier = fromDay(toDay(from) - DAYS_BEFORE);
  const [fx, ...lists] = await Promise.all([fetchFx(from), ...TICKERS.map((ticker) => fetchBars(ticker, earlier, now))]);
  return packMarket(new Map(TICKERS.map((ticker, i) => [ticker, lists[i] ?? []])), fx, CALENDAR, from);
}

/**
 * @param {string | null} from
 * @param {number} [now] milliseconds
 * @returns {from is string}
 */
export function isValidFrom(from, now = Date.now()) {
  if (!from || !/^\d{4}-\d{2}-\d{2}$/.test(from)) return false;
  const day = toDay(from);
  const today = Math.floor(now / 86_400_000);
  return Number.isFinite(day) && fromDay(day) === from && day <= today && day >= today - MAX_DAYS_BACK;
}
