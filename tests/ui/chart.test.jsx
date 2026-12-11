import { expect, test } from "vitest";
import { render } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import ValueChart, { MiniValueChart } from "../../src/ui/ValueChart.jsx";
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
  // 한국 시간대(UTC+9)에서도 눈금 연도가 한 해 밀리지 않아요.
  expect(new Date(2024, 0, 1).getTimezoneOffset()).toBe(-540);
  const ticks = [...container.querySelectorAll(".MuiChartsAxis-directionX .MuiChartsAxis-tickLabel")].map((t) => t.textContent);
  expect(ticks.length).toBeGreaterThanOrEqual(2);
  expect(ticks).toContain("2024");
  expect(ticks).not.toContain("2019");
  for (const t of ticks) expect(t).toMatch(/^202[0-4]$/);
  expect(text).toMatch(/만|억/);
  // "넣은 돈" 선은 점선이에요(색만으로 구분하지 않게).
  const investedLine = container.querySelector('path[data-series-id="invested"]');
  expect(getComputedStyle(investedLine).strokeDasharray).toBe("6 4");
  expect(text).toContain("넣은 돈");
  expect(text).toContain("그때 가치");
  expect(text).not.toMatch(/NaN|undefined/);
});

test("범례를 숨길 수 있다(자세히 보기에서는 위의 두 금액이 범례 노릇을 해요)", () => {
  const dates = weekdays("2020-01-01", "2021-12-31");
  const invested = dates.map((_, i) => (i + 1) * 50_000);
  const { container } = render(
    <ThemeProvider theme={makeTheme("light")}>
      <ValueChart dates={dates} invested={invested} value={invested.map((v) => v * 0.9)} width={600} hideLegend />
    </ThemeProvider>,
  );
  expect(container.textContent).not.toContain("넣은 돈");
  expect(container.querySelector('path[data-series-id="value"]')).toBeTruthy();
});

test("1위 카드의 작은 그래프: 선 두 개, 눈금과 초점 없음", () => {
  const invested = Array.from({ length: 500 }, (_, i) => (i + 1) * 50_000);
  const value = invested.map((v, i) => v * (1 + Math.sin(i / 20) * 0.1));
  const { container } = render(
    <ThemeProvider theme={makeTheme("light")}>
      <MiniValueChart invested={invested} value={value} width={300} />
    </ThemeProvider>,
  );
  const d = [...container.querySelectorAll("path")].map((p) => p.getAttribute("d") || "");
  expect(d.filter((v) => v.length > 200).length).toBeGreaterThanOrEqual(2);
  expect(d.join(" ")).not.toMatch(/NaN/);
  expect(getComputedStyle(container.querySelector('path[data-series-id="invested"]')).strokeDasharray).toBe("6 4");
  expect(container.querySelectorAll(".MuiChartsAxis-tickLabel").length).toBe(0);
  // 카드 버튼 안에 들어가므로 따로 초점을 받는 곳이나 읽어 주는 영역이 생기면 안 돼요.
  expect(container.querySelector("[tabindex], [aria-live]")).toBeNull();
});
