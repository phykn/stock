import test from "node:test";
import assert from "node:assert/strict";
import { formatKrw, formatKrwShort, formatWon, formatPct, formatDate, formatMonth, formatSpan, direction } from "../src/ui/format.js";
import { reasonFor } from "../src/ui/reason.js";
import { niceStep } from "../src/ui/chart.js";

test("금액", () => {
  assert.equal(formatKrw(9_500), "9,500원");
  assert.equal(formatKrw(50_000), "5만원");
  assert.equal(formatKrw(107_950_000), "1억 795만원");
  assert.equal(formatKrw(200_000_000), "2억원");
  assert.equal(formatKrw(199_996_000), "2억원");
  assert.equal(formatKrw(-23_456_000), "-2,346만원");
  assert.equal(formatKrw(1_234_567_890_000), "12,345억 6,789만원");
  assert.equal(formatWon(412_300.4), "412,300원");
  assert.equal(formatKrwShort(0), "0");
  assert.equal(formatKrwShort(50_000_000), "5,000만");
  assert.equal(formatKrwShort(150_000_000), "1.5억");
  assert.equal(formatKrwShort(200_000_000), "2억");
});

test("수익률", () => {
  assert.equal(formatPct(0.613), "+61%");
  assert.equal(formatPct(-0.032), "-3.2%");
  assert.equal(formatPct(0.05), "+5%");
  assert.equal(formatPct(0.0996), "+10%");
  assert.equal(formatPct(0), "0%");
  assert.equal(formatPct(-0.0001), "0%");
  assert.equal(direction(0.2), "up");
  assert.equal(direction(-0.2), "down");
  assert.equal(direction(0.0001), "flat");
});

test("날짜와 기간", () => {
  assert.equal(formatDate("2018-09-03"), "2018년 9월 3일");
  assert.equal(formatMonth("2026-12-10"), "2026년 12월");
  assert.equal(formatSpan(8.27), "8년 3개월");
  assert.equal(formatSpan(3), "3년");
  assert.equal(formatSpan(0.5), "6개월");
});

test("이유 한 줄", () => {
  const base = { total: { ret: 0.5 }, windows: { count: 10, lossCount: 2, worst: { ret: -0.1 } } };
  assert.match(reasonFor({ ...base, ranks: { profit: 1, steady: 3, worst: 2 } }, 5), /가장 많이 불었어요\(\+50%\)/);
  assert.match(reasonFor({ ...base, ranks: { profit: 2, steady: 1, worst: 3 } }, 5), /10번 중 8번/);
  assert.match(reasonFor({ ...base, ranks: { profit: 2, steady: 2, worst: 1 } }, 5), /손해가 가장 작았어요\(-10%\)/);
  assert.match(reasonFor({ ...base, ranks: { profit: 2, steady: 3, worst: 4 } }, 5), /5개 중 불어난 정도 2번째, 시작 시점 3번째, 나빴던 때 4번째/);
  assert.match(reasonFor({ ...base, ranks: { profit: 1, steady: 1, worst: 1 } }, 1), /비교할 다른 ETF가 없어요/);
});

test("그래프 눈금 간격", () => {
  assert.equal(niceStep(200_000_000), 50_000_000);
  assert.equal(niceStep(95_000_000), 20_000_000);
  assert.equal(niceStep(3_700), 1_000);
});
