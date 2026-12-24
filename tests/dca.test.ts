import { describe, expect, it } from "vitest";
import { belowHigh, depths, dip, everyone, hardestDay, multiple, runs, worstDrop } from "../src/market/dca.ts";
import { addMonths, lowerBound } from "../feed/dates.js";
import { EXCHANGE_COST } from "../src/market/market.ts";
import { crowd } from "../src/market/people.ts";
import { seriesOf } from "./series.ts";

const weekdays = (count: number, from = "2015-01-01") => {
  const dates: string[] = [];
  for (let t = Date.parse(from); dates.length < count; t += 86_400_000) {
    const day = new Date(t);
    if (day.getUTCDay() % 6) dates.push(day.toISOString().slice(0, 10));
  }
  return dates;
};

// A small fixed generator, so a failure can be repeated.
const noise = (seed: number) => () => ((seed = (seed * 48271) % 2147483647) / 2147483647);

describe("multiple", () => {
  it("matches buying by hand", () => {
    // 100 won at 10, 20 and 40 buys 10 + 5 + 2.5 shares, worth 700 at the end, before the cost of changing money.
    expect(multiple(seriesOf([10, 20, 40]), 0, 2)).toBeCloseTo(700 / 300 / 1.005, 12);
    expect(multiple(seriesOf([10, 20, 40]), 1, 1)).toBeCloseTo(1 / 1.005, 12);
  });

  it("matches a plain loop on every stretch, also for an ETF that started late", () => {
    const random = noise(7);
    const prices = Array.from({ length: 60 }, () => 5 + random() * 20);
    const series = seriesOf(prices, 9);
    for (let from = 9; from < 69; from += 5) {
      for (let to = from; to < 69; to += 3) {
        let shares = 0;
        for (let i = from; i <= to; i++) shares += 1 / prices[i - 9]!;
        expect(multiple(series, from, to)).toBeCloseTo((shares * prices[to - 9]!) / (to - from + 1) / (1 + EXCHANGE_COST), 10);
      }
    }
  });
});

describe("runs", () => {
  const dates = weekdays(900);
  const random = noise(11);
  const series = seriesOf(dates.map(() => 10 + random()));

  it("gives every start day one run that ends the day before its anniversary", () => {
    const list = runs(dates, series, 12);
    for (const run of list) {
      const until = addMonths(dates[run.from]!, 12);
      expect(dates[run.to]! < until).toBe(true);
      expect(dates[run.to + 1]! >= until).toBe(true);
    }
    expect(list.map((run) => run.from)).toEqual(list.map((_, i) => i));
  });

  it("never counts a period that is not finished", () => {
    const list = runs(dates, series, 12);
    expect(addMonths(dates[list.at(-1)!.from]!, 12) <= dates.at(-1)!).toBe(true);
    expect(addMonths(dates[list.length]!, 12) > dates.at(-1)!).toBe(true);
    expect(runs(dates, series, 120)).toEqual([]);
  });
});

describe("everyone", () => {
  const dates = weekdays(900);
  const random = noise(5);
  const series = seriesOf(dates.map(() => 10 + random()));

  it("follows one beginner a week, and those not done yet until today", () => {
    const list = everyone(dates, series, 12);
    const done = runs(dates, series, 12);
    expect(list.map((run) => run.from)).toEqual(Array.from({ length: list.length }, (_, i) => i * 5));
    for (const run of list) {
      const same = done[run.from];
      expect(run).toEqual(same ?? { from: run.from, to: 899, multiple: multiple(series, run.from, 899) });
    }
    // The last one has collected for 60 days at least.
    expect(list.at(-1)!.from).toBe(835);
  });
});

describe("hard times", () => {
  const dates = weekdays(700);
  const random = noise(21);
  const series = seriesOf(dates.map((_, i) => 100 * (1 + 0.5 * Math.sin(i / 70)) + 5 * random()));

  it("finds the day with least against the money put in, after the first 60 days", () => {
    for (const from of [0, 100, 333]) {
      const to = from + 260;
      let hardest = from + 60;
      for (let day = hardest; day <= to; day++) if (multiple(series, from, day) < multiple(series, from, hardest)) hardest = day;
      expect(hardestDay(series, { from, to })).toBe(hardest);
    }
    expect(hardestDay(series, { from: 10, to: 30 })).toBe(30);
  });

  it("knows how deep anyone ever stood, year by year", () => {
    const deepest = [1, 2].map((years) => {
      const all = everyone(dates, series, years * 12);
      return Math.min(1, ...all.map((run) => multiple(series, run.from, hardestDay(series, run))));
    });
    expect(depths(dates, series, 2)).toEqual(deepest);
    expect(deepest[1]).toBeLessThan(deepest[0]!);
  });

  it("knows no loss where the price only rises", () => {
    const rising = { ...seriesOf(dates.map((_, i) => 1.001 ** i)), cost: 0 };
    expect(depths(dates, rising, 2)).toEqual([1, 1]);
  });
});

describe("belowHigh", () => {
  it("keeps the worst moment of every stretch, however few days it has", () => {
    expect(belowHigh(seriesOf([10, 20, 5, 10, 40, 30], 4), 3)).toEqual([1, 0.25, 0.75]);
    expect(belowHigh(seriesOf([10, 5]), 4)).toEqual([1, 1, 0.5, 1]);
  });

  it("goes as deep as the worst fall", () => {
    const random = noise(8);
    const series = seriesOf(Array.from({ length: 500 }, () => 10 + random()));
    expect(Math.min(...belowHigh(series, 50))).toBe(worstDrop(series).multiple);
  });
});

describe("dip", () => {
  it("counts earlier falls as deep as today's, each until its high was reached again", () => {
    //                    high     back        high      back  high     today
    const { high, multiple, before } = dip(seriesOf([10, 8, 10, 9.5, 10, 20, 12, 15, 21, 30, 29, 25], 2));
    expect([high, multiple]).toEqual([11, 25 / 30]);
    expect(before).toEqual([
      { high: 2, back: 4 },
      { high: 7, back: 10 },
    ]);
  });

  it("is nothing at a new high", () => {
    expect(dip(seriesOf([1, 2, 3])).multiple).toBe(1);
  });
});

describe("worstDrop", () => {
  it("finds the deepest fall of the price after a high, not the lowest price", () => {
    expect(worstDrop(seriesOf([10, 20, 12, 40, 18, 30], 3))).toEqual({ high: 6, low: 7, multiple: 18 / 40 });
    expect(worstDrop(seriesOf([1, 2, 3])).multiple).toBe(1);
  });
});

describe("crowd", () => {
  const run = (multiple: number, from = 0) => ({ from, to: from + 1, multiple });

  it("lines people up and agrees with the share of all runs", () => {
    const random = noise(3);
    const list = Array.from({ length: 2345 }, (_, i) => run(0.6 + random(), i));
    const result = crowd(list)!;
    const share = (100 * list.filter((r) => r.multiple >= 1).length) / list.length;
    expect(Math.abs(result.winners - share)).toBeLessThanOrEqual(1);
    expect(result.people.every((person, i) => i === 0 || person.multiple >= result.people[i - 1]!.multiple)).toBe(true);
  });

  it("always shows a loss that happened, however rare", () => {
    const list = Array.from({ length: 5000 }, (_, i) => run(i === 1234 ? 0.99 : 1.5, i));
    expect(crowd(list)!.winners).toBe(99);
    expect(crowd(list)!.people[0]!.from).toBe(1234);
  });

  it("does not pretend to know from too few starts", () => {
    expect(crowd(Array.from({ length: 99 }, () => run(2)))).toBeNull();
  });
});

describe("dates", () => {
  it("moves by months and keeps to the end of short months", () => {
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonths("2023-01-31", 1)).toBe("2023-02-28");
    expect(addMonths("2024-02-29", 12)).toBe("2025-02-28");
    expect(addMonths("2026-12-22", -120)).toBe("2016-12-22");
    expect(addMonths("2024-01-15", -1)).toBe("2023-12-15");
  });

  it("finds the first day on or after a date", () => {
    expect(lowerBound(["2024-01-02", "2024-01-05"], "2024-01-03")).toBe(1);
    expect(lowerBound(["2024-01-02", "2024-01-05"], "2024-01-02")).toBe(0);
    expect(lowerBound(["2024-01-02", "2024-01-05"], "2024-02-01")).toBe(2);
  });
});
