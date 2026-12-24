import { afterEach, expect, it, vi } from "vitest";
import { fetchLatest, isValidFrom } from "../feed/latest.js";
import { decodeDates } from "../feed/pack.js";

const DAYS = ["2026-12-17", "2026-12-18", "2026-12-21", "2026-12-22", "2026-12-23"];
const at = (date: string, hour: number) => Date.parse(`${date}T${hour}:30:00Z`) / 1000;
/** During the session of the 23rd, New York time 12:30. */
const NOW = at("2026-12-23", 17) * 1000;

/** Answers like Yahoo does while the market is open: yesterday has no close yet, and is left out when it would come first. */
function yahoo(url: URL): object {
  const meta = { regularMarketPrice: 105, regularMarketTime: at("2026-12-23", 17), chartPreviousClose: 104, currentTradingPeriod: { regular: { start: at("2026-12-23", 14), end: at("2026-12-23", 21) } } };
  const from = url.searchParams.has("range") ? at("2026-12-23", 0) : Number(url.searchParams.get("period1"));
  let days = DAYS.filter((date) => at(date, 14) >= from);
  if (days[0] === "2026-12-22") days = days.slice(1);
  const close = days.map((date) => (date === "2026-12-22" ? null : 100 + DAYS.indexOf(date)));
  return { chart: { error: null, result: [{ meta, timestamp: days.map((date) => at(date, 14)), indicators: { quote: [{ close }] } }] } };
}

afterEach(() => vi.unstubAllGlobals());

it("gets the day a phone already has and nothing of the running session, while the market is open", async () => {
  vi.stubGlobal("fetch", async (input: string) => {
    const url = new URL(input);
    if (url.host.includes("yahoo")) return Response.json(yahoo(url));
    return Response.json({ rates: Object.fromEntries(DAYS.map((date) => [date, { KRW: 1300 }])) });
  });
  expect(decodeDates(await fetchLatest("2026-12-22", NOW))).toEqual(["2026-12-22"]);
  expect(decodeDates(await fetchLatest("2026-12-18", NOW))).toEqual(["2026-12-18", "2026-12-21", "2026-12-22"]);
});

it("accepts only real dates of the last few years", () => {
  expect(["2026-12-22", "2022-02-28"].map((from) => isValidFrom(from, NOW))).toEqual([true, true]);
  expect([null, "", "2026-13-01", "2026-02-30", "2026-12-25", "1999-01-04", "2026-12-22&x=1"].map((from) => isValidFrom(from, NOW))).toEqual(Array(7).fill(false));
});
