import { fromDay, lowerBound, toDay } from "./dates.js";

/** @import { Bar, Fx } from "./source.js" */

/** What the US withholds from dividends paid to residents of Korea. */
export const DIVIDEND_TAX = 0.15;

const LOG_SCALE = 1e5;
const MAX_FX_AGE_DAYS = 7;
const MAX_FILLED_DAYS = 5;

/**
 * @typedef {object} SeriesFile
 * @property {number} start Index of its first trading day in the calendar.
 * @property {number[]} steps Daily change of the KRW value with dividends reinvested after tax, as ln × 1e5.
 */

/**
 * Compact form that is saved to disk and sent to phones. `openMarket` turns it back into prices.
 * @typedef {object} MarketFile
 * @property {string} first First trading day.
 * @property {string} gaps Days from each trading day to the next, one base-36 digit each.
 * @property {number} krwPerUsd Latest rate.
 * @property {number[]} fxSteps Daily change of the rate, as ln × 1e5.
 * @property {Record<string, SeriesFile>} series
 * @property {number[]} [savings] Korean savings rate in hundredths of a percent a year, one per month from the month of `first`.
 */

/**
 * @param {Pick<MarketFile, "first" | "gaps">} file
 * @returns {string[]}
 */
export function decodeDates(file) {
  let day = toDay(file.first);
  const dates = [file.first];
  for (const gap of file.gaps) dates.push(fromDay((day += parseInt(gap, 36))));
  return dates;
}

/**
 * Running total of the steps, starting at 0.
 * @param {readonly number[]} steps
 * @returns {number[]}
 */
export function decodeSteps(steps) {
  let sum = 0;
  return [0, ...steps.map((step) => (sum += step))];
}

/** @param {number} log */
export const toLevel = (log) => Math.exp(log / LOG_SCALE);

/**
 * @param {Fx} fx
 * @param {string} date
 * @returns {number}
 */
function rateOn(fx, date) {
  const at = lowerBound(fx.dates, date);
  const index = fx.dates[at] === date ? at : at - 1;
  const rateDate = fx.dates[index];
  const rate = fx.krwPerUsd[index];
  if (rateDate === undefined || rate === undefined || toDay(date) - toDay(rateDate) > MAX_FX_AGE_DAYS) {
    throw new Error(`no exchange rate for ${date}`);
  }
  return rate;
}

/**
 * Daily steps of a running total of logs. Rounding the total, not each step, keeps the error from adding up.
 * @param {readonly number[]} logs change of each day, as ln
 */
function encodeSteps(logs) {
  let sum = 0;
  let saved = 0;
  return logs.map((log) => {
    sum += log;
    const step = Math.round(sum * LOG_SCALE) - saved;
    saved += step;
    return step;
  });
}

/**
 * @param {string} ticker
 * @param {readonly Bar[]} bars
 * @param {readonly string[]} dates
 * @param {readonly number[]} rates
 * @returns {SeriesFile}
 */
function packSeries(ticker, bars, dates, rates) {
  const [first] = bars;
  const last = bars.at(-1);
  if (!first || !last) throw new Error(`${ticker}: no prices`);
  if (last.date !== dates.at(-1)) throw new Error(`${ticker}: prices end on ${last.date}, expected ${dates.at(-1)}`);
  const start = lowerBound(dates, first.date);
  const byDate = new Map(bars.map((bar) => [bar.date, bar]));
  let previous = byDate.get(/** @type {string} */ (dates[start]));
  if (!previous) throw new Error(`${ticker}: no price on ${dates[start]}`);
  let filled = 0;
  /** @type {number[]} */
  const logs = [];
  for (let i = start + 1; i < dates.length; i++) {
    const date = /** @type {string} */ (dates[i]);
    let bar = byDate.get(date);
    if (!bar) {
      filled++;
      bar = { ...previous, date, dividend: 0 };
    }
    const rateChange = /** @type {number} */ (rates[i]) / /** @type {number} */ (rates[i - 1]);
    logs.push(Math.log(((bar.close + bar.dividend * (1 - DIVIDEND_TAX)) / previous.close) * rateChange));
    previous = bar;
  }
  if (filled > MAX_FILLED_DAYS) throw new Error(`${ticker}: ${filled} trading days without a price`);
  return { start, steps: encodeSteps(logs) };
}

/**
 * Lays every ticker on the trading days of `calendar`, from `from` on.
 * @param {ReadonlyMap<string, readonly Bar[]>} bars
 * @param {Fx} fx
 * @param {string} calendar
 * @param {string} from
 * @returns {MarketFile}
 */
export function packMarket(bars, fx, calendar, from) {
  const dates = (bars.get(calendar) ?? []).map((bar) => bar.date).filter((date) => date >= from);
  const [first] = dates;
  if (!first) throw new Error(`${calendar}: no prices since ${from}`);
  const rates = dates.map((date) => rateOn(fx, date));
  const gaps = dates.slice(1).map((date, i) => {
    const gap = toDay(date) - toDay(/** @type {string} */ (dates[i]));
    if (gap < 1 || gap > 35) throw new Error(`bad gap of ${gap} days before ${date}`);
    return gap.toString(36);
  });
  /** @type {Record<string, SeriesFile>} */
  const series = {};
  for (const [ticker, list] of bars) series[ticker] = packSeries(ticker, list, dates, rates);
  const krwPerUsd = /** @type {number} */ (rates.at(-1));
  const fxSteps = encodeSteps(rates.slice(1).map((rate, i) => Math.log(rate / /** @type {number} */ (rates[i]))));
  return { first, gaps: gaps.join(""), krwPerUsd, fxSteps, series };
}
