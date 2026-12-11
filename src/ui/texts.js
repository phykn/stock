// 화면에 쓰는 문장을 만드는 곳. 화면 부품과 떼어 두어서 문장만 따로 확인할 수 있어요.
import { formatKrwExact, formatMonth, formatPct, formatSpan } from "./format.js";

export const isFake = (result) => result.source?.isFake !== false;

/** 화면 맨 아래 한 줄. 가짜일 때는 "과거 기록"이라고 말하지 않아요. */
export function footnote(result) {
  return isFake(result) ? "지어낸 값으로 계산했어요. 실제 ETF 결과가 아니에요." : "과거 기록으로 계산했어요. 앞으로도 같다는 뜻은 아니에요.";
}

const EXCLUDED_REASONS = [
  ["short", (r) => `기록이 ${r.minHistoryYears ? `${r.minHistoryYears}년보다 ` : ""}짧아요`],
  ["stale", () => "기록이 다른 ETF보다 일찍 끊겼어요"],
  ["overlap", () => "다른 ETF와 겹치는 기간이 2년보다 짧아요"],
  ["sparse", () => "기록이 빠진 날이 많아요"],
  ["suspect", () => "가격이 하루 사이에 너무 크게 바뀐 날이 있어요(가격 기록이 잘못됐을 수 있어요)"],
  ["no-fx", () => "같은 기간의 환율 기록이 없어요"],
  ["empty", () => "쓸 수 있는 기록이 없어요"],
];

/** 순위에서 뺀 ETF를 이유별로 묶은 문장들 */
export function excludedLines(result) {
  const excluded = result.excluded || [];
  const known = new Set(EXCLUDED_REASONS.map(([reason]) => reason));
  const lines = [];
  for (const [reason, label] of EXCLUDED_REASONS) {
    const list = excluded.filter((e) => e.reason === reason);
    if (!list.length) continue;
    const names = list.map((e) => (reason === "short" && e.years > 0 ? `${e.title}(${formatSpan(e.years)})` : e.title));
    lines.push(`${label(result)}: ${names.join(", ")}`);
  }
  const other = excluded.filter((e) => !known.has(e.reason));
  if (other.length) lines.push(`계산에 쓸 수 없었어요: ${other.map((e) => e.title).join(", ")}`);
  return lines;
}

/** 순위를 내지 못했을 때의 안내 */
export function problemMessage(result) {
  if (result.reason === "short-overlap") {
    let message = "함께 비교할 수 있는 기간이 너무 짧아서(2년 미만) 순위를 내지 못했어요.";
    if (result.fxLimited) message += " 환율 기록이 없는 날이 많아요.";
    else if (result.limitedBy?.length) message += ` 가장 늦게 시작한 ETF: ${result.limitedBy.join(", ")}`;
    return message;
  }
  return result.excluded?.length ? "비교할 수 있는 ETF가 없어요." : "비교할 ETF가 없어요. 목록(src/etfs.js)에 ETF를 넣어 주세요.";
}

export function weightPercents(weights) {
  const sum = weights.profit + weights.steady + weights.worst;
  return {
    profit: Math.round((weights.profit / sum) * 100),
    steady: Math.round((weights.steady / sum) * 100),
    worst: Math.round((weights.worst / sum) * 100),
  };
}

/** 세 기준이 무엇인지. 아이콘 옆에 붙는 쉬운 설명이에요(몇 점이 100점인지는 scoreLines에 있어요). */
export function criteriaTexts(result) {
  const pct = weightPercents(result.weights);
  const years = result.windowYears;
  return {
    profit: { title: "얼마나 불었나", weight: `점수의 ${pct.profit}%`, body: "처음부터 끝까지 모았을 때 돈이 얼마나 불었는지 봐요." },
    steady: {
      title: "언제 시작해도 괜찮았나",
      weight: `점수의 ${pct.steady}%`,
      body: `시작하는 달을 바꿔 가며 ${years}년씩 ${result.windowCount}번 모아 보고, 그중 몇 번이 손해 없이 끝났는지 봐요.`,
    },
    worst: { title: "가장 나빴을 때", weight: `점수의 ${pct.worst}%`, body: `그 ${result.windowCount}번 중 가장 나빴던 ${years}년에 얼마나 잃었는지 봐요.` },
  };
}

/** 세 기준이 각각 몇 점이 되는지. "더 자세히" 안에 들어가요. */
export function scoreLines(result) {
  const anyProfit = result.items.some((it) => it.total.ret > 0);
  return [
    anyProfit
      ? `얼마나 불었나: 수익률 ${formatPct(result.profitScale)} 이상이면 100점, 손해면 0점이에요.`
      : "얼마나 불었나: 이번에는 이익이 난 ETF가 없어서 모두 0점이에요.",
    "언제 시작해도 괜찮았나: 손해 없이 끝난 비율이 그대로 점수예요.",
    `가장 나빴을 때: 손해가 없으면 100점, ${formatPct(result.worstFloor)} 이하면 0점이에요.`,
  ];
}

/** "별점은 이렇게 매겼어요"의 "더 자세히"에 들어가는 설명 */
export function howLines(result) {
  const lines = [];
  lines.push(
    `장이 열리는 날마다 ${formatKrwExact(result.amount)}어치씩, 달러 가격에 그날 환율을 곱한 원화 가격으로 샀다고 쳐요. 1주가 안 되는 만큼도 살 수 있다고 봐요.`,
  );
  let period = `비교 기간은 ${formatMonth(result.period.start)}부터 ${formatMonth(result.period.end)}까지 ${formatSpan(result.period.years)}이에요. 모든 ETF가 함께 거래된 날만 계산해요.`;
  if (result.limitedBy.length) period += ` 시작은 가장 늦게 생긴 ${result.limitedBy.join(", ")}에 맞췄어요.`;
  if (result.period.skippedDays) period += ` 일부 ETF만 거래된 ${result.period.skippedDays.toLocaleString("ko-KR")}일은 뺐어요.`;
  if (result.fxLimited) period += ` 환율 기록이 없는 ${result.fxLimited.droppedDays.toLocaleString("ko-KR")}일${result.period.skippedDays ? "도" : "은"} 뺐어요.`;
  lines.push(period);
  lines.push(...scoreLines(result));
  lines.push("세 점수를 비중대로 합친 점수(100점 만점)가 높은 순서예요. 별은 20점에 하나씩, 반 개 단위로 보여 줘요.");
  lines.push(
    `1위는 맨 위에 크게 보여 줘요. 다만 이익이 났고 ${result.windowYears}년씩 모아 본 ${result.windowCount}번 중 절반 이상이 손해 없이 끝났을 때만이에요.`,
  );
  if (result.windowCount > 1) lines.push(`시작하는 달을 바꿔 본 ${result.windowCount}번은 서로 기간이 많이 겹쳐요. 같은 시기를 조금씩 옮겨 본 것이에요.`);
  lines.push("그래프에서 점선은 그때까지 넣은 돈, 실선은 그때그때의 가치예요. 두 선의 틈이 번 돈(또는 잃은 돈)이에요.");
  lines.push("수수료, 세금, 환전 비용은 넣지 않았어요. 배당은 가격에 이미 반영돼 있다고 봐요(배당을 다시 투자한 셈이에요).");
  lines.push("수익은 빨강, 손해는 파랑이에요.");
  return lines;
}

/** 그래프 아래 표: 해마다 마지막 거래일의 숫자 */
export function yearRows(dates, invested, value) {
  const rows = [];
  for (let i = 0; i < dates.length; i++) {
    const last = i === dates.length - 1;
    if (!last && dates[i + 1].slice(0, 4) === dates[i].slice(0, 4)) continue;
    rows.push({ key: dates[i], label: last ? "마지막 날" : `${dates[i].slice(0, 4)}년 말`, invested: invested[i], value: value[i], ret: value[i] / invested[i] - 1 });
  }
  return rows;
}

/** 그림에 쓸 만큼만 점을 골라요(마지막 점은 꼭 넣어요). */
export function thin(length, target) {
  const step = Math.max(1, Math.ceil(length / target));
  const picks = [];
  for (let i = 0; i < length; i += step) picks.push(i);
  if (length && picks[picks.length - 1] !== length - 1) picks.push(length - 1);
  return picks;
}
