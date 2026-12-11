// 시세 묶음(market)을 받아 ETF별 적립 결과와 순위를 계산해요.
// market 모양은 src/data/index.js 맨 위 설명을 보세요.

import { toKrwPrices, dca, rollingWindows, quantile, yearsBetween } from "./dca.js";

const CRITERIA = ["profit", "steady", "worst"];

/** 시세 묶음이 계산에 쓸 수 있는 모양인지 확인. 문제가 있으면 무엇이 문제인지 알려 주는 오류를 던져요. */
export function validateMarket(market) {
  const fail = (msg) => {
    throw new Error(`시세 데이터가 올바르지 않아요: ${msg}`);
  };
  if (!market || !market.fx || !Array.isArray(market.series)) fail("fx 또는 series가 없어요");
  checkSeries("환율", market.fx.dates, market.fx.values, fail);
  const seen = new Set();
  for (const s of market.series) {
    if (!s.id) fail("id가 없는 종목이 있어요");
    if (seen.has(s.id)) fail(`id가 겹쳐요 (${s.id})`);
    seen.add(s.id);
    checkSeries(s.id, s.dates, s.closes, fail);
  }
}

function checkSeries(label, dates, values, fail) {
  if (!Array.isArray(dates) || !Array.isArray(values)) fail(`${label}: 날짜나 값이 배열이 아니에요`);
  if (dates.length !== values.length) fail(`${label}: 날짜와 값의 개수가 달라요`);
  for (let i = 0; i < dates.length; i++) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dates[i])) fail(`${label}: 날짜 형식이 YYYY-MM-DD가 아니에요 (${dates[i]})`);
    if (i > 0 && dates[i] <= dates[i - 1]) fail(`${label}: 날짜가 오름차순이 아니에요 (${dates[i]})`);
    if (!(values[i] > 0) || !Number.isFinite(values[i])) fail(`${label}: ${dates[i]}의 값이 0보다 큰 숫자가 아니에요`);
  }
}

/** 값이 클수록 좋은 기준을 목록 안에서 0~100점으로 바꿔요. 모두 같으면 모두 100점. */
function toPoints(values) {
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (!(max > min)) return values.map(() => 100);
  return values.map((v) => ((v - min) / (max - min)) * 100);
}

/** 값이 클수록 좋은 기준의 등수(1이 가장 좋음). 같은 값은 같은 등수. */
function toRanks(values) {
  return values.map((v) => 1 + values.filter((o) => o > v).length);
}

/**
 * @param market  { source, fx: {dates, values}, series: [{id, title, subtitle, dates, closes}] }
 * @param settings src/settings.js의 SETTINGS
 * @returns ok가 true면 순위 결과, false면 reason에 이유
 */
export function analyze(market, settings) {
  validateMarket(market);
  const amount = settings.dailyAmountKrw;

  // 1) 원화 가격으로 바꾸고, 기록이 너무 짧은 종목은 따로 빼요.
  const eligible = [];
  const excluded = [];
  for (const s of market.series) {
    const krw = toKrwPrices(s, market.fx);
    const meta = { id: s.id, title: s.title, subtitle: s.subtitle || "" };
    const years = krw.dates.length >= 2 ? yearsBetween(krw.dates[0], krw.dates.at(-1)) : 0;
    if (years < settings.minHistoryYears) {
      excluded.push({ ...meta, years, firstDate: krw.dates[0] || null });
    } else {
      eligible.push({ meta, krw });
    }
  }
  if (!eligible.length) return { ok: false, reason: "no-eligible", excluded };

  // 2) 모두가 함께 거래된 날만 남겨요(겹치는 기간).
  const start = eligible.map((e) => e.krw.dates[0]).reduce((a, b) => (a > b ? a : b));
  const end = eligible.map((e) => e.krw.dates.at(-1)).reduce((a, b) => (a < b ? a : b));
  const maps = eligible.map((e) => new Map(e.krw.dates.map((d, i) => [d, e.krw.prices[i]])));
  const dates = eligible[0].krw.dates.filter(
    (d) => d >= start && d <= end && maps.every((m) => m.has(d)),
  );
  const periodYears = dates.length >= 2 ? yearsBetween(dates[0], dates.at(-1)) : 0;
  if (periodYears < 2) return { ok: false, reason: "short-overlap", excluded, periodYears };

  // 겹치는 기간을 줄인(가장 늦게 시작한) 종목. 모두 같은 날 시작했으면 비워 둬요.
  const firstDates = eligible.map((e) => e.krw.dates[0]);
  const limitedBy = firstDates.every((d) => d === firstDates[0])
    ? []
    : eligible.filter((e) => e.krw.dates[0] === start).map((e) => e.meta.title);

  // 3) "언제 시작했어도" 비교에 쓸 적립 기간. 겹치는 기간의 절반까지만, 최대 maxWindowYears년.
  const windowYears = Math.max(1, Math.min(settings.maxWindowYears, Math.floor(periodYears / 2)));

  // 4) 종목별 계산
  const items = eligible.map((e, k) => {
    const prices = dates.map((d) => maps[k].get(d));
    const total = dca(prices, amount);
    const windows = rollingWindows(dates, prices, amount, windowYears);
    const sorted = windows.map((w) => w.ret).sort((a, b) => a - b);
    const worst = windows.reduce((a, b) => (b.ret < a.ret ? b : a), windows[0]);
    const lossCount = sorted.filter((r) => r < 0).length;
    return {
      ...e.meta,
      prices,
      total,
      windows: {
        count: windows.length,
        p10: quantile(sorted, 0.1),
        p50: quantile(sorted, 0.5),
        p90: quantile(sorted, 0.9),
        worst,
        lossCount,
        // 시작한 달을 바꿔 가며 봤을 때 손해 없이 끝난 비율(0~1)
        okShare: windows.length ? (windows.length - lossCount) / windows.length : 0,
      },
    };
  });
  const windowCount = items[0].windows.count;
  if (!windowCount) return { ok: false, reason: "short-overlap", excluded, periodYears };

  // 5) 세 기준을 0~100점으로 바꿔 비중대로 합쳐요.
  const raw = {
    profit: items.map((it) => it.total.ret),
    steady: items.map((it) => it.windows.okShare),
    worst: items.map((it) => it.windows.worst.ret),
  };
  const weightSum = CRITERIA.reduce((s, c) => s + settings.weights[c], 0);
  if (!(weightSum > 0)) throw new Error("순위 비중(weights)의 합이 0보다 커야 해요.");
  const points = {};
  const ranks = {};
  for (const c of CRITERIA) {
    points[c] = toPoints(raw[c]);
    ranks[c] = toRanks(raw[c]);
  }
  items.forEach((it, k) => {
    it.points = { profit: points.profit[k], steady: points.steady[k], worst: points.worst[k] };
    it.ranks = { profit: ranks.profit[k], steady: ranks.steady[k], worst: ranks.worst[k] };
    it.score = CRITERIA.reduce((s, c) => s + it.points[c] * settings.weights[c], 0) / weightSum;
  });
  items.sort((a, b) => b.score - a.score || b.total.ret - a.total.ret || (a.id < b.id ? -1 : 1));
  items.forEach((it, k) => (it.rank = k + 1));

  return {
    ok: true,
    source: market.source,
    amount,
    dates,
    period: { start: dates[0], end: dates.at(-1), years: periodYears, days: dates.length },
    limitedBy,
    windowYears,
    windowCount,
    weights: settings.weights,
    items,
    excluded,
  };
}
