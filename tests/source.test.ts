import { describe, expect, it } from "vitest";
import { lacksPreviousClose, parseSavings, parseYahoo } from "../feed/source.js";

const at = (iso: string) => Date.parse(iso) / 1000;

function chart(days: [date: string, close: number | null][], quote: { price: number; time: string }, session: string) {
  return {
    chart: {
      error: null,
      result: [
        {
          meta: {
            regularMarketPrice: quote.price,
            regularMarketTime: at(quote.time),
            currentTradingPeriod: { regular: { start: at(`${session}T14:30:00Z`), end: at(`${session}T21:00:00Z`) } },
          },
          timestamp: days.map(([date]) => at(`${date}T14:30:00Z`)),
          events: { dividends: { a: { amount: 1.5, date: at("2026-12-18T14:30:00Z") } } },
          indicators: { quote: [{ close: days.map(([, close]) => close) }] },
        },
      ],
    },
  };
}

describe("parseYahoo", () => {
  it("fills the newest close from the quote when the market has closed but the bar is still empty", () => {
    const body = chart([["2026-12-21", 731], ["2026-12-22", null]], { price: 728.7, time: "2026-12-22T21:00:00Z" }, "2026-12-23");
    expect(parseYahoo(body, Date.parse("2026-12-23T11:00:00Z")).map((bar) => [bar.date, bar.close])).toEqual([
      ["2026-12-21", 731],
      ["2026-12-22", 728.7],
    ]);
  });

  it("leaves out today while the market is open, and keeps it after the bell", () => {
    const body = chart([["2026-12-21", 731], ["2026-12-22", 729]], { price: 729, time: "2026-12-22T16:00:00Z" }, "2026-12-22");
    expect(parseYahoo(body, Date.parse("2026-12-22T16:00:00Z")).at(-1)?.date).toBe("2026-12-21");
    expect(parseYahoo(body, Date.parse("2026-12-22T21:30:00Z")).at(-1)?.date).toBe("2026-12-22");
  });

  it("notices when yesterday's close is missing while the market is open, and fills it in", () => {
    const days: [string, number | null][] = [["2026-12-21", 731.48], ["2026-12-22", null], ["2026-12-23", 729.6]];
    const body = chart(days, { price: 729.63, time: "2026-12-23T16:55:00Z" }, "2026-12-23");
    expect(lacksPreviousClose(body)).toBe(true);
    expect(parseYahoo(body, Date.parse("2026-12-23T16:55:00Z"), 728.7).map((bar) => [bar.date, bar.close])).toEqual([
      ["2026-12-21", 731.48],
      ["2026-12-22", 728.7],
    ]);
    const complete = chart([days[0]!, ["2026-12-22", 728.7], days[2]!], { price: 729.63, time: "2026-12-23T16:55:00Z" }, "2026-12-23");
    expect(lacksPreviousClose(complete)).toBe(false);
  });

  it("skips an old day without a price instead of guessing", () => {
    const body = chart([["2026-12-17", 727], ["2026-12-18", null], ["2026-12-21", 731]], { price: 731, time: "2026-12-21T21:00:00Z" }, "2026-12-22");
    expect(parseYahoo(body, Date.parse("2026-12-22T01:00:00Z")).map((bar) => bar.date)).toEqual(["2026-12-17", "2026-12-21"]);
  });

  it("puts each dividend on its own day", () => {
    const body = chart([["2026-12-17", 727], ["2026-12-18", 731]], { price: 731, time: "2026-12-18T21:00:00Z" }, "2026-12-21");
    expect(parseYahoo(body, Date.parse("2026-12-19T01:00:00Z")).map((bar) => bar.dividend)).toEqual([0, 1.5]);
  });

  it("explains an unknown ticker", () => {
    expect(() => parseYahoo({ chart: { error: { description: "No data found" }, result: null } }, 0)).toThrow("No data found");
  });
});

describe("parseSavings", () => {
  const csv = "observation_date,RATE\n1998-12-01,7.90\n1999-01-01,6.90\n1999-02-01,6.50\n1999-03-01,6.40\n";

  it("starts at the month asked for", () => {
    expect(parseSavings(csv, "1999-01-04")).toEqual([6.9, 6.5, 6.4]);
  });

  it("refuses a missing month or value", () => {
    expect(() => parseSavings(csv.replace("1999-02-01,6.50\n", ""), "1999-01-04")).toThrow("bad savings rate");
    expect(() => parseSavings(csv.replace("6.50", ""), "1999-01-04")).toThrow("bad savings rate");
  });
});
