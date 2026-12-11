// 맨 위에 크게 보여 줄 ETF를 고르는 규칙.

// 시작 달을 바꿔 가며 모아 본 경우의 적어도 이 비율은 손해 없이 끝났어야 크게 보여 줘요.
export const MIN_OK_SHARE_FOR_TOP = 0.5;

// 이보다 작은 수익률은 화면에 0%로 보여서 이익이 났다고 치지 않아요.
export const MIN_RET_FOR_TOP = 0.0005;

/** 크게 보여 줄 만한 ETF인가: 이익이 났고, 절반 이상의 경우가 손해 없이 끝났어야 해요. */
export function qualifiesForTop(item) {
  return item.total.ret >= MIN_RET_FOR_TOP && item.windows.okShare >= MIN_OK_SHARE_FOR_TOP;
}

/** 맨 위에 크게 보여 줄 ETF. 1위가 조건에 못 미치면 아무것도 크게 보여 주지 않아요(null). */
export function pickBest(items) {
  const first = items[0];
  return first && qualifiesForTop(first) ? first : null;
}
