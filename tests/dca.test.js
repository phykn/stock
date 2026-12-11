import test from "node:test";
import assert from "node:assert/strict";
import { toKrwPrices, dca, dcaTimeline, monthStartIndexes, rollingWindows, yearsBetween } from "../src/core/dca.js";

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${a} ≉ ${b}`);

test("평균 매수가는 가격의 조화평균과 같다", () => {
  const prices = [100, 200, 50, 400, 125];
  const r = dca(prices, 50_000);
  const harmonic = prices.length / prices.reduce((s, p) => s + 1 / p, 0);
  near(r.avgCost, harmonic);
  near(r.ret, prices.at(-1) / harmonic - 1);
  assert.equal(r.invested, 250_000);
  near(r.value, r.shares * 125);
});

test("가격이 그대로면 수익률은 0, 금액을 바꿔도 수익률은 같다", () => {
  near(dca([300, 300, 300], 10_000).ret, 0);
  const prices = [10, 12, 9, 15];
  near(dca(prices, 1_000).ret, dca(prices, 77_000).ret);
});

test("구간을 정해 계산할 수 있고, 잘못된 값은 오류를 낸다", () => {
  const prices = [10, 20, 40, 80];
  const r = dca(prices, 100, 1, 2);
  assert.equal(r.buys, 2);
  near(r.shares, 100 / 20 + 100 / 40);
  near(r.value, r.shares * 40);
  assert.throws(() => dca([10, 0, 5], 100));
  assert.throws(() => dca([10, NaN], 100));
  assert.throws(() => dca([10], 0));
  assert.throws(() => dca([10, 20], 100, 1, 5));
});

test("원화 가격: 그날 환율이 없으면 직전 환율, 환율 시작 전 날짜는 버린다", () => {
  const series = { dates: ["2024-01-01", "2024-01-02", "2024-01-03", "2024-01-05"], closes: [10, 11, 12, 13] };
  const fx = { dates: ["2024-01-02", "2024-01-04"], values: [1000, 1100] };
  const krw = toKrwPrices(series, fx);
  assert.deepEqual(krw.dates, ["2024-01-02", "2024-01-03", "2024-01-05"]);
  assert.deepEqual(krw.prices, [11_000, 12_000, 14_300]);
});

test("누적 기록의 마지막 값은 전체 계산과 같다", () => {
  const prices = [100, 90, 120, 80, 150];
  const t = dcaTimeline(prices, 5_000);
  const r = dca(prices, 5_000);
  near(t.value.at(-1), r.value);
  assert.equal(t.invested.at(-1), r.invested);
  assert.equal(t.invested[0], 5_000);
  near(t.value[0], 5_000);
});

test("달의 첫 거래일 찾기: 달 중간에서 시작한 첫 달은 건너뛴다", () => {
  assert.deepEqual(monthStartIndexes(["2024-01-02", "2024-01-03", "2024-02-01", "2024-02-02", "2024-03-04"]), [0, 2, 4]);
  assert.deepEqual(monthStartIndexes(["2024-01-17", "2024-01-18", "2024-02-01", "2024-03-01"]), [2, 3]);
});

test("시작 달을 옮겨 가며 적립: 구간 끝은 다음 구간 시작 직전", () => {
  // 14개월, 달마다 거래일 2개. 1년 구간은 시작 달이 2개(13번째 달의 첫날이 있어야 구간이 끝남).
  const dates = [];
  const prices = [];
  for (let m = 0; m < 14; m++) {
    const y = 2023 + Math.floor(m / 12);
    const mm = String((m % 12) + 1).padStart(2, "0");
    dates.push(`${y}-${mm}-01`, `${y}-${mm}-15`);
    prices.push(100 + m, 100 + m);
  }
  const w = rollingWindows(dates, prices, 1_000, 1);
  assert.equal(w.length, 2);
  assert.equal(w[0].start, "2023-01-01");
  assert.equal(w[0].end, "2023-12-15");
  assert.equal(w[1].start, "2023-02-01");
  assert.equal(w[1].end, "2024-01-15");
  near(w[0].ret, dca(prices, 1_000, 0, 23).ret);
  assert.deepEqual(rollingWindows(dates.slice(0, 20), prices.slice(0, 20), 1_000, 1), []);
});

test("기간 길이", () => {
  near(yearsBetween("2020-01-01", "2021-01-01"), 366 / 365.25);
});

test("원화 가격: 환율이 7일 넘게 비어 있으면 그날은 버린다", () => {
  const series = { dates: ["2024-01-02", "2024-01-09", "2024-01-10", "2024-02-01"], closes: [10, 11, 12, 13] };
  const fx = { dates: ["2024-01-02"], values: [1000] };
  const krw = toKrwPrices(series, fx);
  assert.deepEqual(krw.dates, ["2024-01-02", "2024-01-09"]);
});
