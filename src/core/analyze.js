// 시세 묶음(market)을 받아 ETF별 적립 결과와 순위를 계산해요.
// market 모양은 src/data/index.js 맨 위 설명을 보세요.

import { toKrwPrices, dca, rollingWindows, yearsBetween } from "./dca.js";

const CRITERIA = ["profit", "steady", "worst"];
// 다른 ETF보다 기록이 이만큼(일) 넘게 일찍 끝나 있으면 "기록이 끊긴 ETF"로 보고 빼요.
const STALE_DAYS = 10;
// 겹치는 기간의 거래일 중 이 비율보다 적게만 기록이 있으면 "빠진 날이 많은 ETF"로 보고 빼요.
const MIN_COVERAGE = 0.9;
// 비교하려면 겹치는 기간이 적어도 이만큼(년)은 있어야 해요.
const MIN_OVERLAP_YEARS = 2;

/** 시세 묶음이 계산에 쓸 수 있는 모양인지 확인. 문제가 있으면 무엇이 문제인지 알려 주는 오류를 던져요. */
export function validateMarket(market) {
  const fail = (msg) => {
    throw new Error(`시세 데이터가 올바르지 않아요: ${msg}`);
  };
  if (!market || !market.fx || !Array.isArray(market.series)) fail("fx 또는 series가 없어요");
  checkSeries("환율", market.fx.dates, market.fx.values, fail);
  if (!market.fx.dates.length) fail("환율 기록이 비어 있어요");
  const seen = new Set();
  for (const s of market.series) {
    if (!s || !s.id) fail("id가 없는 종목이 있어요");
    if (!/^[a-z0-9-]+$/.test(s.id)) fail(`id는 영문 소문자·숫자·하이픈만 쓸 수 있어요 (${s.id})`);
    if (seen.has(s.id)) fail(`id가 겹쳐요 (${s.id})`);
    seen.add(s.id);
    checkSeries(s.id, s.dates, s.closes, fail);
  }
}

function checkSeries(label, dates, values, fail) {
  if (!Array.isArray(dates) || !Array.isArray(values)) fail(`${label}: 날짜나 값이 배열이 아니에요`);
  if (dates.length !== values.length) fail(`${label}: 날짜와 값의 개수가 달라요`);
  for (let i = 0; i < dates.length; i++) {
    if (!isDate(dates[i])) fail(`${label}: 날짜가 YYYY-MM-DD 모양의 실제 날짜가 아니에요 (${dates[i]})`);
    if (i > 0 && dates[i] <= dates[i - 1]) fail(`${label}: 날짜가 오름차순이 아니에요 (${dates[i]})`);
    if (!(values[i] > 0) || !Number.isFinite(values[i])) fail(`${label}: ${dates[i]}의 값이 0보다 큰 숫자가 아니에요`);
  }
}

function isDate(text) {
  if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const t = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(t.getTime()) && t.toISOString().slice(0, 10) === text;
}

function checkSettings(settings) {
  const w = settings.weights || {};
  for (const c of CRITERIA) {
    if (!(w[c] >= 0) || !Number.isFinite(w[c])) throw new Error(`순위 비중(weights.${c})은 0 이상의 숫자여야 해요.`);
  }
  if (!(w.profit + w.steady + w.worst > 0)) throw new Error("순위 비중(weights)의 합이 0보다 커야 해요.");
  if (!(settings.dailyAmountKrw > 0)) throw new Error("매일 모으는 금액(dailyAmountKrw)은 0보다 커야 해요.");
  if (!(settings.worstFloor < 0)) throw new Error("worstFloor는 0보다 작은 수익률이어야 해요(예: -0.5).");
}

// 계산 오차로 생긴 아주 작은 음수(-0.0000000001 같은)를 손해로 세지 않게 해요.
const isLoss = (ret) => ret < -1e-9;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const maxOf = (list) => list.reduce((a, b) => (a > b ? a : b));
const minOf = (list) => list.reduce((a, b) => (a < b ? a : b));
const daysBetween = (from, to) => yearsBetween(from, to) * 365.25;

/** 값이 클수록 좋은 기준의 등수(1이 가장 좋음). 같은 값은 같은 등수. */
function toRanks(values) {
  return values.map((v) => 1 + values.filter((o) => o > v).length);
}

/**
 * 세 기준의 점수(0~100).
 * - profit: 목록에서 가장 많이 분 ETF를 100점으로 한 비율. 손해면 0점.
 * - steady: 시작 달을 바꿔 봤을 때 손해 없이 끝난 비율 그대로.
 * - worst : 가장 나빴던 경우가 손해 없음이면 100점, worstFloor(예: -50%) 이하면 0점.
 */
function toPoints(item, bestRet, worstFloor) {
  return {
    profit: bestRet > 0 ? clamp(item.total.ret / bestRet, 0, 1) * 100 : 0,
    steady: item.windows.okShare * 100,
    worst: isLoss(item.windows.worst.ret) ? clamp(1 - item.windows.worst.ret / worstFloor, 0, 1) * 100 : 100,
  };
}

/**
 * @param market  { source, fx: {dates, values}, series: [{id, title, subtitle, dates, closes}] }
 * @param settings src/settings.js의 SETTINGS
 * @returns ok가 true면 순위 결과, false면 reason에 이유("no-eligible" | "short-overlap")
 */
export function analyze(market, settings) {
  validateMarket(market);
  checkSettings(settings);
  const amount = settings.dailyAmountKrw;
  const minHistoryYears = Math.max(MIN_OVERLAP_YEARS, settings.minHistoryYears);
  const excluded = [];
  const exclude = (e, reason) => excluded.push({ ...e.meta, reason, years: e.years, firstDate: e.krw.dates[0] || null });

  // 1) 원화 가격으로 바꿔요.
  let pool = market.series.map((s) => {
    const krw = toKrwPrices(s, market.fx);
    return {
      meta: { id: s.id, title: s.title || s.id, subtitle: s.subtitle || "" },
      krw,
      years: krw.dates.length >= 2 ? yearsBetween(krw.dates[0], krw.dates.at(-1)) : 0,
    };
  });

  // 2) 기록이 없거나, 끊겼거나, 너무 짧은 종목은 순위에서 빼고 따로 알려 줘요.
  pool = pool.filter((e) => e.krw.dates.length >= 2 || (exclude(e, "empty"), false));
  if (pool.length) {
    const newest = maxOf(pool.map((e) => e.krw.dates.at(-1)));
    pool = pool.filter((e) => daysBetween(e.krw.dates.at(-1), newest) <= STALE_DAYS || (exclude(e, "stale"), false));
  }
  pool = pool.filter((e) => e.years >= minHistoryYears || (exclude(e, "short"), false));

  // 3) 모두가 함께 거래된 날만 남겨요(겹치는 기간). 빠진 날이 많은 종목이 있으면 빼고 다시 맞춰요.
  let dates = [];
  let start = "";
  for (;;) {
    if (!pool.length) return { ok: false, reason: "no-eligible", excluded };
    start = maxOf(pool.map((e) => e.krw.dates[0]));
    const end = minOf(pool.map((e) => e.krw.dates.at(-1)));
    const inPeriod = (d) => d >= start && d <= end;
    const union = new Set(pool.flatMap((e) => e.krw.dates.filter(inPeriod)));
    const sparse = pool.filter((e) => e.krw.dates.filter(inPeriod).length < union.size * MIN_COVERAGE);
    if (sparse.length) {
      sparse.forEach((e) => exclude(e, "sparse"));
      pool = pool.filter((e) => !sparse.includes(e));
      continue;
    }
    const sets = pool.map((e) => new Set(e.krw.dates));
    dates = pool[0].krw.dates.filter((d) => inPeriod(d) && sets.every((set) => set.has(d)));
    break;
  }
  const eligible = pool;
  const periodYears = dates.length >= 2 ? yearsBetween(dates[0], dates.at(-1)) : 0;

  // 겹치는 기간을 줄인(가장 늦게 시작한) 종목. 모두 같은 날 시작했으면 비워 둬요.
  const firstDates = eligible.map((e) => e.krw.dates[0]);
  const limitedBy = firstDates.every((d) => d === firstDates[0])
    ? []
    : eligible.filter((e) => e.krw.dates[0] === start).map((e) => e.meta.title);
  if (periodYears < MIN_OVERLAP_YEARS) return { ok: false, reason: "short-overlap", excluded, periodYears, limitedBy };

  // 4) "언제 시작했어도" 비교에 쓸 적립 기간. 겹치는 기간의 절반까지만, 최대 maxWindowYears년, 최소 1년.
  const windowYears = Math.max(1, Math.min(Math.floor(settings.maxWindowYears), Math.floor(periodYears / 2)));

  // 5) 종목별 계산
  const items = eligible.map((e) => {
    const priceOn = new Map(e.krw.dates.map((d, i) => [d, e.krw.prices[i]]));
    const prices = dates.map((d) => priceOn.get(d));
    const total = dca(prices, amount);
    const windows = rollingWindows(dates, prices, amount, windowYears);
    const lossCount = windows.filter((w) => isLoss(w.ret)).length;
    return {
      ...e.meta,
      prices,
      total,
      windows: {
        count: windows.length,
        // 결과가 가장 나빴던 구간
        worst: windows.reduce((a, b) => (b.ret < a.ret ? b : a), windows[0]),
        lossCount,
        // 시작한 달을 바꿔 가며 봤을 때 손해 없이 끝난 비율(0~1)
        okShare: windows.length ? (windows.length - lossCount) / windows.length : 0,
      },
    };
  });
  const windowCount = items[0].windows.count;
  if (!windowCount) return { ok: false, reason: "short-overlap", excluded, periodYears, limitedBy };

  // 6) 세 기준을 0~100점으로 바꿔 비중대로 합쳐요.
  const weights = settings.weights;
  const weightSum = CRITERIA.reduce((s, c) => s + weights[c], 0);
  const bestRet = maxOf(items.map((it) => it.total.ret));
  const ranks = {
    profit: toRanks(items.map((it) => it.total.ret)),
    steady: toRanks(items.map((it) => it.windows.okShare)),
    worst: toRanks(items.map((it) => it.windows.worst.ret)),
  };
  items.forEach((it, k) => {
    it.points = toPoints(it, bestRet, settings.worstFloor);
    it.ranks = { profit: ranks.profit[k], steady: ranks.steady[k], worst: ranks.worst[k] };
    it.score = CRITERIA.reduce((s, c) => s + it.points[c] * weights[c], 0) / weightSum;
  });
  items.sort((a, b) => b.score - a.score || b.total.ret - a.total.ret || (a.id < b.id ? -1 : 1));
  items.forEach((it, k) => (it.rank = k + 1));

  return {
    ok: true,
    source: market.source || { id: "unknown", isFake: false },
    amount,
    dates,
    period: { start: dates[0], end: dates.at(-1), years: periodYears, days: dates.length },
    limitedBy,
    windowYears,
    windowCount,
    weights,
    worstFloor: settings.worstFloor,
    minHistoryYears,
    items,
    excluded,
  };
}
