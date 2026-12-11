import test from "node:test";
import assert from "node:assert/strict";
import { pickBest } from "../src/core/top.js";
import { criteriaTexts, excludedLines, howLines, problemMessage, scoreLines, thin, weightPercents, yearRows } from "../src/ui/texts.js";

const item = (id, ret, okShare) => ({ id, total: { ret }, windows: { okShare } });

test("크게 보여 줄 ETF: 1위가 조건에 맞을 때만", () => {
  const items = [item("a", 0.8, 0.8), item("b", 0.6, 0.5), item("c", 0.9, 0.4)];
  assert.equal(pickBest(items).id, "a");
  assert.equal(pickBest([item("b", 0.6, 0.5)]).id, "b");
  // 1위가 손해거나 절반 넘게 손해로 끝났으면 아무것도 크게 보여 주지 않아요(2위를 대신 올리지 않아요).
  assert.equal(pickBest([item("x", -0.1, 1), item("a", 0.8, 0.8)]), null);
  assert.equal(pickBest([item("x", 0.5, 0.49), item("a", 0.8, 0.8)]), null);
  // 수익률이 딱 0이면 이익이 난 것이 아니에요.
  assert.equal(pickBest([item("x", 0, 1)]), null);
  // 화면에 0%로 보일 만큼 작은 이익도 마찬가지예요.
  assert.equal(pickBest([item("x", 0.0004, 1)]), null);
  assert.equal(pickBest([item("x", 0.001, 1)]).id, "x");
  assert.equal(pickBest([]), null);
});

test("뺀 ETF 안내 문장", () => {
  const result = {
    minHistoryYears: 3,
    excluded: [
      { title: "AAA", reason: "short", years: 2.97 },
      { title: "BBB", reason: "suspect", years: 5 },
      { title: "CCC", reason: "new-reason", years: 5 },
    ],
  };
  assert.deepEqual(excludedLines(result), [
    "기록이 3년보다 짧아요: AAA(2년 11개월)",
    "가격이 하루 사이에 너무 크게 바뀐 날이 있어요(가격 기록이 잘못됐을 수 있어요): BBB",
    "계산에 쓸 수 없었어요: CCC",
  ]);
  assert.deepEqual(excludedLines({ excluded: [{ title: "DDD", reason: "overlap", years: 6 }] }), ["다른 ETF와 겹치는 기간이 2년보다 짧아요: DDD"]);
  assert.deepEqual(excludedLines({ excluded: [] }), []);
});

test("순위를 못 냈을 때의 안내", () => {
  assert.match(problemMessage({ reason: "no-eligible", excluded: [] }), /목록\(src\/etfs\.js\)/);
  assert.equal(problemMessage({ reason: "no-eligible", excluded: [{}] }), "비교할 수 있는 ETF가 없어요.");
  assert.match(problemMessage({ reason: "short-overlap", limitedBy: ["QQQM", "SPYM"] }), /가장 늦게 시작한 ETF: QQQM, SPYM$/);
  assert.match(problemMessage({ reason: "short-overlap", fxLimited: { droppedDays: 9 }, limitedBy: [] }), /환율 기록이 없는 날이 많아요\.$/);
});

test("순위 설명: 기간을 줄인 까닭을 있는 그대로 적는다", () => {
  const result = {
    amount: 50_000,
    period: { start: "2018-09-03", end: "2026-12-10", years: 8.27, skippedDays: 1200 },
    limitedBy: ["가짜 B"],
    fxLimited: { droppedDays: 61 },
    windowYears: 3,
    windowCount: 64,
    items: [{ total: { ret: 0.8 } }],
    profitScale: 0.8,
    worstFloor: -0.5,
  };
  const text = howLines(result).join("\n");
  assert.match(text, /5만원어치씩/);
  assert.match(text, /2018년 9월부터 2026년 12월까지 8년 3개월/);
  assert.match(text, /가장 늦게 생긴 가짜 B에 맞췄어요/);
  assert.match(text, /일부 ETF만 거래된 1,200일은 뺐어요/);
  assert.match(text, /환율 기록이 없는 61일도 뺐어요/);
  assert.match(text, /3년씩 모아 본 64번 중 절반 이상/);
  assert.match(text, /별은 20점에 하나씩/);
  const plain = howLines({ ...result, limitedBy: [], fxLimited: null, period: { ...result.period, skippedDays: 0 } }).join("\n");
  assert.doesNotMatch(plain, /맞췄어요|뺐어요/);
});

test("해마다 표와 점 고르기", () => {
  const rows = yearRows(["2024-12-30", "2024-12-31", "2025-01-02", "2025-06-30"], [1, 2, 3, 4], [1, 3, 3, 2]);
  assert.deepEqual(rows.map((r) => [r.label, r.invested, r.value, r.ret]), [["2024년 말", 2, 3, 0.5], ["마지막 날", 4, 2, -0.5]]);
  assert.deepEqual(thin(10, 5), [0, 2, 4, 6, 8, 9]);
  assert.deepEqual(thin(3, 80), [0, 1, 2]);
  assert.deepEqual(thin(0, 80), []);
});

test("세 기준 설명: 비중과 100점 기준을 있는 그대로 적는다", () => {
  assert.deepEqual(weightPercents({ profit: 0.5, steady: 0.25, worst: 0.25 }), { profit: 50, steady: 25, worst: 25 });
  assert.deepEqual(weightPercents({ profit: 2, steady: 1, worst: 1 }), { profit: 50, steady: 25, worst: 25 });
  const result = {
    weights: { profit: 0.5, steady: 0.25, worst: 0.25 },
    items: [{ total: { ret: 0.8 } }, { total: { ret: -0.1 } }],
    profitScale: 0.8,
    windowCount: 64,
    windowYears: 3,
    worstFloor: -0.5,
  };
  const texts = criteriaTexts(result);
  assert.equal(texts.profit.title, "얼마나 불었나");
  assert.equal(texts.profit.weight, "점수의 50%");
  assert.match(texts.profit.body, /처음부터 끝까지 모았을 때/);
  assert.equal(texts.steady.title, "언제 시작해도 괜찮았나");
  assert.equal(texts.steady.weight, "점수의 25%");
  assert.match(texts.steady.body, /3년씩 64번 모아 보고/);
  assert.equal(texts.worst.title, "가장 나빴을 때");
  assert.equal(texts.worst.weight, "점수의 25%");
  assert.match(texts.worst.body, /64번 중 가장 나빴던 3년/);
  // 몇 점이 100점인지는 "더 자세히"에 적어요.
  const scores = scoreLines(result).join("\n");
  assert.match(scores, /수익률 \+80% 이상이면 100점, 손해면 0점/);
  assert.match(scores, /-50% 이하면 0점/);
  // 이익이 난 ETF가 하나도 없으면 100점 기준을 말하지 않아요.
  const allLoss = scoreLines({ ...result, items: [{ total: { ret: -0.2 } }], profitScale: 0.2 }).join("\n");
  assert.match(allLoss, /모두 0점/);
  assert.doesNotMatch(allLoss, /이상이면 100점/);
});
