import { describe, expect, it } from "vitest";
import { packMarket, decodeDates } from "../feed/pack.js";
import type { MarketFile } from "../feed/pack.js";
import { multiple } from "../src/market/dca.ts";
import { EXCHANGE_COST, SAVINGS, openMarket } from "../src/market/market.ts";
import type { Bar, Fx } from "../feed/source.js";

const bar = (date: string, close: number, dividend = 0): Bar => ({ date, close, dividend, adjusted: null });
const DAYS = ["2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-08"];
const FLAT_FX: Fx = { dates: ["2023-12-29"].concat(DAYS), krwPerUsd: [1300, 1300, 1300, 1300, 1300, 1300] };
const build = (lists: Record<string, Bar[]>, fx = FLAT_FX, from = DAYS[0]!) => packMarket(new Map(Object.entries(lists)), fx, "A", from);
const levels = (file: MarketFile, ticker = "A") => [...openMarket(file).series.get(ticker)!.level];

describe("packMarket", () => {
  it("keeps the trading days, weekends included in the gaps", () => {
    const file = build({ A: DAYS.map((date) => bar(date, 10)) });
    expect(file.gaps).toBe("1113");
    expect(decodeDates(file)).toEqual(DAYS);
  });

  it("multiplies price and exchange-rate moves", () => {
    const fx: Fx = { dates: DAYS, krwPerUsd: [1000, 1100, 1100, 1100, 1100] };
    const file = build({ A: [bar(DAYS[0]!, 10), bar(DAYS[1]!, 12), ...DAYS.slice(2).map((date) => bar(date, 12))] }, fx);
    expect(levels(file)[1]).toBeCloseTo(1.2 * 1.1, 4);
    expect(file.krwPerUsd).toBe(1100);
    expect([...openMarket(file).fx]).toEqual([1000, 1100, 1100, 1100, 1100].map((rate) => expect.closeTo(rate, 1)));
  });

  it("reinvests dividends after the 15% US tax", () => {
    const file = build({ A: DAYS.map((date, i) => bar(date, i === 2 ? 9 : i > 2 ? 9 : 10, i === 2 ? 1 : 0)) });
    expect(levels(file)[2]).toBeCloseTo((9 + 0.85) / 10, 4);
  });

  it("uses the last rate before a day without one, but not one older than a week", () => {
    const holes: Fx = { dates: ["2024-01-02", "2024-01-05"], krwPerUsd: [1000, 1200] };
    expect(levels(build({ A: DAYS.map((date) => bar(date, 10)) }, holes))).toEqual([1, 1, 1, expect.closeTo(1.2, 4), expect.closeTo(1.2, 4)]);
    expect(() => build({ A: DAYS.map((date) => bar(date, 10)) }, { dates: ["2023-12-01"], krwPerUsd: [1000] })).toThrow("no exchange rate");
  });

  it("starts a younger ETF on its own first day and carries a price over a missing day", () => {
    const file = build({ A: DAYS.map((date) => bar(date, 10)), B: [bar(DAYS[1]!, 20), bar(DAYS[3]!, 22), bar(DAYS[4]!, 22)] });
    expect(file.series.B!.start).toBe(1);
    expect(levels(file, "B")).toEqual([0, 1, 1, expect.closeTo(1.1, 4), expect.closeTo(1.1, 4)]);
  });

  it("refuses an ETF whose prices stop early", () => {
    expect(() => build({ A: DAYS.map((date) => bar(date, 10)), B: [bar(DAYS[0]!, 20)] })).toThrow("prices end on 2024-01-02");
  });

  it("does not let rounding add up over thousands of days", () => {
    const dates = Array.from({ length: 5000 }, (_, i) => new Date(Date.UTC(2000, 0, 1) + i * 86_400_000).toISOString().slice(0, 10));
    const bars = dates.map((date, i) => bar(date, 100 * Math.exp(0.000123456 * i)));
    const file = packMarket(new Map([["A", bars]]), { dates, krwPerUsd: dates.map(() => 1000) }, "A", dates[0]!);
    expect(levels(file).at(-1)! / Math.exp(0.000123456 * 4999) - 1).toBeLessThan(1e-5);
  });
});

describe("openMarket", () => {
  const prices = [10, 11, 12, 11, 13];
  const full = build({ A: DAYS.map((date, i) => bar(date, prices[i]!)) });
  const base = packMarket(new Map([["A", DAYS.slice(0, 3).map((date, i) => bar(date, prices[i]!))]]), FLAT_FX, "A", DAYS[0]!);
  const tail = build({ A: DAYS.map((date, i) => bar(date, prices[i]!)) }, FLAT_FX, DAYS[2]!);

  it("joins newer days onto the saved history", () => {
    const joined = openMarket(base, tail);
    expect(joined.dates).toEqual(DAYS);
    joined.series.get("A")!.level.forEach((value, i) => expect(value).toBeCloseTo(prices[i]! / 10, 4));
    expect(joined.fx.length).toBe(5);
  });

  it("is not thrown off by a split after the history was saved", () => {
    const halved = packMarket(new Map([["A", DAYS.map((date, i) => bar(date, prices[i]! / 2))]]), FLAT_FX, "A", DAYS[2]!);
    expect(openMarket(base, halved).series.get("A")!.level.at(-1)).toBeCloseTo(1.3, 4);
  });

  it("refuses prices with holes", () => {
    const steps = tail.series.A!.steps;
    for (const bad of [steps.slice(0, -1), [...steps.slice(0, -1), Number.NaN], [...steps.slice(0, -1), 1e9]]) expect(() => openMarket(base, { ...tail, series: { A: { start: 0, steps: bad } } })).toThrow("damaged");
    expect(() => openMarket(base, { ...tail, fxSteps: [] })).toThrow("damaged");
  });

  it("ignores newer days that do not fit", () => {
    expect(openMarket(full, tail).dates).toEqual(DAYS);
    expect(openMarket(base, { ...tail, series: {} }).dates).toEqual(DAYS.slice(0, 3));
  });
});

describe("savings account", () => {
  const dates = ["2024-01-02", "2024-01-31", "2024-02-01", "2024-03-01", "2024-04-01"];
  const file = packMarket(new Map([["A", dates.map((date) => bar(date, 10))]]), { dates, krwPerUsd: dates.map(() => 1000) }, "A", dates[0]!);
  const { series } = openMarket({ ...file, savings: [365, 730] });

  it("pays each month's rate after tax, and the newest rate for months not published yet", () => {
    const daily = (percent: number) => ((percent / 100) * (1 - 0.154)) / 365;
    const expected = (1 + 29 * daily(3.65)) * (1 + daily(7.3)) * (1 + 29 * daily(7.3)) * (1 + 31 * daily(7.3));
    expect(series.get(SAVINGS)!.level.at(-1)).toBeCloseTo(expected, 12);
  });

  it("costs nothing to put money in, unlike an ETF bought in dollars", () => {
    expect(multiple(series.get(SAVINGS)!, 0, 0)).toBe(1);
    expect(multiple(series.get("A")!, 0, 0)).toBeCloseTo(1 / (1 + EXCHANGE_COST), 12);
  });
});
