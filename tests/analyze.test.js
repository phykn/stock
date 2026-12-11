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
  worstFloor: -0.5,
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
  // 가장 많이 불고, 언제 시작해도 손해가 없었으면 세 기준 모두 100점
  assert.deepEqual(r.items[0].points, { profit: 100, steady: 100, worst: 100 });
  assert.equal(r.items[0].score, 100);
  // 그대로인 종목: 불어난 게 없어 0점, 손해는 없어 나머지는 100점
  assert.deepEqual(r.items[1].points, { profit: 0, steady: 100, worst: 100 });
  assert.equal(r.items[1].score, 50);
  // 내리기만 한 종목: 불어난 점수와 시작 시점 점수는 0점, 가장 나빴던 경우는 -50%까지는 아니라 0점보다 높다
  assert.equal(r.items[2].points.profit, 0);
  assert.equal(r.items[2].points.steady, 0);
  assert.ok(r.items[2].points.worst > 0 && r.items[2].points.worst < 100);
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
});

test("한쪽 기록이 일찍 끝났으면 그 종목을 빼고 남은 종목으로 순위를 낸다", () => {
  const apart = analyze(
    market([steady("early", "2016-01-04", "2021-06-30", 0.0003), steady("late", "2020-01-02", "2026-12-10", 0.0003)]),
    SETTINGS,
  );
  assert.equal(apart.ok, true);
  assert.deepEqual(apart.items.map((it) => it.id), ["late"]);
  assert.deepEqual(apart.excluded.map((e) => [e.id, e.reason]), [["early", "stale"]]);
  assert.equal(apart.period.start, "2020-01-02");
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

test("더 못한 종목을 목록에 넣어도 다른 종목의 점수와 순서는 그대로다", () => {
  const a = steady("a", "2016-01-04", "2026-12-10", 0.0004);
  const b = steady("b", "2016-01-04", "2026-12-10", 0.0002);
  const worse = steady("worse", "2016-01-04", "2026-12-10", -0.0003);
  const two = analyze(market([a, b]), SETTINGS);
  const three = analyze(market([a, b, worse]), SETTINGS);
  const score = (r, id) => r.items.find((it) => it.id === id).score;
  assert.equal(score(two, "a"), score(three, "a"));
  assert.equal(score(two, "b"), score(three, "b"));
  assert.deepEqual(three.items.map((it) => it.id), ["a", "b", "worse"]);
});

test("가장 나빴던 경우 점수: 손해가 없으면 100점, worstFloor 이하면 0점", () => {
  // 3년 동안 가격이 5분의 1 아래로 떨어지는 종목
  const crash = steady("crash", "2016-01-04", "2026-12-10", -0.003);
  const up = steady("up", "2016-01-04", "2026-12-10", 0.0003);
  const r = analyze(market([crash, up]), SETTINGS);
  const item = (id) => r.items.find((it) => it.id === id);
  assert.ok(item("crash").windows.worst.ret < -0.5);
  assert.equal(item("crash").points.worst, 0);
  assert.equal(item("up").points.worst, 100);
});

test("기록이 일찍 끊긴 종목은 빼고, 남은 종목의 기간은 줄어들지 않는다", () => {
  const r = analyze(
    market([steady("alive", "2016-01-04", "2026-12-10", 0.0003), steady("gone", "2016-01-04", "2023-06-30", 0.0003)]),
    SETTINGS,
  );
  assert.deepEqual(r.items.map((it) => it.id), ["alive"]);
  assert.deepEqual(r.excluded.map((e) => [e.id, e.reason]), [["gone", "stale"]]);
  assert.equal(r.period.end, "2026-12-10");
});

test("빠진 날이 많은 종목은 빼고, 남은 종목은 날마다 산 것으로 계산한다", () => {
  const full = steady("full", "2016-01-04", "2026-12-10", 0.0003);
  const weekly = steady("weekly", "2016-01-04", "2026-12-10", 0.0003);
  const keep = weekly.dates.map((_, i) => i % 5 === 0 || i === weekly.dates.length - 1);
  weekly.closes = weekly.closes.filter((_, i) => keep[i]);
  weekly.dates = weekly.dates.filter((_, i) => keep[i]);
  const r = analyze(market([full, weekly]), SETTINGS);
  assert.deepEqual(r.excluded.map((e) => [e.id, e.reason]), [["weekly", "sparse"]]);
  assert.equal(r.period.days, full.dates.length);
});

test("환율 기록이 일찍 끝나면 오래된 환율로 이어 계산하지 않는다", () => {
  const m = market([steady("a", "2016-01-04", "2026-12-10", 0.0003)]);
  const cut = m.fx.dates.indexOf("2024-06-28") + 1;
  m.fx.dates = m.fx.dates.slice(0, cut);
  m.fx.values = m.fx.values.slice(0, cut);
  const r = analyze(m, SETTINGS);
  assert.equal(r.ok, true);
  assert.ok(r.period.end <= "2024-07-05", r.period.end);
});

test("잘못된 설정과 시세는 무엇이 문제인지 알려 준다", () => {
  const good = market([steady("a", "2016-01-04", "2026-12-10", 0.0003)]);
  assert.throws(() => analyze(good, { ...SETTINGS, weights: { profit: 1, steady: -1, worst: 1 } }), /weights\.steady/);
  assert.throws(() => analyze(good, { ...SETTINGS, weights: { profit: 0, steady: 0, worst: 0 } }), /합이 0보다/);
  assert.throws(() => analyze(good, { ...SETTINGS, dailyAmountKrw: 0 }), /dailyAmountKrw/);
  assert.throws(() => analyze(good, { ...SETTINGS, worstFloor: 0 }), /worstFloor/);
  const badId = market([{ ...steady("a", "2016-01-04", "2026-12-10", 0), id: "A B" }]);
  assert.throws(() => validateMarket(badId), /영문 소문자/);
  const badDate = market([{ id: "x", title: "x", dates: ["2020-02-30", "2020-03-02"], closes: [1, 2] }]);
  assert.throws(() => validateMarket(badDate), /실제 날짜가 아니에요/);
  assert.throws(() => validateMarket({ ...good, fx: { dates: [], values: [] } }), /환율 기록이 비어/);
});

test("minHistoryYears를 2보다 작게 적어도 2년으로 계산한다", () => {
  const r = analyze(
    market([steady("old", "2016-01-04", "2026-12-10", 0.0003), steady("new", "2025-06-02", "2026-12-10", 0.001)]),
    { ...SETTINGS, minHistoryYears: 1 },
  );
  assert.equal(r.ok, true);
  assert.equal(r.minHistoryYears, 2);
  assert.deepEqual(r.excluded.map((e) => [e.id, e.reason]), [["new", "short"]]);
});
