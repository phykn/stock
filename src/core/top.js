// 맨 위에 크게 보여 줄 ETF를 고르는 규칙.

// 시작 달을 바꿔 가며 모아 본 경우의 적어도 이 비율은 손해 없이 끝났어야 크게 보여 줘요.
export const MIN_OK_SHARE_FOR_TOP = 0.5;

/** 크게 보여 줄 만한 ETF인가: 이익이 났고, 절반 이상의 경우가 손해 없이 끝났어야 해요. */
export function qualifiesForTop(item) {
  return item.total.ret > 0 && item.windows.okShare >= MIN_OK_SHARE_FOR_TOP;
}

/**
 * 1위부터 차례로 최대 topCount개. 조건에 못 미치는 ETF가 나오면 거기서 멈춰요
 * (3위를 건너뛰고 4위를 크게 보여 주면 순위가 헷갈리니까요).
 */
export function pickTop(items, topCount) {
  const wanted = Math.max(1, Math.floor(topCount) || 1);
  const top = [];
  for (const it of items) {
    if (top.length >= wanted || !qualifiesForTop(it)) break;
    top.push(it);
  }
  return top;
}
