import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { PLAN, start } from "./start.ts";

test.use({ contextOptions: { reducedMotion: "reduce" } });

/** Right and left end of one ETF's two bars, and the line between them, in pixels from the left of the screen. */
const bars = (page: Page, name: string) =>
  page.getByRole("button", { name: new RegExp(`^${name}`) }).evaluate((row) => {
    const box = row.getBoundingClientRect();
    const [rest, down, up] = getComputedStyle(row.querySelector(".pair-bars")!).gridTemplateColumns.split(" ").map(parseFloat);
    return { low: box.left + rest!, zero: box.left + rest! + down!, high: box.left + rest! + down! + up!, end: box.right };
  });

test("shows every choice as two bars and follows the thumb on the slider", async ({ page }) => {
  await start(page);
  await expect(page.locator(".pair")).toHaveCount(9);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("10년");
  await expect(page.getByRole("button", { name: "S&P 500 10년 뒤 보통 4,720만원 최악일 때 −39%" })).toBeVisible();
  await expect(page.getByRole("button", { name: "은행 적금 10년 뒤 보통 2,797만원 최악일 때 0%" })).toBeVisible();
  const [stocks, savings] = [await bars(page, "S&P 500"), await bars(page, "은행 적금")];
  expect(stocks.zero).toBeCloseTo(savings.zero, 0);
  expect(savings.low).toBeCloseTo(savings.zero, 0);
  // Every halving is as long as every doubling: 39% down against 87% up.
  expect((stocks.high - stocks.zero) / (stocks.zero - stocks.low)).toBeCloseTo(Math.log2(1.872) / -Math.log2(0.61), 1);

  const slider = page.getByRole("slider", { name: "모으는 기간" });
  const box = (await slider.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 25);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 3, box.y + 25, { steps: 5 });
  await page.mouse.up();
  await expect(slider).toHaveAttribute("aria-valuetext", "20년");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("20년");
  await expect(page.getByRole("button", { name: /전 세계/ })).toContainText("18년까지");
  const longest = await bars(page, "반도체");
  expect(longest.high).toBeGreaterThan(longest.end - 25);
  expect(longest.high).toBeLessThanOrEqual(longest.end + 1);

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("20년");
});

test("opens an ETF, tells people's stories, and goes back with the back button", async ({ page }) => {
  await start(page);
  const title = page.getByRole("heading", { level: 1 });
  await page.getByRole("button", { name: /^S&P 500/ }).click();
  const story = page.locator(".story");
  await expect(title).toHaveText("97명 벌고 3명 잃었어요");
  await expect(page.locator(".people")).toHaveText("최악−15%보통+87%최고+193%");
  await expect(story.locator("figure")).toHaveText("넣은 돈 2,518만원4,720만원2007년 9월2017년 9월");

  await page.getByRole("button", { name: "최악" }).click();
  await expect(story).toContainText("1999년 3월2009년 3월");
  await expect(page.locator(".chart-became")).toHaveAttribute("data-lost", "true");

  await page.getByRole("button", { name: "가장 힘들 때" }).click();
  await expect(title).toHaveText("98명은 한때 잃었어요");
  await expect(page.locator(".people")).toContainText("최악−39%보통−14%");
  await expect(story).toContainText("1999년 3월2002년 7월");
  await page.getByRole("button", { name: "최고" }).click();
  await expect(page.locator(".chart-became")).not.toHaveAttribute("data-lost");
  await page.getByRole("button", { name: "10년 뒤" }).click();
  await expect(title).toHaveText("97명 벌고 3명 잃었어요");

  await page.goBack();
  await expect(page.locator(".pair")).toHaveCount(9);
});

test("warns about a record that is too short, and offers the years there are", async ({ page }) => {
  await start(page, { screen: "SCHD", years: 20 });
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("아직 20년이안 된 ETF예요");
  await page.getByRole("button", { name: "14년으로 보기" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("100명 모두 벌었어요");
  await expect(page.locator(".warning")).toHaveText(/^2008년 금융위기가 시작된 뒤 나왔어요/);
});

test.describe("while the flower is still opening", () => {
  test.use({ contextOptions: { reducedMotion: "no-preference" } });

  test("the new screen already answers a tap", async ({ page }) => {
    await start(page);
    await page.getByRole("button", { name: /^S&P 500/ }).click();
    const slider = page.locator(".etf + .dock .slider");
    const box = (await slider.boundingBox())!;
    await page.mouse.click(box.x + box.width - 3, box.y + 25);
    await expect(slider).toHaveAttribute("aria-valuetext", "20년");
  });
});

test("picks the person under the finger", async ({ page }) => {
  await start(page, { screen: "SPY" });
  const field = page.getByRole("slider", { name: "운 나쁜 사람부터 운 좋은 사람까지" });
  await field.click();
  await expect(field).toHaveAttribute("aria-valuenow", "1");
  await expect(field).toHaveAttribute("aria-valuetext", "최악, −15%");
  await expect(page.getByRole("button", { name: "최악" })).toHaveAttribute("aria-pressed", "true");
  await field.press("ArrowRight");
  await expect(field).toHaveAttribute("aria-valuetext", /^2번째, −/);
  await expect(page.locator(".chart-became")).toContainText(/−[\d.]+%$/);
});

test("changes the daily amount everywhere and remembers it", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "1만원", exact: true }).click();
  await page.getByRole("button", { name: "3만원", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("매일 3만원씩10년");

  await page.getByRole("button", { name: "3만원", exact: true }).click();
  await page.getByLabel("매일 모으는 금액").fill("12345");
  await page.getByRole("button", { name: "12,345원으로 보기" }).click();
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("매일 12,345원씩");
});

test("closes a sheet with the back button, Escape and a tap outside", async ({ page }) => {
  await start(page);
  const help = page.getByRole("button", { name: "어떻게 계산했나요?" });
  const sheet = page.getByRole("dialog");
  await help.click();
  await sheet.getByText("보통은 누구예요?").click();
  await expect(sheet).toContainText("10년 모은 4,524명");
  await page.goBack();
  await expect(sheet).toBeHidden();
  await help.click();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await help.click();
  await expect(sheet).toBeVisible();
  // Sooner than this it would count as the second half of a double tap.
  await page.waitForTimeout(400);
  await page.mouse.click(100, 20);
  await expect(sheet).toBeHidden();
  await expect(page.locator(".pair")).toHaveCount(9);
});

test("saves what someone collects, explains the loss, and lets them change or remove it", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "내 모으기" }).click();
  await page.getByRole("button", { name: "내 것 적기" }).click();
  await page.getByRole("button", { name: /^S&P 500/ }).click();
  await page.getByLabel("시작한 날").fill("2026-01-02");
  await expect(page.locator(".preview")).toHaveText("245만원 → 231만원 (−5.9%)");
  await page.getByRole("button", { name: "저장" }).click();

  await expect(page.getByRole("heading", { level: 1 })).toContainText("−14만원");
  await expect(page.locator(".rate")).toHaveText("1달러 1,428원 → 1,339원");
  // Rounded one by one the three would add up to −15만원.
  await expect(page.locator(".reasons")).toHaveText("가격+2만원환율−15만원비용−1만원");
  await page.getByRole("button", { name: "최고보다 −16%, 전에도 6번" }).click();
  const sheet = page.getByRole("dialog");
  await expect(sheet).toContainText("2026년 7월보다 16% 떨어졌어요");
  await expect(sheet).toContainText("전에도 6번, 되찾는 데 5개월~10년");
  await sheet.getByRole("button", { name: "닫기" }).click();
  await page.getByRole("button", { name: /^옛날 100명 중 91등/ }).click();
  await expect(sheet.locator(".me")).toHaveText("나");
  await expect(sheet).toContainText("명이 마이너스였어요");
  await sheet.getByRole("button", { name: "3년 더" }).click();
  await expect(sheet.locator(".lead")).toContainText("3년 더 모으니");
  await expect(sheet.locator(".me")).toHaveCount(0);
  await page.goBack();
  await expect(sheet).toBeHidden();

  await page.getByRole("button", { name: "고치기" }).click();
  await page.getByRole("button", { name: "매달", exact: true }).click();
  await page.getByRole("button", { name: "아니요, 잘못 적었어요" }).click();
  await expect(page.locator(".bar")).toContainText("S&P 500매달 1만원");

  await page.getByRole("button", { name: "고치기" }).click();
  await page.getByRole("button", { name: "지우기" }).click();
  await expect(page.getByRole("button", { name: "내 것 적기" })).toBeVisible();
  await page.getByRole("button", { name: "되돌리기" }).click();
  await expect(page.locator(".bar")).toContainText("S&P 500매달 1만원");
  await page.goBack();
  await expect(page.locator(".pair")).toHaveCount(9);
});

test("keeps what was bought before the amount changed", async ({ page }) => {
  await start(page, { screen: "mine", plans: [PLAN] });
  await page.getByRole("button", { name: "고치기" }).click();
  await page.getByRole("button", { name: "3만원", exact: true }).click();
  await expect(page.locator("form")).toContainText("그 전에는 S&P 500을 매일 1만원씩 모았나요?");
  await page.getByRole("button", { name: "네, 오늘부터 바꿨어요" }).click();
  await expect(page.locator(".chart-area")).toHaveText("넣은 돈 245만원231만원");
  await expect(page.locator(".plan")).toHaveCount(2);
  await expect(page.locator(".plan").last()).toContainText("매일 3만원첫 구매 전");

  await page.locator(".plan").first().click();
  await page.getByRole("button", { name: "고치기" }).click();
  await page.getByLabel("마지막으로 산 날").fill("2026-05-20");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.locator(".bar")).toContainText("S&P 500매일 1만원, 2026년 5월까지");
  await expect(page.locator(".chart-area")).toContainText("넣은 돈 960,000원");
  await expect(page.getByRole("button", { name: /^옛날 100명 중/ })).toHaveCount(0);
});

test("takes down a plan that has already stopped", async ({ page }) => {
  await start(page, { screen: "mine/new/QQQ" });
  await page.getByRole("button", { name: "지금은 안 모아요" }).click();
  await page.getByLabel("마지막으로 산 날").fill("2025-01-01");
  await expect(page.getByRole("button", { name: "저장" })).toBeDisabled();
  await page.getByRole("button", { name: "지금도 모아요" }).click();
  await expect(page.getByLabel("마지막으로 산 날")).toHaveCount(0);
  await expect(page.locator(".preview")).toContainText("252만원 →");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.locator(".bar")).toContainText("나스닥 100매일 1만원");
});

test("adds up several plans and opens each one", async ({ page }) => {
  await start(page, { screen: "mine", plans: [PLAN, { ...PLAN, ticker: "SOXL", every: "month", amount: 300_000 }] });
  await expect(page.locator(".plan")).toHaveCount(2);
  await page.getByRole("button", { name: /반도체 3배/ }).click();
  await expect(page.getByRole("heading", { name: /^3배는 100만원이 [\d,]+원이 될 수도 있어요$/ })).toBeVisible();
  await page.getByRole("button", { name: "뒤로" }).click();
  await expect(page.locator(".plan")).toHaveCount(2);
});

test("answers questions with numbers from the same history", async ({ page }) => {
  await start(page, { screen: "SPY" });
  await page.getByText("매일? 매주? 매달?").click();
  await expect(page.locator("details[open]").first()).toContainText("거의 같아요. 차이는 보통 0.5%도 안 돼요.");
  await page.getByText("몇 년이면 안 잃었나요?").click();
  await expect(page.locator("details[open]").first()).toContainText("1999년부터는 11년이요.");
});

test("shows no loss to someone who begins today", async ({ page }) => {
  await start(page, { screen: "SPY" });
  await page.getByRole("button", { name: "내 것 적기" }).click();
  await expect(page.getByRole("button", { name: "오늘" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("아직 첫 구매전이에요");
  await expect(page.locator(".tile")).toHaveCount(0);
});

test("opens a shared link on its own number of years", async ({ page }) => {
  await start(page, { screen: "SOXX/15" });
  await expect(page.getByRole("button", { name: "15년 뒤" })).toBeVisible();
  await expect(page).toHaveURL(/#\/SOXX$/);
});

test("survives damaged settings and unknown addresses", async ({ page }) => {
  await start(page, { screen: "nowhere/%E0%A4%A", saved: '{"amount":-5,"years":"x","plans":[{"ticker":"NOPE"},{"ticker":"SPY","amount":5000,"every":"day","since":"2026-02-02"}]}' });
  await expect(page.locator(".pair")).toHaveCount(9);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("매일 1만원씩10년");
  await page.getByRole("button", { name: "내 모으기" }).click();
  await expect(page.locator(".bar")).toContainText("S&P 500매일 5,000원");
});

test("says so when nothing can be loaded, and tries again", async ({ page }) => {
  let broken = true;
  await page.route("**/data/market.json", (route) => (broken ? route.abort() : route.continue()));
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "시세를 불러오지 못했어요" })).toBeVisible();
  broken = false;
  await page.getByRole("button", { name: "다시 불러오기" }).click();
  await expect(page.locator(".pair")).toHaveCount(9);
});

test("opens on the person's own plans when there are any", async ({ page }) => {
  await start(page, { plans: [PLAN] });
  await expect(page.locator(".pair")).toHaveCount(9);
  await page.goto("/");
  await expect(page.locator(".bar")).toContainText("S&P 500매일 1만원");
  await page.getByRole("button", { name: "고르기" }).click();
  await expect(page.locator(".pair")).toHaveCount(9);
});

test("takes what was written down along to an iPhone's home screen", async ({ page, browser }, { project }) => {
  await start(page, { screen: "mine", plans: [PLAN] });
  // With a manifest, Safari would use the address in there.
  await expect(page.locator("link[rel=manifest]")).toHaveCount(project.name === "iphone" ? 0 : 1);
  test.skip(project.name !== "iphone", "elsewhere the installed app reads the browser's own storage");
  await page.getByRole("button", { name: "홈 화면에 추가" }).click();
  await expect(page.getByRole("dialog")).toContainText("공유");
  await page.getByRole("button", { name: "닫기" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const address = page.url();
  // Other screens are what people send to each other.
  await page.getByRole("button", { name: "고르기" }).click();
  await expect(page).toHaveURL(/#\/$/);

  const friend = await (await browser.newContext()).newPage();
  await friend.route("**/api/latest*", (route) => route.abort());
  await friend.goto(address);
  await expect(friend.getByRole("button", { name: "내 것 적기" })).toBeVisible();
  await expect(friend).toHaveURL(/#\/mine$/);

  const app = await (await browser.newContext()).newPage();
  await app.addInitScript(() => Object.defineProperty(navigator, "standalone", { value: true }));
  await app.route("**/api/latest*", (route) => route.abort());
  await app.goto(address);
  await expect(app.locator(".bar")).toContainText("S&P 500매일 1만원");
  await app.getByRole("button", { name: "고치기" }).click();
  await app.getByRole("button", { name: "지우기" }).click();
  await expect(app.getByRole("button", { name: "내 것 적기" })).toBeVisible();

  // The home screen opens the same address every time.
  await app.goto("about:blank");
  await app.goto(address);
  await expect(app.locator(".pair")).toHaveCount(9);
});

test("a second window does not erase what the first one saved", async ({ page, context }) => {
  await start(page);
  const other = await context.newPage();
  await other.route("**/api/latest*", (route) => route.abort());
  await other.goto("/#/mine/new/QQQ");
  await other.getByRole("button", { name: "저장" }).click();
  await expect(other.locator(".bar")).toContainText("나스닥 100");

  await page.getByRole("slider", { name: "모으는 기간" }).press("ArrowRight");
  await page.getByRole("button", { name: "내 모으기" }).click();
  await expect(page.locator(".bar")).toContainText("나스닥 100매일 1만원");
  await page.reload();
  await expect(page.locator(".bar")).toContainText("나스닥 100매일 1만원");
});

const savedPlans = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem("mwol:settings")!) as { plans: { ticker: string; since: string; until?: string }[] }).plans);

test("an open form changes its own plan, whatever happens to the list meanwhile", async ({ page }) => {
  await start(page, { screen: "mine", plans: [PLAN, { ...PLAN, ticker: "QQQ" }, { ...PLAN, ticker: "GLD" }] });
  await page.locator(".plan").first().click();
  await page.getByRole("button", { name: "고치기" }).click();
  await page.getByRole("button", { name: "지우기" }).click();
  await page.locator(".plan").first().click();
  await page.getByRole("button", { name: "고치기" }).click();
  await page.getByRole("button", { name: "되돌리기" }).click();
  await page.getByLabel("시작한 날").fill("2026-02-02");
  await page.getByRole("button", { name: "저장" }).click();
  await expect.poll(async () => (await savedPlans(page)).map(({ ticker, since }) => `${ticker} ${since}`)).toEqual(["SPY 2026-01-02", "QQQ 2026-02-02", "GLD 2026-01-02"]);
});

test("a plan changed in two windows stays one plan", async ({ page, context }) => {
  await start(page, { screen: "mine/edit/0", plans: [{ ...PLAN, id: "a" }] });
  const other = await context.newPage();
  await start(other, { screen: "mine/edit/0", plans: [{ ...PLAN, id: "a" }] });
  await other.getByLabel("시작한 날").fill("2026-02-02");
  await other.getByRole("button", { name: "저장" }).click();
  await expect.poll(async () => (await savedPlans(page))[0]!.since).toBe("2026-02-02");
  await page.getByLabel("시작한 날").fill("2026-03-02");
  await page.getByRole("button", { name: "저장" }).click();
  await expect.poll(async () => (await savedPlans(page)).map(({ since }) => since)).toEqual(["2026-03-02"]);
});

test("begins today even when the newest prices are months old", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2027-03-10T12:00:00+09:00"));
  await start(page, { screen: "mine/new/SPY/today" });
  await expect(page.getByLabel("시작한 날")).toHaveValue("2027-03-10");
  await expect(page.getByRole("button", { name: "저장" })).toBeEnabled();
});

test("the phone's back button leads from the list to the unsaved form", async ({ page }) => {
  await start(page, { screen: "mine/edit/0", plans: [PLAN] });
  await page.getByRole("button", { name: "매달" }).click();
  await page.getByRole("button", { name: "바꾸기" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("무엇을 모으나요?");
  await page.goBack();
  await expect(page.getByRole("button", { name: "매달" })).toHaveAttribute("aria-pressed", "true");
});

test("the slider keeps the focus where the record is too short", async ({ page }) => {
  await start(page, { screen: "SCHD", years: 14 });
  await page.getByRole("slider", { name: "모으는 기간" }).focus();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("slider", { name: "모으는 기간" })).toHaveAttribute("aria-valuenow", "16");
});

test("undo brings back everything removed in a row", async ({ page }) => {
  await start(page, { screen: "mine", plans: [PLAN, { ...PLAN, ticker: "QQQ" }, { ...PLAN, ticker: "GLD" }] });
  for (const left of [2, 1]) {
    await page.locator(".plan").first().click();
    await page.getByRole("button", { name: "고치기" }).click();
    await page.getByRole("button", { name: "지우기" }).click();
    await expect.poll(async () => (await savedPlans(page)).length).toBe(left);
    if (left === 2) await expect(page.locator(".plan")).toHaveCount(2);
  }
  await page.getByRole("button", { name: "되돌리기" }).click();
  expect((await savedPlans(page)).map(({ ticker }) => ticker)).toEqual(["SPY", "QQQ", "GLD"]);
});

test("asks for the last day instead of saving a plan without one", async ({ page }) => {
  await start(page, { screen: "mine/edit/0", plans: [PLAN] });
  await page.getByRole("button", { name: "지금은 안 모아요" }).click();
  await page.getByLabel("마지막으로 산 날").fill("");
  await page.getByRole("button", { name: "3만원", exact: true }).click();
  await expect(page.locator(".preview")).toHaveText("날짜를 확인해 주세요");
  await expect(page.getByRole("button", { name: "저장" })).toBeDisabled();
  await page.getByRole("button", { name: "바꾸기" }).click();
  await page.getByRole("button", { name: "뒤로" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  await expect(page.getByLabel("한 번에 사는 금액")).toHaveValue("30,000");
  await page.getByRole("button", { name: "뒤로" }).click();
  await expect(page).toHaveURL(/#\/mine(\?|$)/);
});

test("a double tap in a sheet does not press what lies under it", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "1만원", exact: true }).click();
  const box = (await page.getByRole("button", { name: "3만원", exact: true }).boundingBox())!;
  await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("매일 3만원씩");
  await expect(page).toHaveURL(/#\/$/);

  // One that opens a sheet leaves it open.
  await page.getByRole("button", { name: "어떻게 계산했나요?" }).dblclick();
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("scrolling that begins on a slider changes nothing", async ({ page }) => {
  await start(page);
  const slider = page.getByRole("slider", { name: "모으는 기간" });
  const box = (await slider.boundingBox())!;
  await page.mouse.move(box.x + 20, box.y + 25);
  await page.mouse.down();
  await page.mouse.move(box.x + 26, box.y - 80, { steps: 6 });
  await page.mouse.move(box.x + 200, box.y - 80, { steps: 6 });
  await page.mouse.up();
  await expect(slider).toHaveAttribute("aria-valuetext", "10년");
});

test("goes from the form back to the list, and starts each at its top", async ({ page }) => {
  await start(page, { screen: "mine/new" });
  await page.getByRole("button", { name: /^미국 장기 국채/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("미국 장기 국채");
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.goBack();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("무엇을 모으나요?");
});

test("says so when the browser refuses to save", async ({ page }) => {
  await start(page, { screen: "mine/new/SPY" });
  await page.evaluate(() => {
    Storage.prototype.setItem = () => {
      throw new Error("full");
    };
  });
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByRole("status")).toContainText("저장할 수 없어요");
  await expect(page.locator(".bar")).toContainText("S&P 500");
});

test("says so when a screen cannot be drawn", async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => {
      throw new Error("no canvas");
    };
  });
  await page.goto("/#/SPY");
  await expect(page.getByRole("heading", { name: "화면을 보여 주지 못했어요" })).toBeVisible();
});
