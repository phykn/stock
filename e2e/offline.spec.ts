import { readFileSync } from "node:fs";
import type { Server } from "node:http";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { extname, join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json" };

const installed = async (page: Page) => {
  await expect(page.locator(".pair")).toHaveCount(9);
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
};

test.use({ serviceWorkers: "allow" });

test.beforeEach(({ context }) => context.route("**/api/latest*", (route) => route.abort()));

/** What the app notices when someone leaves for another app or comes back. */
const turn = (page: Page, state: "hidden" | "visible") =>
  page.evaluate((state) => {
    Object.defineProperty(document, "visibilityState", { value: state, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
  }, state);

test("opens without a connection after the first visit", async ({ page, context }) => {
  await page.goto("/");
  await installed(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator(".pair")).toHaveCount(9);
  await expect(page.locator(".pair").first()).toContainText("만원");
});

test.describe("a new version", () => {
  let server: Server;
  let version = 1;

  test.beforeEach(async () => {
    server = createServer((request, response) => {
      const { pathname } = new URL(request.url!, "http://localhost");
      const file = pathname === "/" ? "/index.html" : pathname;
      try {
        const body = readFileSync(join("dist", file));
        response.writeHead(200, { "Content-Type": TYPES[extname(file)] ?? "application/octet-stream", "Cache-Control": "no-cache" });
        response.end(file === "/sw.js" ? `${body.toString()}\n// ${version}` : body);
      } catch {
        response.writeHead(404).end();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, "localhost", resolve));
  });

  test.afterEach(() => void server.close());

  const waiting = (page: Page) => page.evaluate(async () => (await navigator.serviceWorker.ready).waiting !== null);
  const mark = (page: Page) => page.evaluate(() => void Object.assign(window, { sameVisit: true }));
  const sameVisit = (page: Page) => page.evaluate(() => "sameVisit" in window);

  test("takes over once the app is put away, even on the very first visit", async ({ page }) => {
    await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/`);
    await installed(page);
    await mark(page);
    version++;
    await turn(page, "visible");
    await expect.poll(() => waiting(page)).toBe(true);
    expect(await sameVisit(page)).toBe(true);
    await turn(page, "hidden");
    await expect.poll(() => sameVisit(page).catch(() => true)).toBe(false);
    await expect(page.locator(".pair")).toHaveCount(9);
  });

  test("waits while someone is filling in the form", async ({ page }) => {
    await page.goto(`http://localhost:${(server.address() as AddressInfo).port}/#/mine/new/SPY`);
    await expect(page.getByLabel("시작한 날")).toBeVisible();
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
    await mark(page);
    version++;
    await turn(page, "visible");
    await expect.poll(() => waiting(page)).toBe(true);
    await turn(page, "hidden");
    await turn(page, "visible");
    expect(await sameVisit(page)).toBe(true);
    expect(await waiting(page)).toBe(true);
  });
});
