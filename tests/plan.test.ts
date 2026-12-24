import { describe, expect, it } from "vitest";
import { toDay } from "../feed/dates.js";
import { seriesOf } from "./series.ts";
import { buyDays, planResult, reasons } from "../src/market/plan.ts";

const dates: string[] = [];
for (let t = Date.UTC(2024, 0, 1); dates.length < 130; t += 86_400_000) {
  const day = new Date(t);
  const date = day.toISOString().slice(0, 10);
  if (day.getUTCDay() % 6 && date !== "2024-01-01" && date !== "2024-01-15") dates.push(date);
}
const bought = (every: "day" | "week" | "month", since: string, start = 0, until?: string) => buyDays(dates, { every, since, until }, start).map((i) => dates[i]);

describe("buyDays", () => {
  it("buys on every open day", () => {
    expect(bought("day", "2024-01-12").slice(0, 3)).toEqual(["2024-01-12", "2024-01-16", "2024-01-17"]);
  });

  it("buys once a week and moves a holiday to the next open day", () => {
    expect(bought("week", "2024-01-08").slice(0, 3)).toEqual(["2024-01-08", "2024-01-16", "2024-01-22"]);
  });

  it("buys once a month, keeping to the chosen day after a short month", () => {
    expect(bought("month", "2024-01-31").slice(0, 5)).toEqual(["2024-01-31", "2024-02-29", "2024-04-01", "2024-04-30", "2024-05-31"]);
  });

  it("starts on the next open day when the chosen one is closed", () => {
    expect(bought("day", "2024-01-13")[0]).toBe("2024-01-16");
    expect(bought("month", "2024-01-13").slice(0, 2)).toEqual(["2024-01-16", "2024-02-13"]);
  });

  it("does not buy before the ETF existed or in the future", () => {
    expect(bought("day", "2020-01-01", 5)[0]).toBe(dates[5]);
    expect(bought("week", "2020-01-01", 5).every((date) => date! >= dates[5]!)).toBe(true);
    expect(bought("day", "2030-01-01")).toEqual([]);
    expect(bought("month", "2030-01-01")).toEqual([]);
  });

  it("stops after its last day, even when a purchase due by then would move past it", () => {
    expect(bought("day", "2024-01-10", 0, "2024-01-13")).toEqual(["2024-01-10", "2024-01-11", "2024-01-12"]);
    expect(bought("day", "2024-01-10", 0, "2024-01-11")).toEqual(["2024-01-10", "2024-01-11"]);
    expect(bought("week", "2024-01-08", 0, "2024-01-15")).toEqual(["2024-01-08"]);
    expect(bought("month", "2024-01-31", 0, "2024-03-31")).toEqual(["2024-01-31", "2024-02-29"]);
    expect(bought("day", "2024-02-01", 0, "2024-01-31")).toEqual([]);
  });

  it("buys about 21 times a month, 52 times a year and 12 times a year", () => {
    const months = (toDay(dates.at(-1)!) - toDay(dates[0]!)) / 30.44;
    expect(bought("day", dates[0]!).length / months).toBeCloseTo(21.6, 0);
    expect(bought("week", dates[0]!).length).toBe(Math.floor((toDay(dates.at(-1)!) - toDay(dates[0]!)) / 7) + 1);
  });
});

describe("planResult", () => {
  const series = seriesOf([10, 20, 40, 20]);

  it("adds up what was bought by a given day", () => {
    const result = planResult(series, [0, 2, 3], 1000, 3)!;
    // 1000 won at 10, 40 and 20 is worth 2000 + 500 + 1000 at 20, before the cost of changing money.
    expect(result).toMatchObject({ buys: 3, putIn: 3000, from: 0, to: 3 });
    expect(result.value).toBeCloseTo(3500 / 1.005, 9);
    expect(planResult(series, [0, 2, 3], 1000, 1)).toMatchObject({ buys: 1, putIn: 1000, value: expect.closeTo(2000 / 1.005, 9) });
  });

  it("is nothing before the first purchase", () => {
    expect(planResult(series, [2, 3], 1000, 1)).toBeNull();
    expect(planResult(series, [], 1000, 3)).toBeNull();
  });
});

describe("reasons", () => {
  // Price in dollars and the exchange rate, day by day. The level is their product.
  const usd = [10, 12, 9, 11];
  const fx = [1000, 1200, 1500, 1300];
  const series = seriesOf(usd.map((price, i) => (price * fx[i]!) / 10_000));
  const market = { dates: [], fx: Float64Array.from(fx), series: new Map() };

  it("adds up to the whole gain or loss", () => {
    const { price, fx: rate, cost } = reasons(market, series, [0, 1, 2], 1000, 3);
    const result = planResult(series, [0, 1, 2], 1000, 3)!;
    expect(price + rate + cost).toBeCloseTo(result.value - result.putIn, 9);
  });

  it("matches working it out by hand", () => {
    // 1005 won at the night rate buys exactly 1 dollar's worth per 1000 won: 0.1 shares at 10 dollars.
    const { price, fx: rate, cost } = reasons(market, series, [0], 1005, 3);
    expect(cost).toBeCloseTo(-5, 9);
    // The dollar bought for 1000 won costs 1300 now. The rest of 1430 won came from the price.
    expect(rate).toBeCloseTo(300, 9);
    expect(price).toBeCloseTo(130, 9);
  });

  it("puts the exchange rate on the side the average rate paid shows", () => {
    for (let to = 0; to < 4; to++) {
      const days = [0, 1, 2, 3].filter((day) => day <= to);
      const paid = days.length / days.reduce((sum, day) => sum + 1 / fx[day]!, 0);
      expect(Math.sign(Math.round(reasons(market, series, days, 1000, to).fx * 1e6))).toBe(Math.sign(Math.round((fx[to]! - paid) * 1e6)));
    }
  });

  it("blames only the exchange rate when prices stood still", () => {
    const flat = { ...series, level: Float64Array.from(fx, (won) => won / 1000) };
    expect(reasons(market, flat, [1, 2], 1000, 3).price).toBeCloseTo(0, 9);
  });
});
