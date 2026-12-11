// 순위 카드에 붙이는 "왜 이 순위인지" 한 줄.

import { formatPct } from "./format.js";

/**
 * @param item  analyze() 결과의 종목 하나
 * @param count 순위에 든 종목 수
 */
export function reasonFor(item, count) {
  if (count < 2) return "비교할 다른 ETF가 없어요.";
  const firsts = [];
  if (item.ranks.profit === 1) firsts.push(`같은 기간에 가장 많이 불었어요(${formatPct(item.total.ret)}).`);
  if (item.ranks.worst === 1) {
    firsts.push(
      item.windows.worst.ret >= 0
        ? "가장 나빴던 때도 손해가 없었어요."
        : `가장 나빴던 때의 손해가 가장 작았어요(${formatPct(item.windows.worst.ret)}).`,
    );
  }
  if (item.ranks.steady === 1) {
    const ok = item.windows.count - item.windows.lossCount;
    firsts.push(`언제 시작했어도 손해 없이 끝난 적이 가장 많았어요(${item.windows.count}번 중 ${ok}번).`);
  }
  if (firsts.length) return firsts.slice(0, 2).join(" ");
  return `${count}개 중 불어난 정도 ${item.ranks.profit}번째, 시작 시점 ${item.ranks.steady}번째, 나빴던 때 ${item.ranks.worst}번째였어요.`;
}
