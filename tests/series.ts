import { EXCHANGE_COST } from "../src/market/market.ts";
import type { Series } from "../src/market/market.ts";

/** A made-up ETF with these prices, listed `start` trading days after the calendar begins. */
export function seriesOf(prices: readonly number[], start = 0): Series {
  const level = new Float64Array(start + prices.length);
  const units = new Float64Array(start + prices.length);
  let sum = 0;
  prices.forEach((price, i) => {
    level[start + i] = price;
    units[start + i] = sum += 1 / price;
  });
  return { ticker: "A", start, level, units, cost: EXCHANGE_COST };
}
