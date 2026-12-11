import test from "node:test";
import assert from "node:assert/strict";
import { formatKrw, formatKrwExact, formatKrwShort, formatWon, ordinal, formatPct, formatDate, formatMonth, formatSpan, direction } from "../src/ui/format.js";
import { reasonFor } from "../src/ui/reason.js";
import { niceStep } from "../src/ui/chart.js";

test("금액", () => {
  assert.equal(formatKrw(0), "0원");
  assert.equal(formatKrw(9_500), "9,500원");
  assert.equal(formatKrwExact(50_000), "5만원");
  assert.equal(formatKrwExact(1_234_000), "1,234,000원");
  assert.equal(formatKrw(1_234_000), "123만원");
  assert.equal(ordinal(1), "첫 번째");
  assert.equal(ordinal(3), "세 번째");
  assert.equal(ordinal(12), "12번째");
  assert.equal(formatKrw(15_000), "15,000원");
  assert.equal(formatKrw(50_000), "5만원");
  assert.equal(formatKrw(999_999), "999,999원");
  assert.equal(formatKrw(107_950_000), "1억\u00a0795만원");
  assert.equal(formatKrw(200_000_000), "2억원");
  assert.equal(formatKrw(199_996_000), "2억원");
  assert.equal(formatKrw(-23_456_000), "-2,346만원");
  assert.equal(formatKrw(1_234_567_890_000), "12,345억\u00a06,789만원");
  assert.equal(formatWon(412_300.4), "412,300원");
  assert.equal(formatKrwShort(0), "0");
  assert.equal(formatKrwShort(50_000_000), "5,000만");
  assert.equal(formatKrwShort(125_000_000), "1.25억");
  assert.equal(formatKrwShort(150_000_000), "1.5억");
  assert.equal(formatKrwShort(200_000_000), "2억");
  assert.equal(formatKrwShort(25_000), "2.5만");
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
  // 종목 다섯 개짜리 결과를 흉내 내요. others는 같은 기준에서 1등인 다른 종목이 있는지 정해요.
  const result = (item, others = []) => ({
    windowYears: 3,
    items: [item, ...others, ...Array.from({ length: 4 - others.length }, () => ({ ranks: { profit: 9, steady: 9, worst: 9 } }))],
  });
  const base = { total: { ret: 0.5 }, windows: { count: 10, lossCount: 2, worst: { ret: -0.1 } } };
  const say = (ranks, extra = {}, others = []) => {
    const item = { ...base, ...extra, ranks };
    return reasonFor(item, result(item, others));
  };
  // 가장 큰 장점 하나 + 조심할 점 하나. 카드에 크게 나오는 수익률 숫자는 되풀이하지 않아요.
  assert.equal(say({ profit: 1, steady: 3, worst: 2 }), "같은 기간에 가장 많이 불었어요. 다만 가장 나빴던 3년에는 -10%였어요.");
  assert.equal(say({ profit: 2, steady: 1, worst: 3 }), "3년씩 모아 본 10번 중 손해 없이 끝난 게 8번으로 가장 많았어요. 다만 가장 나빴던 3년에는 -10%였어요.");
  assert.equal(say({ profit: 2, steady: 2, worst: 1 }), "가장 나빴던 3년의 손해가 가장 작았어요(-10%). 다만 3년씩 모아 본 10번 중 2번은 손해로 끝났어요.");
  // 1등인 기준이 없으면 가장 순위가 좋은 기준을 풀어서 말해요.
  assert.equal(say({ profit: 2, steady: 3, worst: 4 }), "5개 중 두 번째로 많이 불었어요. 다만 가장 나빴던 3년에는 -10%였어요.");
  assert.equal(say({ profit: 4, steady: 2, worst: 3 }), "3년씩 모아 본 10번 중 손해 없이 끝난 게 8번으로, 5개 중 두 번째로 많았어요. 다만 가장 나빴던 3년에는 -10%였어요.");
  assert.equal(say({ profit: 2, steady: 2, worst: 2 }), "세 가지 기준 모두 5개 중 두 번째로 좋았어요. 다만 가장 나빴던 3년에는 -10%였어요.");
  // 손해로 끝난 경우가 절반을 넘으면 그 횟수를 조심할 점으로 말해요.
  const risky = { windows: { count: 10, lossCount: 6, worst: { ret: -0.3 } } };
  assert.equal(say({ profit: 1, steady: 4, worst: 5 }, risky), "같은 기간에 가장 많이 불었어요. 다만 3년씩 모아 본 10번 중 6번은 손해로 끝났어요.");
  // 이익은 났지만 꼴찌면 장점처럼 말하지 않아요.
  assert.match(say({ profit: 5, steady: 5, worst: 5 }), /^이익은 났지만 5개 중 가장 적게 불었어요\./);
  // 손해로 끝난 적이 없으면 조심할 점 없이 장점만. 무엇을 확인한 것인지(몇 년씩, 몇 번) 같이 말해요.
  const clean = { windows: { count: 10, lossCount: 0, worst: { ret: 0.04 } } };
  assert.equal(say({ profit: 1, steady: 1, worst: 1 }, clean), "같은 기간에 가장 많이 불었어요. 어느 달에 시작했어도 3년 모으면 손해 없이 끝났어요(10번 모두).");
  assert.equal(say({ profit: 3, steady: 1, worst: 2 }, clean), "어느 달에 시작했어도 3년 모으면 손해 없이 끝났어요(10번 모두).");
  // 같은 기준의 1등이 또 있으면 "공동으로"
  assert.match(say({ profit: 1, steady: 3, worst: 2 }, {}, [{ ranks: { profit: 1, steady: 9, worst: 9 } }]), /공동으로 가장 많이 불었어요/);
  // 이익이 없었으면 많이 불었다고 말하지 않아요.
  assert.match(say({ profit: 1, steady: 2, worst: 2 }, { total: { ret: -0.02 } }), /^이 기간에는 모아서 이익이 나지 않았어요\./);
  const only = { ...base, ranks: { profit: 1, steady: 1, worst: 1 } };
  assert.equal(reasonFor(only, { windowYears: 3, items: [only] }), "비교할 다른 ETF가 없어요.");
});

test("그래프 눈금 간격", () => {
  assert.equal(niceStep(200_000_000), 50_000_000);
  assert.equal(niceStep(95_000_000), 20_000_000);
  assert.equal(niceStep(3_700), 1_000);
});
