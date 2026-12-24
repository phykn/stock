import { describe, expect, it } from "vitest";
import { addMonths, lowerBound } from "../feed/dates.js";
import { multiple } from "../src/market/dca.ts";
import type { Market } from "../src/market/market.ts";
import { peers } from "../src/market/peers.ts";
import { averageRate, holdingsCurve, openPlan, planResult } from "../src/market/plan.ts";
import { seriesOf } from "./series.ts";

const dates: string[] = [];
for (let t = Date.UTC(2000, 0, 3); dates.length < 262 * 15; t += 86_400_000) if (new Date(t).getUTCDay() % 6) dates.push(new Date(t).toISOString().slice(0, 10));
// A long wave on a rising trend, so good and bad first days both exist.
const wave = seriesOf(dates.map((_, i) => 100 * 1.0003 ** i * (1 + 0.4 * Math.sin(i / 180))));
const market: Market = { dates, fx: Float64Array.from(dates, (_, i) => 1000 + (i % 500)), series: new Map([["SPY", { ...wave, ticker: "SPY" }]]) };
const DAYS = 200;

describe("peers", () => {
  const starts = Array.from({ length: dates.length - DAYS + 1 }, (_, from) => from);

  it("counts who was worse off after just as long", () => {
    for (const mine of [0.8, 0.95, 1.2]) {
      const worse = starts.filter((from) => multiple(wave, from, from + DAYS - 1) < mine).length;
      const { now, worseOff } = peers(market, wave, DAYS, mine)!;
      expect(worseOff).toBe(Math.round((100 * worse) / starts.length));
      expect(Math.abs(now.sizes.filter((size) => size < mine).length - worseOff)).toBeLessThanOrEqual(1);
    }
  });

  it("follows everyone who can be followed that long, whatever became of them", () => {
    const { later } = peers(market, wave, DAYS, 0.9)!;
    expect(later.map(({ years }) => years)).toEqual([3, 5]);
    for (const { years, crowd } of later) {
      const whole = starts.flatMap((from) => {
        const to = lowerBound(dates, addMonths(dates[from + DAYS - 1]!, years * 12));
        return to === dates.length ? [] : [multiple(wave, from, to)];
      });
      expect([crowd.sizes[0], crowd.sizes[99]]).toEqual([Math.min(...whole), Math.max(...whole)]);
      expect(Math.abs(crowd.winners - (100 * whole.filter((size) => size >= 1).length) / whole.length)).toBeLessThanOrEqual(1);
    }
  });

  it("does not guess from what happened only once or twice", () => {
    // Seven years: five years on, only the first beginners can be followed.
    const few = { ...market, dates: dates.slice(0, 262 * 7) };
    expect(peers(few, { ...wave, level: wave.level.slice(0, 262 * 7), units: wave.units.slice(0, 262 * 7) }, DAYS, 0.9)!.later.map(({ years }) => years)).toEqual([3]);
  });

  it("stays silent when there is too little to compare", () => {
    expect(peers(market, wave, 19, 1)).toBeNull();
    expect(peers(market, wave, dates.length - 100, 1)).toBeNull();
    // More than a hundred first days, but all within two years.
    expect(peers(market, wave, dates.length - 400, 1)).toBeNull();
  });
});

describe("several plans together", () => {
  const plans = [
    openPlan(market, { ticker: "SPY", amount: 1000, every: "day", since: dates[3000]! }),
    openPlan(market, { ticker: "SPY", amount: 50_000, every: "month", since: dates[3100]! }),
  ];
  const last = dates.length - 1;

  it("end where the plans end one by one", () => {
    const ends = plans.map(({ series, days, plan }) => planResult(series, days, plan.amount, last)!);
    const curve = holdingsCurve(plans, last, 50);
    expect(curve[0]!.at).toBe(3000);
    expect(curve.length).toBeLessThanOrEqual(51);
    expect(curve.at(-1)).toEqual({ at: last, putIn: ends[0]!.putIn + ends[1]!.putIn, value: expect.closeTo(ends[0]!.value + ends[1]!.value, 6) });
  });

  it("know what a dollar cost on average", () => {
    let won = 0;
    let dollars = 0;
    for (const { plan, days } of plans) for (const day of days) [won, dollars] = [won + plan.amount, dollars + plan.amount / market.fx[day]!];
    expect(averageRate(market, plans)).toBeCloseTo(won / dollars, 9);
  });
});
