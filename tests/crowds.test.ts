import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { MarketFile } from "../feed/pack.js";
import { MAX_YEARS, crowdOf, depthOf, hardestCrowdOf, longestYears, safeYears, sameDays } from "../src/market/crowds.ts";
import { hardestDay, multiple, runs, worstDrop } from "../src/market/dca.ts";
import { ETFS, OTHERS, missedFall } from "../src/market/etfs.ts";
import { multiplied } from "../src/market/lever.ts";
import { SAVINGS, openMarket } from "../src/market/market.ts";
import { bloom, bloomRadius, bloomReach } from "../src/ui/bloom.ts";
import { seriesOf } from "./series.ts";

const market = openMarket(JSON.parse(readFileSync(new URL("../public/data/market.json", import.meta.url), "utf8")) as MarketFile);

describe("the saved history", () => {
  it("has every ETF the screens name", () => {
    for (const { ticker } of [...ETFS, ...OTHERS]) expect(market.series.has(ticker), ticker).toBe(true);
  });

  it("knows whose record began after its worst fall did", () => {
    const missed = [...ETFS, ...OTHERS].flatMap((etf) => (missedFall(market, etf) ? [`${etf.ticker} ${missedFall(market, etf)!.slice(0, 5)}`] : []));
    expect(missed).toEqual(["VT 2008년", "SCHD 2008년", "SOXX 2000년", "SMH 2000년", "JEPI 2008년", "JEPQ 2000년", "QLD 2000년", "TQQQ 2000년", "SOXL 2000년"]);
  });

  it("never loses money in a savings account", () => {
    for (const years of [1, 10, 20]) expect(crowdOf(market, SAVINGS, years)!.winners).toBe(100);
  });
});

describe("crowdOf", () => {
  it("agrees with counting every single first day", () => {
    for (const { ticker } of ETFS) {
      for (const years of [1, 5, 10, 20]) {
        const all = runs(market.dates, market.series.get(ticker)!, years * 12);
        const crowd = crowdOf(market, ticker, years);
        if (all.length < 100) expect(crowd).toBeNull();
        else expect(Math.abs(crowd!.winners - (100 * all.filter(({ multiple }) => multiple >= 1).length) / all.length)).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe("the usual person", () => {
  it("had a usual way, which does not turn into another kind of story overnight", () => {
    const cut = (days: number) => ({ ...market, dates: market.dates.slice(0, -days), series: new Map([...market.series].map(([ticker, series]) => [ticker, { ...series, level: series.level.slice(0, -days), units: series.units.slice(0, -days) }])) });
    const days = [1, 2, 3, 5, 8, 13].map(cut);
    for (const ticker of ["SPY", "QQQ", "GLD"]) {
      const series = market.series.get(ticker)!;
      const depth = (one: typeof market) => {
        const run = crowdOf(one, ticker, 10)!.people[50]!;
        return multiple(series, run.from, hardestDay(series, run));
      };
      const now = depth(market);
      for (const one of days) expect(Math.abs(depth(one) - now), ticker).toBeLessThan(0.04);
    }
  });
});

describe("sameDays", () => {
  it("is the usual result among those who began no earlier", () => {
    const { start } = market.series.get("SCHD")!;
    const results = runs(market.dates, market.series.get("SPY")!, 120).filter(({ from }) => from >= start).map((run) => run.multiple).sort((a, b) => a - b);
    expect(sameDays(market, "SCHD", "SPY", 10)).toBe(results[Math.floor((50.5 * results.length) / 100)]);
    expect(sameDays(market, "SCHD", "SPY", 20)).toBeNull();
  });
});

describe("hardestCrowdOf", () => {
  it("lines up everyone who is done by their own lowest point, after the worst of all", () => {
    const series = market.series.get("SPY")!;
    const { people, sizes, winners } = hardestCrowdOf(market, "SPY", 5)!;
    people.forEach(({ from, to }, i) => {
      let lowest = Infinity;
      for (let day = Math.min(to, from + 60); day <= to; day++) lowest = Math.min(lowest, multiple(series, from, day));
      expect(sizes[i]).toBeCloseTo(lowest, 12);
    });
    expect(sizes).toEqual(sizes.toSorted((a, b) => a - b));
    expect(winners).toBe(sizes.filter((size) => size >= 1).length);
    expect(winners).toBeLessThan(crowdOf(market, "SPY", 5)!.winners);
  });

  it("hardly changes from one day to the next", () => {
    const dates = market.dates.slice(0, -1);
    const yesterday = { ...market, dates, series: new Map([...market.series].map(([ticker, series]) => [ticker, { ...series, level: series.level.slice(0, -1), units: series.units.slice(0, -1) }])) };
    for (const { ticker } of ETFS) {
      for (const years of [1, 5, 10]) {
        const [now, before] = [hardestCrowdOf(market, ticker, years)!, hardestCrowdOf(yesterday, ticker, years)!];
        expect(Math.abs(now.winners - before.winners), `${ticker} ${years}`).toBeLessThanOrEqual(1);
        expect(Math.abs(now.sizes[50]! - before.sizes[50]!), `${ticker} ${years}`).toBeLessThan(0.01);
      }
    }
  });
});

describe("depthOf", () => {
  it("is where the hardest day of the unluckiest person was", () => {
    for (const { ticker } of ETFS) {
      for (const years of [1, 2, 5, 10, MAX_YEARS]) {
        const hardest = hardestCrowdOf(market, ticker, years);
        if (hardest) expect(depthOf(market, ticker, years), `${ticker} ${years}`).toBeCloseTo(Math.min(1, hardest.sizes[0]!), 12);
        else expect(years).toBeGreaterThan(longestYears(market, ticker));
      }
    }
  });
});

describe("safeYears", () => {
  it("is the first number of years from which nobody lost anything", () => {
    for (const { ticker } of ETFS) {
      const losers = Array.from({ length: longestYears(market, ticker) }, (_, i) => runs(market.dates, market.series.get(ticker)!, (i + 1) * 12).some((run) => run.multiple < 1));
      const safe = losers.lastIndexOf(true) + 2;
      expect(safeYears(market, ticker), ticker).toBe(safe > losers.length ? null : safe);
    }
  });

  it("is the first year for a savings account", () => {
    expect(safeYears(market, SAVINGS)).toBe(1);
  });
});

describe("bloom", () => {
  const sizes = Array.from({ length: 100 }, (_, i) => 0.5 + i / 50);

  it("gives every person an area as large as their money, without overlaps", () => {
    const seeds = bloom(sizes);
    expect(seeds[99]!.r ** 2 / seeds[0]!.r ** 2).toBeCloseTo(sizes[99]! / sizes[0]!, 9);
    for (const [i, a] of seeds.entries()) {
      for (const b of seeds.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan((a.r + b.r) * 0.98);
    }
  });

  it("reaches a little further than the circle of its whole area", () => {
    const radius = bloomRadius(sizes.reduce((sum, size) => sum + size, 0));
    expect(bloomReach(sizes)).toBeGreaterThan(radius * 0.95);
    expect(bloomReach(sizes)).toBeLessThan(radius * 1.15);
    expect(bloomReach([])).toBe(0);
  });
});

describe("multiplied", () => {
  it("falls about as far as the real fund did in the same years", () => {
    for (const { ticker, lever } of OTHERS) {
      if (!lever) continue;
      const real = market.series.get(ticker)!;
      const base = market.series.get(lever.ticker)!;
      const drop = worstDrop(real).multiple;
      expect(Math.abs(worstDrop({ ...multiplied(market, base, lever.times), start: real.start }).multiple - drop), ticker).toBeLessThan(0.05);
    }
  });

  it("moves in dollars, not in won", () => {
    const flat = { ...market, fx: Float64Array.from([1000, 1100, 1210]) };
    const { level } = multiplied(flat, seriesOf([1000, 1100, 2420]), 3);
    // Still in dollars at first, then twice the price: three times 100% on top.
    expect([...level].map(Math.round)).toEqual([1000, 1100, 4840]);
  });
});
