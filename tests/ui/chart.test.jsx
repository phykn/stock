import { expect, test } from "vitest";
import { render } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import ValueChart, { PriceSpark } from "../../src/ui/ValueChart.jsx";
import { makeTheme } from "../../src/ui/theme.js";
import { weekdays } from "../../src/data/fake.js";

test("그래프: 선 두 개와 눈금이 그려진다", () => {
  const dates = weekdays("2020-01-01", "2024-12-31");
  const invested = dates.map((_, i) => (i + 1) * 50_000);
  const value = invested.map((v, i) => v * (1 + i / dates.length));
  const { container } = render(
    <ThemeProvider theme={makeTheme("light")}>
      <ValueChart dates={dates} invested={invested} value={value} width={600} />
    </ThemeProvider>,
  );
  const lines = [...container.querySelectorAll("path")].filter((p) => (p.getAttribute("d") || "").length > 200);
  expect(lines.length).toBeGreaterThanOrEqual(2);
  const text = container.textContent;
  expect(text).toMatch(/202[0-4]/);
  expect(text).toMatch(/만|억/);
  expect(text).toContain("넣은 돈");
  expect(text).toContain("평가 금액");
  expect(text).not.toMatch(/NaN|undefined/);
});

test("작은 그래프도 그려진다", () => {
  const { container } = render(<PriceSpark prices={Array.from({ length: 500 }, (_, i) => 100 + Math.sin(i / 20) * 10)} color="#d32f2f" width={300} />);
  const d = [...container.querySelectorAll("path")].map((p) => p.getAttribute("d") || "");
  expect(d.some((v) => v.length > 200)).toBe(true);
  expect(d.join(" ")).not.toMatch(/NaN/);
});
