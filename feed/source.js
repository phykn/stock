import { fromDay, toDay } from "./dates.js";

// Runs on a server or in a script, never in the browser: Yahoo sends no CORS headers.
const YAHOO_HOSTS = ["https://query1.finance.yahoo.com", "https://query2.finance.yahoo.com"];
const FX_URL = "https://api.frankfurter.dev/v1";
/** Three-month certificates of deposit in Korea, monthly, from the OECD. Savings accounts pay about the same. */
const SAVINGS_URL = "https://fred.stlouisfed.org/graph/fredgraph.csv?id=IR3TIB01KRM156N";
const TIMEOUT_MS = 8_000;

/**
 * One finished trading day.
 * @typedef {object} Bar
 * @property {string} date
 * @property {number} close USD close, adjusted for splits but not for dividends.
 * @property {number} dividend USD per share that went ex on this date, adjusted for splits.
 * @property {number | null} adjusted Yahoo's own close adjusted for gross dividends. Only used to check our numbers.
 */

/** @typedef {{ dates: string[], krwPerUsd: number[] }} Fx */

/**
 * The part of Yahoo's chart answer that is used.
 * @typedef {object} YahooChart
 * @property {{ error: { description: string } | null, result: YahooResult[] | null }} chart
 */

/**
 * @typedef {object} YahooResult
 * @property {{ regularMarketPrice: number, regularMarketTime: number, chartPreviousClose?: number, currentTradingPeriod: { regular: { start: number, end: number } } }} meta
 * @property {number[]} [timestamp]
 * @property {{ dividends?: Record<string, { amount: number, date: number }> }} [events]
 * @property {{ quote: { close?: (number | null)[] }[], adjclose?: { adjclose: (number | null)[] }[] }} indicators
 */

/** @param {string} url */
async function get(url) {
  const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error(`${response.status} from ${new URL(url).host}`);
  return response;
}

/**
 * @param {string} url
 * @returns {Promise<any>}
 */
const getJson = async (url) => (await get(url)).json();

/** @param {number} seconds */
const utcDate = (seconds) => new Date(seconds * 1000).toISOString().slice(0, 10);

/** @param {YahooChart} body */
function resultOf(body) {
  const result = body.chart.result?.[0];
  if (!result) throw new Error(body.chart.error?.description ?? "empty chart");
  return result;
}

/**
 * While the market is open, Yahoo often has no close yet for the day before. A one-day chart still tells it.
 * @param {YahooChart} body
 */
export function lacksPreviousClose(body) {
  const { meta, timestamp = [], indicators } = resultOf(body);
  const before = timestamp.findLastIndex((seconds) => utcDate(seconds) < utcDate(meta.regularMarketTime));
  return before >= 0 && !indicators.quote[0]?.close?.[before];
}

/**
 * Bars of finished trading days, oldest first.
 * @param {YahooChart} body
 * @param {number} now milliseconds
 * @param {number} [previousClose] close of the day before the newest one, for when `body` lacks it
 * @returns {Bar[]}
 */
export function parseYahoo(body, now, previousClose) {
  const result = resultOf(body);
  const { meta, timestamp = [] } = result;
  const closes = [...(result.indicators.quote[0]?.close ?? [])];
  const adjusted = result.indicators.adjclose?.[0]?.adjclose ?? [];
  /** @type {Map<string, number>} */
  const dividends = new Map();
  for (const { amount, date } of Object.values(result.events?.dividends ?? {})) {
    const day = utcDate(date);
    dividends.set(day, (dividends.get(day) ?? 0) + amount);
  }

  const session = meta.currentTradingPeriod.regular;
  const sessionDate = utcDate(session.start);
  const sessionOpen = now / 1000 < session.end;
  const lastTradeDate = utcDate(meta.regularMarketTime);
  const before = timestamp.findLastIndex((seconds) => utcDate(seconds) < lastTradeDate);
  if (previousClose && before >= 0) closes[before] ??= previousClose;

  /** @type {Bar[]} */
  const bars = [];
  timestamp.forEach((seconds, i) => {
    const date = utcDate(seconds);
    if (date === sessionDate && sessionOpen) return;
    // For a few hours after the bell the newest bar has no close yet, but the quote does.
    const close = closes[i] ?? (date === lastTradeDate ? meta.regularMarketPrice : null);
    if (close === null || !(close > 0)) return;
    const bar = { date, close, dividend: dividends.get(date) ?? 0, adjusted: adjusted[i] ?? null };
    if (bars.at(-1)?.date === date) bars[bars.length - 1] = bar;
    else bars.push(bar);
  });
  return bars;
}

/**
 * @param {string} ticker
 * @param {string} from first date wanted
 * @param {number} [now] milliseconds
 * @returns {Promise<Bar[]>}
 */
export async function fetchBars(ticker, from, now = Date.now()) {
  const period1 = Math.max(0, toDay(from) * 86_400);
  const period2 = Math.ceil(now / 1000) + 86_400;
  const path = `/v8/finance/chart/${encodeURIComponent(ticker)}`;
  let failure;
  for (const host of YAHOO_HOSTS) {
    try {
      const body = await getJson(`${host}${path}?period1=${period1}&period2=${period2}&interval=1d&events=div%2Csplit`);
      const oneDay = lacksPreviousClose(body) ? resultOf(await getJson(`${host}${path}?range=1d&interval=1d`)) : null;
      return parseYahoo(body, now, oneDay?.meta.chartPreviousClose).filter((bar) => bar.date >= from);
    } catch (error) {
      failure = error;
    }
  }
  throw new Error(`${ticker}: ${failure instanceof Error ? failure.message : String(failure)}`);
}

/**
 * USD/KRW reference rates of the European Central Bank. Starts a week early so the first trading day has a rate.
 * @param {string} from
 * @returns {Promise<Fx>}
 */
export async function fetchFx(from) {
  const start = fromDay(toDay(from) - 7);
  const { rates } = await getJson(`${FX_URL}/${start}..?base=USD&symbols=KRW`);
  const dates = Object.keys(rates).sort();
  if (!dates.length) throw new Error("no exchange rates");
  return { dates, krwPerUsd: dates.map((date) => rates[date].KRW) };
}

/**
 * Yearly rates in percent, one for every month from the month of `from` to the newest one published.
 * @param {string} csv
 * @param {string} from
 * @returns {number[]}
 */
export function parseSavings(csv, from) {
  const rows = csv.trim().split(/\r?\n/).slice(1).filter((row) => row >= from.slice(0, 7));
  return rows.map((row, i) => {
    const [date = "", value = ""] = row.split(",");
    const rate = Number(value);
    const months = (Number(date.slice(0, 4)) - Number(from.slice(0, 4))) * 12 + Number(date.slice(5, 7)) - Number(from.slice(5, 7));
    if (months !== i || !value || !(rate > 0 && rate < 30)) throw new Error(`bad savings rate: ${row}`);
    return rate;
  });
}

/** @param {string} from */
export const fetchSavings = async (from) => parseSavings(await (await get(SAVINGS_URL)).text(), from);
