import test from "node:test";
import assert from "node:assert/strict";
import { makeFakeMarket, weekdays, fakeLetter, FAKE_LAST_DAY } from "../src/data/fake.js";
import { validateMarket, analyze } from "../src/core/analyze.js";
import { ETFS } from "../src/etfs.js";
import { SETTINGS } from "../src/settings.js";

test("가짜 시세는 목록 개수만큼, 언제 만들어도 같은 숫자로 나온다", () => {
  const a = makeFakeMarket(ETFS);
  const b = makeFakeMarket(ETFS);
  assert.equal(a.series.length, ETFS.length);
  assert.deepEqual(a, b);
  assert.doesNotThrow(() => validateMarket(a));
  assert.equal(a.fx.dates.at(-1), FAKE_LAST_DAY);
  assert.equal(a.source.isFake, true);
  // 실제 종목 이름은 가짜 시세 어디에도 실려 나가지 않는다
  for (const e of ETFS) assert.ok(!JSON.stringify(a.source).includes(e.ticker));
});

test("가짜 시세에는 실제 종목 코드와 이름이 붙지 않는다", () => {
  const m = makeFakeMarket(ETFS);
  for (const s of m.series) {
    for (const e of ETFS) {
      assert.ok(!s.title.includes(e.ticker) && !s.id.includes(e.ticker.toLowerCase()), `${s.title}에 ${e.ticker}`);
      assert.ok(!s.title.includes(e.name) && !s.subtitle.includes(e.name));
    }
    assert.match(s.title, /^가짜 /);
    assert.equal(s.subtitle, "");
    assert.match(s.id, /^[a-z0-9-]+$/);
  }
});

test("목록에서 넣고 빼면 가짜 종목 수도 따라 바뀐다", () => {
  assert.equal(makeFakeMarket(ETFS.slice(0, 3)).series.length, 3);
  const many = makeFakeMarket(Array.from({ length: 30 }, (_, i) => ({ ticker: `T${i}`, name: `n${i}` })));
  assert.equal(new Set(many.series.map((s) => s.id)).size, 30);
  assert.doesNotThrow(() => validateMarket(many));
});

test("평일만 만들고 이름표는 A, B, … Z, A2", () => {
  const days = weekdays("2024-01-01", "2024-01-14");
  assert.deepEqual(days, ["2024-01-01", "2024-01-02", "2024-01-03", "2024-01-04", "2024-01-05", "2024-01-08", "2024-01-09", "2024-01-10", "2024-01-11", "2024-01-12"]);
  assert.equal(fakeLetter(0), "A");
  assert.equal(fakeLetter(25), "Z");
  assert.equal(fakeLetter(26), "A2");
});

test("기본 설정으로 순위가 계산된다", () => {
  const r = analyze(makeFakeMarket(ETFS), SETTINGS);
  assert.equal(r.ok, true);
  assert.equal(r.items.length + r.excluded.length, ETFS.length);
  assert.ok(r.windowCount > 12);
  for (const it of r.items) {
    assert.equal(it.prices.length, r.dates.length);
    assert.ok(Math.abs(it.total.ret - (it.total.lastPrice / it.total.avgCost - 1)) < 1e-12);
  }
});

test("기본 가짜 데이터의 순위가 바뀌면 알 수 있게 적어 둔다", () => {
  const r = analyze(makeFakeMarket(ETFS), SETTINGS);
  assert.deepEqual(
    r.items.map((it) => [it.title, Number(it.total.ret.toFixed(4)), Math.round(it.score)]),
    [["가짜 E",0.8067,84],["가짜 B",0.6042,75],["가짜 C",0.9088,69],["가짜 G",0.1776,33],["가짜 A",-0.0087,25],["가짜 F",-0.2507,13],["가짜 H",-0.4512,1]],
  );
  assert.deepEqual(r.excluded.map((e) => [e.title, e.reason]), [["가짜 D","short"]]);
  assert.equal(r.period.start, "2018-09-03");
  assert.equal(r.windowCount, 64);
});
