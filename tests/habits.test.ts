import { describe, expect, it } from "vitest";
import { byRhythm, byWaiting, waited } from "../src/market/habits.ts";
import { SAVINGS } from "../src/market/market.ts";
import type { Series } from "../src/market/market.ts";
import { seriesOf } from "./series.ts";

const free = (series: Series): Series => ({ ...series, cost: 0 });
const cash = (days: number, daily = 1.0001) => free(seriesOf(Array.from({ length: days }, (_, i) => daily ** i)));

describe("waited", () => {
  const run = (days: number) => ({ from: 0, to: days - 1, multiple: 0 });

  it("matches saving up, buying everything at the fall and going on daily", () => {
    const prices = [100, 110, 104, 90, 85, 95, 120];
    // 20% below the high of 110 is 88, reached on the fifth day at 85.
    const daily = 1.0001;
    let saved = 0;
    for (let i = 0; i <= 4; i++) saved = saved * daily + 1;
    const shares = saved / 85 + 1 / 95 + 1 / 120;
    expect(waited(seriesOf(prices), cash(7, daily), run(7), 0.2)).toBeCloseTo((shares * 120) / 7 / 1.005, 12);
  });

  it("keeps the money in savings when the fall never comes", () => {
    const daily = 1.0001;
    let saved = 0;
    for (let i = 0; i < 5; i++) saved = saved * daily + 1;
    expect(waited(seriesOf([10, 11, 12, 13, 14]), cash(5, daily), run(5), 0.2)).toBeCloseTo(saved / 5, 12);
  });
});

describe("byRhythm", () => {
  it("gives the same result however often one buys while the price stands still", () => {
    const dates = Array.from({ length: 800 }, (_, i) => new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10));
    const flat = seriesOf(dates.map(() => 7));
    const { week, month } = byRhythm({ dates, fx: new Float64Array(), series: new Map() }, flat, 1);
    for (const one of [week, month]) expect(one).toBeCloseTo(1, 12);
  });
});

describe("byWaiting", () => {
  const dates = Array.from({ length: 1200 }, (_, i) => new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10));
  const against = (prices: number[]) => {
    const series = seriesOf(prices);
    return byWaiting({ dates, fx: new Float64Array(), series: new Map([[SAVINGS, cash(1200, 1)]]) }, series, 1, 0.2);
  };

  it("sees nobody ahead when the price only rises", () => {
    const { ahead, better, worse, overall } = against(dates.map((_, i) => 1.001 ** i));
    expect([ahead, better]).toEqual([0, 1]);
    expect(overall).toBeLessThan(0.9);
    expect(worse).toBeLessThan(0.9);
  });

  it("sees who gained by the fall", () => {
    // Falls by half every 200 days and comes back.
    const { ahead, better, worse } = against(dates.map((_, i) => (i % 200 < 150 ? 100 : 50)));
    expect(ahead).toBeGreaterThan(50);
    expect(better).toBeGreaterThan(1);
    expect(worse).toBeLessThanOrEqual(1);
  });
});
