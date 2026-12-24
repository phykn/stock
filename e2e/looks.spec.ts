import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { PLAN, start } from "./start.ts";

const SCREENS = [
  { name: "choosing", screen: "", years: 20 },
  { name: "amount sheet", screen: "~amount" },
  { name: "about sheet", screen: "~about" },
  { name: "install sheet", screen: "~install" },
  { name: "ETF", screen: "SPY" },
  { name: "ETF too young", screen: "SCHD", years: 20 },
  { name: "savings account", screen: "SAVINGS", years: 1 },
  { name: "nothing saved", screen: "mine" },
  { name: "one plan", screen: "mine", plans: [PLAN] },
  { name: "earlier falls", screen: "mine/~falls", plans: [PLAN] },
  { name: "hundred others", screen: "mine/~others", plans: [PLAN] },
  { name: "several plans", screen: "mine", plans: [PLAN, { ...PLAN, ticker: "SOXL" }] },
  { name: "leveraged plan", screen: "mine/1", plans: [PLAN, { ...PLAN, ticker: "SOXL" }] },
  { name: "choosing what to add", screen: "mine/new" },
  { name: "form", screen: "mine/edit/0", plans: [PLAN] },
];

/** Text cut off sideways, or anything that makes the page scroll sideways. */
const cutOff = (page: Page) =>
  page.evaluate(() => {
    const found: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth) found.push(`page is ${document.documentElement.scrollWidth}px wide`);
    for (const element of document.querySelectorAll("main *, dialog *, .dock *")) {
      if (element.closest("svg") || !element.textContent?.trim()) continue;
      const box = element.getBoundingClientRect();
      if (box.width && (box.right > innerWidth + 1 || box.left < -1)) found.push(`${element.tagName} "${element.textContent.trim().slice(0, 20)}"`);
    }
    return found;
  });

test.use({ contextOptions: { reducedMotion: "reduce" } });

for (const { name, ...options } of SCREENS) {
  test(`${name}: readable in light and dark, and with a screen reader`, async ({ page }) => {
    await start(page, options);
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => `${colorScheme} ${id}: ${nodes.map((node) => node.html.slice(0, 120)).join(" | ")}`)).toEqual([]);
    }
  });

  test(`${name}: nothing is cut off on a small phone or with large text`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await start(page, options);
    expect(await cutOff(page)).toEqual([]);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => void (document.documentElement.style.fontSize = "150%"));
    expect(await cutOff(page)).toEqual([]);
  });
}
