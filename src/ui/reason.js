// 순위 카드에 붙이는 "왜 이 순위인지" 한두 문장.
// 가장 큰 장점 하나를 먼저 말하고, 장점이 더 있으면 하나 더, 없으면 조심할 점 하나를 붙여요.

import { formatPct } from "./format.js";

/**
 * @param item   analyze() 결과의 종목 하나
 * @param result analyze() 결과 전체(종목 수, 적립 기간, 공동 1등 여부를 봐요)
 */
export function reasonFor(item, result) {
  const count = result.items.length;
  if (count < 2) return "비교할 다른 ETF가 없어요.";
  const years = result.windowYears;
  const w = item.windows;
  const ok = w.count - w.lossCount;
  // 같은 기준에서 1등이 여럿이면 "가장" 대신 "공동으로 가장"이라고 말해요.
  const top = (key) => (result.items.filter((o) => o.ranks[key] === 1).length > 1 ? "공동으로 가장" : "가장");

  const strengths = [];
  if (item.ranks.profit === 1 && item.total.ret > 0) strengths.push(`같은 기간에 ${top("profit")} 많이 불었어요.`);
  if (w.lossCount === 0) {
    strengths.push("언제 시작했어도 손해 없이 끝났어요.");
  } else {
    if (item.ranks.steady === 1 && ok > 0) strengths.push(`손해 없이 끝난 적이 ${top("steady")} 많았어요(${w.count}번 중 ${ok}번).`);
    if (item.ranks.worst === 1) strengths.push(`가장 나빴던 ${years}년의 손해가 ${top("worst")} 작았어요(${formatPct(w.worst.ret)}).`);
  }

  let first = strengths[0];
  let saidWorst = strengths.slice(0, 2).some((t) => t.startsWith("가장 나빴던"));
  if (!first) {
    // 1등인 기준이 없으면 그중 순위가 가장 좋은 기준 하나를 말해요.
    const best = ["profit", "steady", "worst"].reduce((a, b) => (item.ranks[b] < item.ranks[a] ? b : a));
    if (item.total.ret <= 0) first = "이 기간에는 모아서 이익이 나지 않았어요.";
    else if (best === "profit") first = `${count}개 중 ${item.ranks.profit}번째로 많이 불었어요.`;
    else if (best === "steady") first = `손해 없이 끝난 적이 ${count}개 중 ${item.ranks.steady}번째로 많았어요(${w.count}번 중 ${ok}번).`;
    else {
      first = `가장 나빴던 ${years}년의 손해가 ${count}개 중 ${item.ranks.worst}번째로 작았어요(${formatPct(w.worst.ret)}).`;
      saidWorst = true;
    }
  }

  let second = strengths[1] || "";
  if (!second && w.lossCount > 0) {
    second = saidWorst
      ? `다만 ${w.count}번 중 ${w.lossCount}번은 손해로 끝났어요.`
      : `다만 가장 나빴던 ${years}년에는 ${formatPct(w.worst.ret)}였어요.`;
  }
  return second ? `${first} ${second}` : first;
}
