// Downloads the full price history and writes public/data/market.json.
//   npm run data
// Overwrites the previous file, and refuses to when the new one holds less history.
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { packMarket, decodeDates, decodeSteps, toLevel } from "../feed/pack.js";
import type { MarketFile } from "../feed/pack.js";
import { BORN, CALENDAR, TICKERS } from "../feed/tickers.js";
import { fetchBars, fetchFx, fetchSavings } from "../feed/source.js";
import type { Bar } from "../feed/source.js";

const OUTPUT = new URL("../public/data/market.json", import.meta.url);
const FROM = "1999-01-04";

/** Largest gap between our price-plus-gross-dividend return and Yahoo's own adjusted close over the whole history. */
function adjustedCloseGap(bars: readonly Bar[]): number {
  let ours = 0;
  let worst = 0;
  const first = bars[0]!;
  for (let i = 1; i < bars.length; i++) {
    const bar = bars[i]!;
    ours += Math.log(bar.close / (bars[i - 1]!.close - bar.dividend));
    if (bar.adjusted && first.adjusted) worst = Math.max(worst, Math.abs(ours - Math.log(bar.adjusted / first.adjusted)));
  }
  return worst;
}

const [savings, fx, ...lists] = await Promise.all([fetchSavings(FROM), fetchFx(FROM), ...TICKERS.map((ticker) => fetchBars(ticker, BORN[ticker] ?? FROM))]);
const bars = new Map(TICKERS.map((ticker, i) => [ticker, lists[i]!]));
const market: MarketFile = { ...packMarket(bars, fx, CALENDAR, FROM), savings: savings.map((rate) => Math.round(rate * 100)) };
const dates = decodeDates(market);

console.log(`${dates.length} trading days, ${dates[0]} to ${dates.at(-1)}, 1 USD = ${market.krwPerUsd} KRW`);
console.log(`savings rates for ${savings.length} months, ${savings[0]}% to ${savings.at(-1)}%`);
console.log("ticker  from        days   KRW total  worst day  best day  vs Yahoo adj");
for (const [ticker, series] of Object.entries(market.series)) {
  const logs = decodeSteps(series.steps);
  const moves = series.steps.map((step) => toLevel(step) - 1);
  console.log(
    ticker.padEnd(7),
    dates[series.start],
    String(logs.length).padStart(5),
    `${toLevel(logs.at(-1)!).toFixed(2)}x`.padStart(10),
    `${(Math.min(...moves) * 100).toFixed(1)}%`.padStart(10),
    `${(Math.max(...moves) * 100).toFixed(1)}%`.padStart(9),
    adjustedCloseGap(bars.get(ticker)!).toExponential(1).padStart(10),
  );
}

if (existsSync(OUTPUT)) {
  const old = JSON.parse(readFileSync(OUTPUT, "utf8")) as MarketFile;
  const lost = Object.keys(market.series).filter((t) => old.series[t] && old.series[t].steps.length > market.series[t]!.steps.length);
  if (lost.length) throw new Error(`refusing to save: shorter history than before for ${lost.join(", ")}`);
}
const json = JSON.stringify(market);
const temporary = new URL("market.json.tmp", OUTPUT);
writeFileSync(temporary, json);
renameSync(temporary, OUTPUT);
console.log(`saved ${(json.length / 1024).toFixed(0)} KB (${(gzipSync(json).length / 1024).toFixed(0)} KB gzipped)`);
