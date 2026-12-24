import type { Page } from "@playwright/test";

export const PLAN = { ticker: "SPY", amount: 10_000, every: "day", since: "2026-01-02" };

interface Start {
  screen?: string;
  years?: number;
  plans?: object[];
  /** Raw text saved under "settings" instead. */
  saved?: string;
}

/** Opens the app with these settings already on the phone and with prices that stay the same when the app gets new ones. */
export async function start(page: Page, { screen = "", years = 10, plans = [], saved }: Start = {}): Promise<void> {
  await page.route("**/api/latest*", (route) => route.abort());
  await page.route("**/data/market.json", (route) => route.fulfill({ path: "e2e/market.json" }));
  await page.addInitScript(
    (text) => {
      if (sessionStorage.getItem("started")) return;
      sessionStorage.setItem("started", "yes");
      localStorage.setItem("mwol:settings", text);
    },
    saved ?? JSON.stringify({ amount: 10_000, years, plans }),
  );
  await page.goto(`/#/${screen}`);
  await page.locator("main h1").waitFor();
}
