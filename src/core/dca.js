// 적립(매일 같은 금액으로 사기) 계산. 화면이나 데이터 출처를 모르는 순수 함수만 둬요.
// 날짜는 모두 "YYYY-MM-DD" 문자열이고 오름차순이에요.

const DAY_MS = 86_400_000;

export function toUtc(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** 두 날짜 사이의 길이(년). */
export function yearsBetween(from, to) {
  return (toUtc(to) - toUtc(from)) / DAY_MS / 365.25;
}

/**
 * 달러 종가에 그날 환율을 곱해 원화 가격으로 바꿔요.
 * 그날 환율이 없으면 바로 앞 날짜의 환율을 쓰고, 환율 기록이 시작되기 전 날짜는 버려요.
 * @param {{dates: string[], closes: number[]}} series 달러 종가
 * @param {{dates: string[], values: number[]}} fx 원/달러 환율
 * @returns {{dates: string[], prices: number[]}}
 */
export function toKrwPrices(series, fx) {
  const dates = [];
  const prices = [];
  let j = -1;
  for (let i = 0; i < series.dates.length; i++) {
    const d = series.dates[i];
    while (j + 1 < fx.dates.length && fx.dates[j + 1] <= d) j++;
    if (j < 0) continue;
    dates.push(d);
    prices.push(series.closes[i] * fx.values[j]);
  }
  return { dates, prices };
}

/**
 * prices[from..to]의 매 거래일에 amount원어치씩 샀을 때의 결과.
 * 평균 매수가는 넣은 돈 ÷ 모은 주식 수이고, 이는 가격의 조화평균과 같아요.
 * 수익률 = 마지막 가격 ÷ 평균 매수가 − 1.
 */
export function dca(prices, amount, from = 0, to = prices.length - 1) {
  if (!(amount > 0)) throw new Error("적립 금액은 0보다 커야 해요.");
  if (from < 0 || to >= prices.length || from > to) {
    throw new Error("적립 구간이 가격 기록을 벗어났어요.");
  }
  let shares = 0;
  for (let i = from; i <= to; i++) {
    const p = prices[i];
    if (!(p > 0) || !Number.isFinite(p)) throw new Error("가격은 0보다 큰 숫자여야 해요.");
    shares += amount / p;
  }
  const buys = to - from + 1;
  const invested = amount * buys;
  const avgCost = invested / shares;
  const lastPrice = prices[to];
  const value = shares * lastPrice;
  return { buys, invested, shares, avgCost, lastPrice, value, ret: value / invested - 1 };
}

/** 날짜별 누적: 그날까지 넣은 돈과 그날의 평가 금액. 그래프용. */
export function dcaTimeline(prices, amount) {
  const invested = new Array(prices.length);
  const value = new Array(prices.length);
  let shares = 0;
  for (let i = 0; i < prices.length; i++) {
    shares += amount / prices[i];
    invested[i] = amount * (i + 1);
    value[i] = shares * prices[i];
  }
  return { invested, value };
}

/**
 * 각 달의 첫 거래일 위치.
 * 기록이 달 중간(8일 이후)에서 시작하면 그 첫 달은 온전한 달이 아니라서 건너뛰어요.
 */
export function monthStartIndexes(dates) {
  const out = [];
  let prev = "";
  for (let i = 0; i < dates.length; i++) {
    const ym = dates[i].slice(0, 7);
    if (ym !== prev) {
      prev = ym;
      if (i === 0 && Number(dates[i].slice(8, 10)) > 7) continue;
      out.push(i);
    }
  }
  return out;
}

/**
 * 시작하는 달을 한 달씩 옮겨 가며, 매번 years년 동안 적립했을 때의 수익률.
 * 한 구간은 어느 달의 첫 거래일부터 (12 × years)달 뒤 달의 첫 거래일 직전까지예요.
 * 끝까지 채우지 못한 구간은 넣지 않아요.
 * @returns {{start: string, end: string, ret: number}[]}
 */
export function rollingWindows(dates, prices, amount, years) {
  const starts = monthStartIndexes(dates);
  const months = Math.round(years * 12);
  const out = [];
  for (let k = 0; k + months < starts.length; k++) {
    const from = starts[k];
    const to = starts[k + months] - 1;
    out.push({ start: dates[from], end: dates[to], ret: dca(prices, amount, from, to).ret });
  }
  return out;
}

/** 정렬된 배열에서 q(0~1) 분위수. 사이 값은 직선으로 이어 구해요. */
export function quantile(sorted, q) {
  if (!sorted.length) return NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}
