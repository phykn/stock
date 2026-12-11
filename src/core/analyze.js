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
// 종가가 하루 사이에 이 배수보다 크게 뛰거나 그 역수보다 작게 떨어지면 "가격 기록이 이상한 ETF"로 보고 빼요.
// 액면분할이 반영되지 않은 종가를 받았을 때 하루 만에 폭락한 것처럼 계산되는 일을 막아요.
// 1.6이면 하루에 60% 넘게 뛰거나 37.5% 넘게 떨어진 날을 잡아요. 2대1 분할은 그날 시세가 올라도 잡히지만,
// 3대2처럼 작은 분할은 이 방법으로 못 잡아요. 그래서 수정 종가를 받는 것이 기본이에요.
const MAX_DAILY_JUMP = 1.6;
// "얼마나 불었나" 점수의 100점 기준은 목록에서 가장 많이 분 ETF의 수익률이에요. 다만 그 값이 이보다 작으면
// 이 값을 100점 기준으로 써요. 모두가 조금씩만 분 기간에 0.몇 %p 차이가 수십 점 차이로 부풀지 않게 해요.
const MIN_PROFIT_SCALE = 0.2;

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
  const finite = Number.isFinite;
  if (!finite(settings.dailyAmountKrw) || !(settings.dailyAmountKrw > 0)) throw new Error("매일 모으는 금액(dailyAmountKrw)은 0보다 큰 숫자여야 해요.");
  if (!finite(settings.worstFloor) || !(settings.worstFloor < 0) || settings.worstFloor < -1)
    throw new Error("worstFloor는 -1과 0 사이의 수익률이어야 해요(예: -50%는 -0.5).");
  if (!finite(settings.minHistoryYears) || settings.minHistoryYears < 0) throw new Error("minHistoryYears는 0 이상의 숫자여야 해요.");
  if (!finite(settings.maxWindowYears) || settings.maxWindowYears < 1) throw new Error("maxWindowYears는 1 이상의 숫자여야 해요.");
}

// 계산 오차로 생긴 아주 작은 음수(-0.0000000001 같은)를 손해로 세지 않게 해요.
const isLoss = (ret) => ret < -1e-9;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const maxOf = (list) => list.reduce((a, b) => (a > b ? a : b));
const minOf = (list) => list.reduce((a, b) => (a < b ? a : b));
const daysBetween = (from, to) => yearsBetween(from, to) * 365.25;
/** 가운데 값(개수가 짝수면 둘 중 큰 쪽). 문자열 날짜에도 써요. */
const median = (list) => [...list].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))[Math.floor(list.length / 2)];

function hasJump(closes) {
  for (let i = 1; i < closes.length; i++) {
    const ratio = closes[i] / closes[i - 1];
    if (ratio > MAX_DAILY_JUMP || ratio < 1 / MAX_DAILY_JUMP) return true;
  }
  return false;
}

/** 여러 날짜 목록에서, 모두가 겹치는 기간 안의 날짜 중 모두에 있는 날짜만. */
function commonDates(lists) {
  const start = maxOf(lists.map((l) => l[0]));
  const end = minOf(lists.map((l) => l.at(-1)));
  const sets = lists.slice(1).map((l) => new Set(l));
  return lists[0].filter((d) => d >= start && d <= end && sets.every((set) => set.has(d)));
}

/** 값이 클수록 좋은 기준의 등수(1이 가장 좋음). 같은 값은 같은 등수. */
function toRanks(values) {
  return values.map((v) => 1 + values.filter((o) => o > v).length);
}

/**
 * 세 기준의 점수(0~100).
 * - profit: 100점 기준(profitScale) 대비 수익률의 비율. 손해면 0점.
 * - steady: 시작 달을 바꿔 봤을 때 손해 없이 끝난 비율 그대로.
 * - worst : 가장 나빴던 경우가 손해 없음이면 100점, worstFloor(예: -50%) 이하면 0점.
 */
function toPoints(item, profitScale, worstFloor) {
  return {
    profit: clamp(item.total.ret / profitScale, 0, 1) * 100,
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
  // isFake: false가 분명히 적혀 있지 않으면 가짜로 봐요.
  const source = { id: market.source?.id || "unknown", isFake: market.source?.isFake !== false };
  const amount = settings.dailyAmountKrw;
  const minHistoryYears = Math.max(MIN_OVERLAP_YEARS, settings.minHistoryYears);
  const excluded = [];
  const exclude = (e, reason) => excluded.push({ ...e.meta, reason, years: e.years, firstDate: e.raw[0] || null });
  const drop = (test, reason) => {
    pool = pool.filter((e) => !test(e) || (exclude(e, reason), false));
  };

  // 1) 원화 가격으로 바꿔요. years는 환율과 상관없이 가격 기록 자체의 길이예요.
  let pool = market.series.map((s) => ({
    meta: { id: s.id, title: s.title || s.id, subtitle: s.subtitle || "" },
    raw: s.dates,
    closes: s.closes,
    krw: toKrwPrices(s, market.fx),
    years: s.dates.length >= 2 ? yearsBetween(s.dates[0], s.dates.at(-1)) : 0,
  }));

  // 2) 순위에 넣을 수 없는 종목은 빼고 이유와 함께 따로 알려 줘요.
  drop((e) => e.raw.length < 2, "empty");
  drop((e) => hasJump(e.closes), "suspect");
  if (pool.length) {
    // 대부분의 종목보다 기록이 일찍 끊긴 종목
    const usualLast = median(pool.map((e) => e.raw.at(-1)));
    drop((e) => daysBetween(e.raw.at(-1), usualLast) > STALE_DAYS, "stale");
  }
  drop((e) => e.years < minHistoryYears, "short");
  drop((e) => e.krw.dates.length < 2, "no-fx");

  // 3) 모두가 함께 거래된 날만 남겨요(겹치는 기간). 맞지 않는 종목이 있으면 빼고 다시 맞춰요.
  let dates = [];
  let limitedBy = [];
  let periodYears = 0;
  let skippedDays = 0;
  let fxLimited = null;
  for (;;) {
    if (!pool.length) return { ok: false, source, reason: "no-eligible", excluded, minHistoryYears };
    const start = maxOf(pool.map((e) => e.krw.dates[0]));
    const end = minOf(pool.map((e) => e.krw.dates.at(-1)));
    const inPeriod = (d) => d >= start && d <= end;
    // 다른 종목들에 비해 빠진 날이 많은 종목
    const counts = pool.map((e) => e.krw.dates.filter(inPeriod).length);
    const usualCount = median(counts);
    const sparse = pool.filter((_, k) => counts[k] < usualCount * MIN_COVERAGE);
    if (sparse.length) {
      sparse.forEach((e) => exclude(e, "sparse"));
      pool = pool.filter((e) => !sparse.includes(e));
      continue;
    }
    dates = commonDates(pool.map((e) => e.krw.dates));
    periodYears = dates.length >= 2 ? yearsBetween(dates[0], dates.at(-1)) : 0;
    skippedDays = new Set(pool.flatMap((e) => e.krw.dates.filter(inPeriod))).size - dates.length;

    // 환율 기록이 모자라서 계산에서 빠진 날이 있으면 알려 줘요.
    const fxDropped = commonDates(pool.map((e) => e.raw)).length - dates.length;
    fxLimited = fxDropped > 0 ? { droppedDays: fxDropped, start: market.fx.dates[0], end: market.fx.dates.at(-1) } : null;

    // 겹치는 기간을 줄인(가장 늦게 시작한) 종목. 모두 같은 날 시작했으면 비워 둬요.
    const firstDates = pool.map((e) => e.krw.dates[0]);
    const late = firstDates.every((d) => d === firstDates[0]) ? [] : pool.filter((e) => e.krw.dates[0] === start);
    limitedBy = late.map((e) => e.meta.title);

    if (periodYears >= MIN_OVERLAP_YEARS) break;
    // 겹치는 기간이 너무 짧으면 가장 늦게 시작한 종목을 빼고 다시 맞춰 봐요.
    if (late.length && late.length < pool.length && !fxLimited) {
      late.forEach((e) => exclude(e, "overlap"));
      pool = pool.filter((e) => !late.includes(e));
      continue;
    }
    return { ok: false, source, reason: "short-overlap", excluded, periodYears, limitedBy, fxLimited, minHistoryYears };
  }
  const eligible = pool;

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
  if (!windowCount) return { ok: false, source, reason: "short-overlap", excluded, periodYears, limitedBy, fxLimited, minHistoryYears };

  // 6) 세 기준을 0~100점으로 바꿔 비중대로 합쳐요.
  const weights = settings.weights;
  const weightSum = CRITERIA.reduce((s, c) => s + weights[c], 0);
  // 100점 기준: 가장 많이 분 ETF의 수익률. 너무 작으면 MIN_PROFIT_SCALE을 써요.
  const profitScale = Math.max(maxOf(items.map((it) => it.total.ret)), MIN_PROFIT_SCALE);
  const ranks = {
    profit: toRanks(items.map((it) => it.total.ret)),
    steady: toRanks(items.map((it) => it.windows.okShare)),
    // 손해가 없었던 종목끼리는 점수(100점)가 같으니 등수도 같게 해요.
    worst: toRanks(items.map((it) => (isLoss(it.windows.worst.ret) ? it.windows.worst.ret : 0))),
  };
  items.forEach((it, k) => {
    it.points = toPoints(it, profitScale, settings.worstFloor);
    it.ranks = { profit: ranks.profit[k], steady: ranks.steady[k], worst: ranks.worst[k] };
    it.score = CRITERIA.reduce((s, c) => s + it.points[c] * weights[c], 0) / weightSum;
  });
  items.sort((a, b) => b.score - a.score || b.total.ret - a.total.ret || (a.id < b.id ? -1 : 1));
  items.forEach((it, k) => (it.rank = k + 1));

  return {
    ok: true,
    // 실제 시세라고 분명히 적혀 있지 않으면(isFake: false) 가짜로 다뤄요. 표시가 빠져서 가짜가 진짜처럼 보이는 일을 막아요.
    source,
    amount,
    dates,
    // skippedDays: 겹치는 기간 안에서 일부 종목만 거래돼 계산에서 뺀 날 수
    period: { start: dates[0], end: dates.at(-1), years: periodYears, days: dates.length, skippedDays },
    limitedBy,
    // 환율 기록이 모자라 뺀 날이 있으면 { droppedDays, start, end }(환율 기록의 처음과 끝), 없으면 null
    fxLimited,
    windowYears,
    windowCount,
    weights,
    worstFloor: settings.worstFloor,
    profitScale,
    minHistoryYears,
    items,
    excluded,
  };
}
