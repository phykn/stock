import test from "node:test";
import assert from "node:assert/strict";
import { analyze, validateMarket } from "../src/core/analyze.js";
import { dca, rollingWindows } from "../src/core/dca.js";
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

/** 구간마다 하루 변화율이 다른 종목: parts = [[끝 날짜, 하루 변화율], ...] */
function path(id, from, to, parts, first = 100) {
  const dates = weekdays(from, to);
  const closes = [];
  let price = first;
  let k = 0;
  for (const d of dates) {
    while (k < parts.length - 1 && d > parts[k][0]) k++;
    closes.push(price);
    price *= 1 + parts[k][1];
  }
  return { id, title: id, subtitle: "", dates, closes };
}

test("순위는 수익률이 아니라 종합 점수 순서: 더 많이 불었어도 중간에 크게 잃었으면 아래로 갈 수 있다", () => {
  const calm = steady("calm", "2016-01-04", "2026-12-10", 0.0003);
  // 오랫동안 내리다가 마지막 1년 반에 크게 오른 종목
  const wild = path("wild", "2016-01-04", "2026-12-10", [["2025-06-30", -0.0004], ["2026-12-10", 0.003]]);
  const r = analyze(market([calm, wild]), SETTINGS);
  const item = (id) => r.items.find((it) => it.id === id);
  assert.ok(item("wild").total.ret > item("calm").total.ret);
  assert.deepEqual(r.items.map((it) => it.id), ["calm", "wild"]);
  assert.ok(item("wild").windows.lossCount > 0);
  // 가장 나빴던 구간은 정말 가장 나쁜 구간이다
  const rets = rollingWindows(r.dates, item("wild").prices, 50_000, r.windowYears).map((w) => w.ret);
  assert.equal(item("wild").windows.worst.ret, Math.min(...rets));
  assert.ok(Math.max(...rets) > Math.min(...rets));
  // 비중을 수익률에만 주면 순서가 뒤집힌다
  const byProfit = analyze(market([calm, wild]), { ...SETTINGS, weights: { profit: 1, steady: 0, worst: 0 } });
  assert.deepEqual(byProfit.items.map((it) => it.id), ["wild", "calm"]);
  // 종합 점수 = 세 점수를 비중대로 합친 값(비중의 합이 1이 아니어도)
  const w = { profit: 2, steady: 1, worst: 3 };
  const mixed = analyze(market([calm, wild]), { ...SETTINGS, weights: w });
  for (const it of mixed.items) {
    const want = (it.points.profit * 2 + it.points.steady * 1 + it.points.worst * 3) / 6;
    assert.ok(Math.abs(it.score - want) < 1e-9);
  }
});

test("분할이 반영되지 않은 것처럼 하루에 값이 확 바뀐 종목은 뺀다", () => {
  const ok = steady("ok", "2016-01-04", "2026-12-10", 0.0003);
  const split = steady("split", "2016-01-04", "2026-12-10", 0.0003);
  const at = split.dates.indexOf("2024-10-10");
  split.closes = split.closes.map((c, i) => (i >= at ? c / 3 : c));
  const r = analyze(market([ok, split]), SETTINGS);
  assert.deepEqual(r.items.map((it) => it.id), ["ok"]);
  assert.deepEqual(r.excluded.map((e) => [e.id, e.reason]), [["split", "suspect"]]);
});

test("환율 기록 때문에 기간이 줄면 결과에 적어 준다", () => {
  const m = market([steady("a", "2016-01-04", "2026-12-10", 0.0003), steady("b", "2016-01-04", "2026-12-10", 0.0001)]);
  assert.equal(analyze(m, SETTINGS).fxLimited, null);
  const from = m.fx.dates.indexOf("2021-01-04");
  m.fx.dates = m.fx.dates.slice(from);
  m.fx.values = m.fx.values.slice(from);
  const r = analyze(m, SETTINGS);
  assert.equal(r.ok, true);
  assert.equal(r.period.start, "2021-01-04");
  assert.deepEqual(r.excluded, []); // 가격 기록은 길어서 "짧은 종목"으로 빠지지 않는다
  assert.equal(r.fxLimited.start, "2021-01-04");
  assert.equal(r.fxLimited.droppedDays, weekdays("2016-01-04", "2021-01-01").length);
  // 환율이 2년도 안 되면 종목 탓으로 돌리지 않고 환율 때문이라고 알려 준다
  const tiny = market([steady("a", "2016-01-04", "2026-12-10", 0.0003)]);
  const cut = tiny.fx.dates.indexOf("2025-06-02");
  tiny.fx.dates = tiny.fx.dates.slice(cut);
  tiny.fx.values = tiny.fx.values.slice(cut);
  const none = analyze(tiny, SETTINGS);
  assert.equal(none.ok, false);
  assert.equal(none.reason, "short-overlap");
  assert.ok(none.fxLimited.droppedDays > 0);
  assert.deepEqual(none.excluded, []);
});

test("끊긴 기록과 빠진 날은 대부분의 종목을 기준으로 판단한다", () => {
  // 하나만 최신이고 나머지가 2주쯤 일찍 끝난 경우: 나머지를 다 빼지 않는다
  const fresh = steady("fresh", "2016-01-04", "2026-12-10", 0.0003);
  const others = ["a", "b", "c"].map((id) => steady(id, "2016-01-04", "2026-11-25", 0.0002));
  const r = analyze(market([fresh, ...others]), SETTINGS);
  assert.equal(r.items.length, 4);
  assert.equal(r.period.end, "2026-11-25");
  // 하나만 주말까지 매일 기록이 있는 경우: 평일만 있는 나머지를 "빠진 날이 많다"고 빼지 않는다
  const everyDay = steady("everyday", "2016-01-04", "2026-12-10", 0.0002);
  const all = [];
  for (let t = Date.UTC(2016, 0, 4); t <= Date.UTC(2026, 11, 10); t += 86_400_000) all.push(new Date(t).toISOString().slice(0, 10));
  everyDay.dates = all;
  everyDay.closes = all.map((_, i) => 100 * 1.0002 ** i);
  const r2 = analyze(market([everyDay, ...["a", "b", "c"].map((id) => steady(id, "2016-01-04", "2026-12-10", 0.0002))]), SETTINGS);
  assert.equal(r2.items.length, 4);
  assert.deepEqual(r2.excluded, []);
});

test("겹치는 날 중 일부 종목만 거래된 날 수를 알려 준다", () => {
  const a = steady("a", "2018-01-01", "2026-12-10", 0.0003);
  const b = steady("b", "2018-01-01", "2026-12-10", 0.0001);
  for (const day of ["2020-06-15", "2021-03-03"]) {
    const cut = b.dates.indexOf(day);
    b.dates.splice(cut, 1);
    b.closes.splice(cut, 1);
  }
  assert.equal(analyze(market([a, b]), SETTINGS).period.skippedDays, 2);
});

test("숫자가 아닌 설정은 받지 않고, 가짜 표시가 빠진 시세는 가짜로 다룬다", () => {
  const good = market([steady("a", "2016-01-04", "2026-12-10", 0.0003)]);
  assert.throws(() => analyze(good, { ...SETTINGS, maxWindowYears: undefined }), /maxWindowYears/);
  assert.throws(() => analyze(good, { ...SETTINGS, minHistoryYears: NaN }), /minHistoryYears/);
  assert.throws(() => analyze(good, { ...SETTINGS, dailyAmountKrw: Infinity }), /dailyAmountKrw/);
  assert.throws(() => analyze(good, { ...SETTINGS, worstFloor: -Infinity }), /worstFloor/);
  assert.equal(analyze({ ...good, source: undefined }, SETTINGS).source.isFake, true);
  assert.equal(analyze({ ...good, source: { id: "x" } }, SETTINGS).source.isFake, true);
  assert.equal(analyze({ ...good, source: { id: "api", isFake: false } }, SETTINGS).source.isFake, false);
});

test("손해가 없었던 종목끼리는 가장 나빴던 경우의 등수가 같다", () => {
  const r = analyze(market([steady("a", "2016-01-04", "2026-12-10", 0.0004), steady("b", "2016-01-04", "2026-12-10", 0.0002)]), SETTINGS);
  assert.deepEqual(r.items.map((it) => it.ranks.worst), [1, 1]);
  assert.deepEqual(r.items.map((it) => it.points.worst), [100, 100]);
});

test("2대1 분할이 반영되지 않은 종목은 그날 시세가 올랐어도 뺀다", () => {
  const ok = steady("ok", "2016-01-04", "2026-12-10", 0.0003);
  const split = steady("split", "2016-01-04", "2026-12-10", 0.0003);
  const at = split.dates.indexOf("2024-10-10");
  // 분할한 날 시세가 8% 올라서 전날의 0.54배가 된 경우
  split.closes = split.closes.map((c, i) => (i >= at ? (c / 2) * 1.08 : c));
  const r = analyze(market([ok, split]), SETTINGS);
  assert.deepEqual(r.excluded.map((e) => [e.id, e.reason]), [["split", "suspect"]]);
  // 하루에 30% 떨어진 것만으로는 빼지 않아요.
  const crash = steady("crash", "2016-01-04", "2026-12-10", 0.0003);
  crash.closes = crash.closes.map((c, i) => (i >= at ? c * 0.7 : c));
  assert.deepEqual(analyze(market([ok, crash]), SETTINGS).excluded, []);
});

test("모두 조금씩만 분 기간에는 작은 수익률 차이가 큰 점수 차이로 부풀지 않는다", () => {
  const a = steady("a", "2016-01-04", "2026-12-10", 0.00002);
  const b = steady("b", "2016-01-04", "2026-12-10", 0.00001);
  const r = analyze(market([a, b]), SETTINGS);
  const [first, second] = r.items;
  assert.equal(first.id, "a");
  assert.ok(first.total.ret < 0.2);
  // 100점 기준은 가장 많이 분 ETF의 수익률이지만, 20%보다 작으면 20%를 써요.
  assert.equal(r.profitScale, 0.2);
  assert.ok(Math.abs(first.points.profit - (first.total.ret / 0.2) * 100) < 1e-9);
  assert.ok(first.points.profit - second.points.profit < 15);
  // 많이 분 ETF가 있으면 그 ETF가 100점 기준이에요.
  const big = analyze(market([a, steady("up", "2016-01-04", "2026-12-10", 0.0004)]), SETTINGS);
  assert.equal(big.items[0].points.profit, 100);
  assert.equal(big.profitScale, big.items[0].total.ret);
});

test("모두 손해면 불어난 점수는 모두 0점이고, 덜 잃은 쪽이 위", () => {
  const r = analyze(market([steady("d1", "2016-01-04", "2026-12-10", -0.0004), steady("d2", "2016-01-04", "2026-12-10", -0.0001)]), SETTINGS);
  assert.deepEqual(r.items.map((it) => it.id), ["d2", "d1"]);
  assert.deepEqual(r.items.map((it) => it.points.profit), [0, 0]);
  assert.deepEqual(r.items.map((it) => it.ranks.profit), [1, 2]);
});

test("worstFloor는 -1과 0 사이여야 한다", () => {
  const m = market([steady("up", "2016-01-04", "2026-12-10", 0.0004)]);
  assert.throws(() => analyze(m, { ...SETTINGS, worstFloor: -50 }), /worstFloor/);
  assert.throws(() => analyze(m, { ...SETTINGS, worstFloor: 0 }), /worstFloor/);
});

test("순위를 못 낸 결과에도 가짜인지가 들어 있다", () => {
  const r = analyze(market([]), SETTINGS);
  assert.equal(r.ok, false);
  assert.deepEqual(r.source, { id: "test", isFake: true });
});

test("겹치는 기간이 너무 짧아서 뺀 종목은 기록이 짧다고 하지 않고 겹침이 짧다고 알려 준다", () => {
  // late는 제 기록만 보면 2년이 넘지만, 다른 종목들이 며칠 먼저 끝나서 겹치는 기간은 2년이 안 돼요.
  const r = analyze(
    market([
      steady("a", "2016-01-04", "2026-12-03", 0.0003),
      steady("b", "2016-01-04", "2026-12-03", 0.0002),
      steady("late", "2024-12-06", "2026-12-10", 0.0003),
    ]),
    { ...SETTINGS, minHistoryYears: 2 },
  );
  assert.equal(r.ok, true);
  assert.deepEqual(r.excluded.map((e) => [e.id, e.reason]), [["late", "overlap"]]);
  assert.deepEqual(r.items.map((it) => it.id), ["a", "b"]);
});

test("하루 변화 한계: 0.625배 미만이나 1.6배 초과만 뺀다", () => {
  const ok = steady("ok", "2016-01-04", "2026-12-10", 0.0003);
  const jump = (ratio) => {
    const s = steady("x", "2016-01-04", "2026-12-10", 0);
    const at = s.dates.indexOf("2024-10-10");
    s.closes = s.closes.map((c, i) => (i >= at ? c * ratio : c));
    return analyze(market([ok, s]), SETTINGS).excluded.map((e) => e.reason);
  };
  assert.deepEqual(jump(0.62), ["suspect"]);
  assert.deepEqual(jump(1.61), ["suspect"]);
  assert.deepEqual(jump(0.63), []);
  assert.deepEqual(jump(1.59), []);
});

test("worstFloor -1은 받고, 순위를 못 낸 까닭이 겹침일 때도 가짜인지가 들어 있다", () => {
  const m = market([steady("up", "2016-01-04", "2026-12-10", 0.0004)]);
  assert.equal(analyze(m, { ...SETTINGS, worstFloor: -1 }).ok, true);
  const short = analyze(
    { ...market([steady("up", "2016-01-04", "2026-12-10", 0.0004)]), fx: { dates: weekdays("2026-01-01", "2026-12-10"), values: weekdays("2026-01-01", "2026-12-10").map(() => 1300) } },
    SETTINGS,
  );
  assert.equal(short.ok, false);
  assert.equal(short.reason, "short-overlap");
  assert.deepEqual(short.source, { id: "test", isFake: true });
});
