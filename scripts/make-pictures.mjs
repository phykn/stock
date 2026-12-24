// Takes the pictures for the README and for link previews from the built app.
//   npm run build && node scripts/make-pictures.mjs
// Overwrites .github/screens.png, .github/demo.gif and public/preview.png. Needs ffmpeg.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "@playwright/test";
import { preview } from "vite";

const PLAN = { ticker: "QQQ", amount: 10_000, every: "day", since: "2023-01-02" };
const PHONE = { width: 390, height: 844 };

mkdirSync(".github", { recursive: true });
const frames = mkdtempSync(join(tmpdir(), "frames-"));
const server = await preview({ preview: { port: 4329, strictPort: true } });
const browser = await chromium.launch();

/** Opens the app with the prices it was built with, so the same build gives the same pictures. */
async function open(/** @type {string} */ screen, years = 10, scale = 2) {
  const page = await browser.newPage({ viewport: PHONE, deviceScaleFactor: scale, reducedMotion: "reduce", serviceWorkers: "block" });
  await page.route("**/api/latest*", (route) => route.abort());
  await page.addInitScript((text) => localStorage.setItem("mwol:settings", text), JSON.stringify({ amount: 10_000, years, plans: [PLAN] }));
  await page.goto(`http://localhost:4329/#/${screen}`);
  await page.locator("main h1").waitFor();
  await page.evaluate(() => document.fonts.ready);
  return page;
}

const shots = [];
for (const screen of ["choose", "SPY", "mine"]) {
  const page = await open(screen === "choose" ? "" : screen);
  shots.push((await page.screenshot()).toString("base64"));
  await page.close();
}

/** Phones side by side on a plain ground, with `words` before them. */
async function compose(/** @type {string} */ path, /** @type {number} */ width, /** @type {number} */ height, /** @type {string[]} */ pictures, /** @type {number} */ phone, words = "") {
  const page = await open("", 10, path.startsWith("public") ? 1 : 2);
  await page.setViewportSize({ width, height });
  const font = await page.evaluate(() => getComputedStyle(document.body).fontFamily);
  await page.evaluate(
    ({ pictures, phone, words, font }) => {
      const body = document.body;
      body.replaceChildren();
      body.style.cssText = `margin:0;height:100vh;display:flex;align-items:center;justify-content:center;gap:36px;background:#f0f1f8;overflow:hidden;font-family:${font};color:#11131e`;
      if (words) {
        const text = document.createElement("div");
        text.style.cssText = "font-size:64px;font-weight:800;line-height:1.25;white-space:pre;margin-right:24px;letter-spacing:-0.02em";
        text.textContent = words;
        body.append(text);
      }
      for (const picture of pictures) {
        const image = document.createElement("img");
        image.src = `data:image/png;base64,${picture}`;
        image.style.cssText = `width:${phone}px;border-radius:${phone / 9}px;border:${phone / 40}px solid #11131e`;
        body.append(image);
      }
    },
    { pictures, phone, words, font },
  );
  await page.waitForFunction(() => [...document.images].every((image) => image.complete));
  await page.screenshot({ path });
  await page.close();
}
await compose(".github/screens.png", 1200, 820, shots, 340);
await compose("public/preview.png", 1200, 630, shots.slice(0, 2), 256, "매일 1만원씩\n10년 모았다면?");

let frame = 0;
const page = await open("", 1, 1.25);
/** Keeps what the page shows for so many tenths of a second. */
async function hold(/** @type {number} */ tenths) {
  const picture = join(frames, `${String(frame).padStart(3, "0")}.png`);
  await page.screenshot({ path: picture });
  frame++;
  for (let i = 1; i < tenths; i++) execFileSync("cp", [picture, join(frames, `${String(frame++).padStart(3, "0")}.png`)]);
}
const slider = page.getByRole("slider", { name: "모으는 기간" });
await hold(6);
await slider.focus();
await slider.evaluate((element) => (element.style.outline = "none"));
for (let years = 2; years <= 20; years++) {
  await page.keyboard.press("ArrowRight");
  await hold(years === 20 ? 10 : 2);
}
for (let years = 19; years >= 10; years--) {
  await page.keyboard.press("ArrowLeft");
  await hold(years === 10 ? 8 : 1);
}
await page.getByRole("button", { name: /^S&P 500/ }).click();
await page.waitForTimeout(500);
await hold(16);
await page.getByRole("button", { name: "가장 힘들 때" }).click();
await page.waitForTimeout(500);
await hold(16);
await browser.close();
await server.close();

const filter = "split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=none:diff_mode=rectangle";
execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", "10", "-i", join(frames, "%03d.png"), "-vf", filter, ".github/demo.gif"], { stdio: "inherit" });
rmSync(frames, { recursive: true });
process.exit();
