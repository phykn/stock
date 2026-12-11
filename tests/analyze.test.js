import test from "node:test";
import assert from "node:assert/strict";
import { analyze, validateMarket } from "../src/core/analyze.js";
import { dca } from "../src/core/dca.js";
import { weekdays } from "../src/data/fake.js";

const SETTINGS = {
  dailyAmountKrw: 50_000,
  minHistoryYears: 3,
  maxWindowYears: 3,
  weights: { profit: 0.5, steady: 0.25, worst: 0.25 },
  topCount: 3,
};

/** 하루에 rate만큼 꾸준히 변하는 가짜 종목 */
function steady(id, from, to, rate, first = 100) {
  const dates = weekdays(from, to);
  return { id, title: id, subtitle: "", dates, closes: dates.map((_, i) => first * (1 + rate) ** i) };
}

function market(series, fxValue = 1300) {
  const dates = weekdays("2015-01-01", "2026-12-10");
  return { source: { id: "test", isFake: true }, fx: { dates, values: dates.map(() => fxValue) }, series };
}

test("오르는 종목이 내리는 종목보다 위, 점수는 0~100", () => {
  const r = analyze(
    market([
      steady("down", "2016-01-04", "2026-12-10", -0.0002),
      steady("up", "2016-01-04", "2026-12-10", 0.0004),
      steady("flat", "2016-01-04", "2026-12-10", 0),
    ]),
    SETTINGS,
  );
  assert.equal(r.ok, true);
  assert.deepEqual(r.items.map((it) => it.id), ["up", "flat", "down"]);
  assert.deepEqual(r.items.map((it) => it.rank), [1, 2, 3]);
  for (const it of r.items) assert.ok(it.score >= 0 && it.score <= 100);
  assert.equal(r.items[0].score, 100);
  assert.equal(r.items[2].score, 0);
  assert.deepEqual(r.limitedBy, []);
  assert.equal(r.windowYears, 3);
  // 꾸준히 오르면 언제 시작해도 이익, 꾸준히 내리면 언제 시작해도 손해
  assert.equal(r.items[0].windows.okShare, 1);
  assert.equal(r.items[2].windows.okShare, 0);
  assert.equal(r.items[2].windows.lossCount, r.windowCount);
});

test("환율이 일정하면 원화 수익률은 달러 수익률과 같고, 전체 계산은 dca()와 같다", () => {
  const s = steady("up", "2016-01-04", "2026-12-10", 0.0003);
  const r = analyze(market([s], 1234), SETTINGS);
  const direct = dca(s.closes, 50_000);
  assert.ok(Math.abs(r.items[0].total.ret - direct.ret) < 1e-9);
  assert.equal(r.items[0].total.invested, 50_000 * s.dates.length);
  assert.equal(r.period.days, s.dates.length);
});

test("기록이 짧은 종목은 순위에서 빼고 따로 알려 준다", () => {
  const r = analyze(
    market([steady("old", "2016-01-04", "2026-12-10", 0.0003), steady("new", "2025-01-02", "2026-12-10", 0.001)]),
    SETTINGS,
  );
  assert.deepEqual(r.items.map((it) => it.id), ["old"]);
  assert.deepEqual(r.excluded.map((e) => e.id), ["new"]);
  assert.ok(r.excluded[0].years < 3);
  assert.equal(r.period.start, "2016-01-04");
});

test("늦게 시작한 종목이 있으면 겹치는 기간으로 비교한다", () => {
  const r = analyze(
    market([steady("old", "2016-01-04", "2026-12-10", 0.0003), steady("late", "2021-03-01", "2026-12-10", 0.0003)]),
    SETTINGS,
  );
  assert.equal(r.period.start, "2021-03-01");
  assert.deepEqual(r.limitedBy, ["late"]);
  assert.equal(r.windowYears, 2); // 겹치는 기간 약 5.8년의 절반 이하
  const [a, b] = r.items;
  assert.equal(a.total.invested, b.total.invested);
  assert.ok(Math.abs(a.total.ret - b.total.ret) < 1e-9); // 같은 기간, 같은 오름폭이면 결과도 같다
});

test("한 종목에 빠진 날이 있으면 모두 그날을 빼고 계산한다", () => {
  const a = steady("a", "2018-01-01", "2026-12-10", 0.0003);
  const b = steady("b", "2018-01-01", "2026-12-10", 0.0001);
  const cut = b.dates.indexOf("2020-06-15");
  b.dates.splice(cut, 1);
  b.closes.splice(cut, 1);
  const r = analyze(market([a, b]), SETTINGS);
  assert.equal(r.period.days, a.dates.length - 1);
  assert.ok(!r.dates.includes("2020-06-15"));
});

test("비교할 수 없으면 이유를 알려 준다", () => {
  const none = analyze(market([steady("new", "2025-01-02", "2026-12-10", 0.001)]), SETTINGS);
  assert.equal(none.ok, false);
  assert.equal(none.reason, "no-eligible");
  // 둘 다 기록은 길지만 겹치는 기간이 2년보다 짧은 경우
  const apart = analyze(
    market([steady("early", "2016-01-04", "2021-06-30", 0.0003), steady("late", "2020-01-02", "2026-12-10", 0.0003)]),
    SETTINGS,
  );
  assert.equal(apart.ok, false);
  assert.equal(apart.reason, "short-overlap");
});

test("모양이 잘못된 시세는 받지 않는다", () => {
  const good = market([steady("a", "2016-01-04", "2026-12-10", 0.0003)]);
  assert.doesNotThrow(() => validateMarket(good));
  const dup = market([steady("a", "2016-01-04", "2026-12-10", 0), steady("a", "2016-01-04", "2026-12-10", 0)]);
  assert.throws(() => validateMarket(dup), /id가 겹쳐요/);
  const unordered = market([{ id: "x", title: "x", dates: ["2020-01-02", "2020-01-01"], closes: [1, 2] }]);
  assert.throws(() => validateMarket(unordered), /오름차순/);
  const negative = market([{ id: "x", title: "x", dates: ["2020-01-01", "2020-01-02"], closes: [1, -2] }]);
  assert.throws(() => validateMarket(negative), /0보다 큰/);
});
