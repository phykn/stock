// Draws the app icons: one loser in the middle of a flower of winners.
//   node scripts/make-icons.mjs
// Overwrites public/icon*.
import { writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

/** Rings of dots around the middle, in units where the whole flower has a radius of 1. */
const RINGS = [
  { count: 6, distance: 0.43, radius: 0.165, turn: 0 },
  { count: 12, distance: 0.81, radius: 0.19, turn: Math.PI / 12 },
];

/**
 * @param {number} width share of the icon the flower takes
 * @param {number} corner radius of the background, in percent
 */
function draw(width, corner) {
  const scale = 50 * width;
  const dot = (/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ r, /** @type {string} */ fill) =>
    `<circle cx="${(50 + x * scale).toFixed(2)}" cy="${(50 + y * scale).toFixed(2)}" r="${(r * scale).toFixed(2)}" fill="${fill}"/>`;
  const petals = RINGS.flatMap(({ count, distance, radius, turn }) =>
    Array.from({ length: count }, (_, i) => {
      const angle = (2 * Math.PI * i) / count + turn;
      return dot(distance * Math.cos(angle), distance * Math.sin(angle), radius, "#f03e4d");
    }),
  );
  const middle = [dot(0, 0, 0.17, "#2f6bff"), dot(0, 0, 0.07, "#fff")];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="${corner}" fill="#fff"/>${[...petals, ...middle].join("")}</svg>\n`;
}

const save = (/** @type {string} */ name, /** @type {string | Buffer} */ data) => writeFileSync(new URL(`../public/${name}`, import.meta.url), data);

const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, width] of /** @type {const} */ ([
  ["icon-180.png", 180, 0.8],
  ["icon-192.png", 192, 0.8],
  ["icon-512.png", 512, 0.8],
  ["icon-maskable-512.png", 512, 0.66],
])) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body{margin:0}svg{display:block;width:100vw}</style>${draw(width, 0)}`);
  save(name, await page.screenshot());
}
await browser.close();
save("icon.svg", draw(0.94, 22));
