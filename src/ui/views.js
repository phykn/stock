// 화면 둘: 순위 목록(renderRanking)과 자세히 보기(renderDetail).
// 둘 다 analyze() 결과를 받아 화면 조각을 돌려줘요.

import { h } from "./dom.js";
import { createChart } from "./chart.js";
import { reasonFor } from "./reason.js";
import { dcaTimeline } from "../core/dca.js";
import { formatKrw, formatKrwExact, formatWon, formatPct, formatDate, formatMonth, formatSpan, direction, ordinal } from "./format.js";

// 실제 시세라고 분명히 적혀 있지 않으면 가짜로 다뤄요.
const isFake = (result) => result.source?.isFake !== false;

// 맨 위에 크게 보여 주려면, 시작 달을 바꿔 가며 모아 본 경우의 적어도 이 비율은 손해 없이 끝났어야 해요.
const MIN_OK_SHARE_FOR_TOP = 0.5;

/** 가짜 데이터일 때 화면마다 붙는 안내 띠 */
function fakeBanner(result) {
  if (!isFake(result)) return null;
  return h(
    "aside",
    { class: "fake-banner", role: "note" },
    h("strong", {}, "가짜 데이터로 보는 중"),
    h("p", {}, "숫자와 순위는 연습용으로 지어낸 값이에요. 실제 ETF 성적이 아니에요."),
  );
}

function fakeTag(result) {
  return isFake(result) ? h("span", { class: "fake-tag" }, "가짜") : null;
}

/** 화면 맨 아래 한 줄. 가짜일 때는 "과거 기록"이라고 말하지 않아요. */
function footnote(result, kind) {
  const [is, to] = kind === "rank" ? ["순위예요", "순위로"] : ["결과예요", "결과로"];
  return h(
    "p",
    { class: "footnote" },
    isFake(result)
      ? `지어낸 값으로 계산한 ${is}. 실제 시세를 연결하면 과거 기록으로 계산한 ${to} 바뀌어요.`
      : `과거 기록으로 계산한 ${is}. 앞으로도 같다는 뜻은 아니에요.`,
  );
}

function periodText(result) {
  return `${formatMonth(result.period.start)}부터 ${formatMonth(result.period.end)}까지(${formatSpan(result.period.years)})`;
}

function retSpan(ratio, cls = "") {
  return h("span", { class: `ret ${direction(ratio)} ${cls}`.trim() }, formatPct(ratio));
}

/** 계산을 못 한 경우의 안내 화면 */
export function renderProblem(result) {
  let message = result.excluded?.length
    ? "비교할 수 있는 ETF가 없어요. 아래 이유를 확인해 주세요."
    : "비교할 ETF가 없어요. 목록(src/etfs.js)에 ETF를 넣어 주세요.";
  if (result.reason === "short-overlap") {
    message = "함께 비교할 수 있는 기간이 너무 짧아서(2년 미만) 순위를 내지 못했어요.";
    if (result.fxLimited) message += ` 환율 기록이 ${formatMonth(result.fxLimited.start)}부터 ${formatMonth(result.fxLimited.end)}까지만 있어요.`;
    else if (result.limitedBy?.length) message += ` 가장 늦게 시작한 ETF는 ${result.limitedBy.join(", ")}예요.`;
  }
  return h(
    "main",
    { class: "page" },
    h("header", { class: "masthead" }, h("h1", {}, "뭘 모을까?")),
    h("p", { class: "problem" }, message),
    excludedNote(result),
  );
}

const EXCLUDED_REASONS = [
  ["short", (r) => `기록이 ${r.minHistoryYears ? `${r.minHistoryYears}년보다 ` : ""}짧아요`],
  ["stale", () => "기록이 다른 ETF보다 일찍 끊겼어요"],
  ["sparse", () => "기록이 빠진 날이 많아요"],
  ["suspect", () => "가격이 하루에 절반 아래로 떨어지거나 두 배 넘게 뛴 날이 있어요(분할이 반영되지 않은 기록일 수 있어요)"],
  ["no-fx", () => "같은 기간의 환율 기록이 없어요"],
  ["empty", () => "쓸 수 있는 기록이 없어요"],
];

/** 순위에서 뺀 ETF와 그 이유 */
function excludedNote(result) {
  if (!result.excluded?.length) return null;
  const lines = EXCLUDED_REASONS.map(([reason, label]) => {
    const list = result.excluded.filter((e) => e.reason === reason);
    if (!list.length) return null;
    const names = list.map((e) => (reason === "short" && e.years > 0 ? `${e.title}(${formatSpan(e.years)})` : e.title));
    return h("li", {}, `${label(result)}: ${names.join(", ")}`);
  });
  return h("section", { class: "excluded" }, h("h2", {}, "순위에 넣지 않은 ETF"), h("ul", {}, lines));
}

/** 첫 화면: 모으기 좋았던 1~3위 + 전체 순위 */
export function renderRanking(result, settings, { onOpen }) {
  const count = result.items.length;
  const amount = formatKrwExact(result.amount);
  const fake = isFake(result);
  const pct = weightPercents(result.weights);
  const anyProfit = result.items.some((it) => it.total.ret > 0);

  // 위에 크게 보여 줄 ETF: 1위부터 차례로 최대 topCount개.
  // 이익이 났고, 시작 달을 바꿔 가며 모아 본 경우의 절반 이상이 손해 없이 끝난 ETF만 보여 줘요.
  const wanted = Math.max(1, Math.floor(settings.topCount) || 1);
  const top = [];
  for (const it of result.items) {
    if (top.length >= wanted || !(it.total.ret > 0) || it.windows.okShare < MIN_OK_SHARE_FOR_TOP) break;
    top.push(it);
  }

  const podium = top.length
    ? h(
        "ol",
        { class: `podium podium-${top.length}` },
        top.map((it) =>
          h(
            "li",
            { class: `pick pick-${it.rank}` },
            h(
              "button",
              { class: "pick-button", type: "button", "data-id": it.id, onClick: () => onOpen(it.id) },
              h("span", { class: "stamp", "aria-hidden": "true" }, `${it.rank}위`),
              h(
                "span",
                { class: "pick-head" },
                h("span", { class: "visually-hidden" }, `${it.rank}위, `),
                h("span", { class: "pick-name" }, it.title),
                fakeTag(result),
                it.subtitle ? h("span", { class: "pick-sub" }, it.subtitle) : null,
              ),
              h("span", { class: "visually-hidden" }, ", 수익률 "),
              retSpan(it.total.ret, "pick-ret"),
              h("span", { class: "pick-money" }, `넣은 돈 ${formatKrw(it.total.invested)} → 지금 ${formatKrw(it.total.value)}`),
              h("span", { class: "pick-reason" }, reasonFor(it, result)),
              h("span", { class: "more" }, "자세히 보기"),
            ),
          ),
        ),
      )
    : h("p", { class: "problem" }, "이번 비교에서는 크게 보여 줄 만큼 결과가 좋았던 ETF가 없었어요. 아래 전체 순위를 참고하세요.");

  return h(
    "main",
    { class: "page" },
    h(
      "header",
      { class: "masthead" },
      h("h1", {}, "뭘 모을까?"),
      h(
        "p",
        { class: "lede" },
        fake
          ? `가짜 ETF ${count}개를 시장이 열리는 날마다 ${amount}씩, ${formatSpan(result.period.years)} 동안 똑같이 모았다고 치고 비교했어요.`
          : `ETF ${count}개를 ${periodText(result)} 시장이 열리는 날마다 ${amount}씩 똑같이 모았다고 치고 비교했어요.`,
      ),
    ),
    fakeBanner(result),
    h("section", { class: "top" }, h("h2", {}, top.length === 1 ? "가장 모으기 좋았던 ETF" : "모으기 좋았던 ETF"), podium),
    h(
      "section",
      { class: "ledger" },
      h("h2", {}, "전체 순위"),
      h("p", { class: "ledger-note" }, "수익률 순서가 아니라, 세 가지를 합친 종합 점수(100점 만점) 순서예요."),
      h(
        "ol",
        { class: "rows" },
        result.items.map((it) =>
          h(
            "li",
            {},
            h(
              "button",
              { class: "row", type: "button", "data-id": it.id, onClick: () => onOpen(it.id) },
              h("span", { class: "row-rank" }, String(it.rank), h("span", { class: "visually-hidden" }, "위, ")),
              h(
                "span",
                { class: "row-main" },
                h("span", { class: "row-name" }, it.title, fakeTag(result)),
                it.subtitle ? h("span", { class: "row-sub" }, it.subtitle) : null,
                h("span", { class: "row-sub" }, `종합 ${Math.round(it.score)}점 · 지금 ${formatKrw(it.total.value)}`),
              ),
              h("span", { class: "visually-hidden" }, ", 수익률 "),
              retSpan(it.total.ret, "row-ret"),
              h("span", { class: "chev", "aria-hidden": "true" }, "›"),
            ),
          ),
        ),
      ),
      h(
        "p",
        { class: "ledger-note" },
        `넣은 돈은 모두 ${formatKrw(result.items[0].total.invested)}으로 같고, "지금"은 ${formatDate(result.period.end)} 기준이에요. 수익은 빨강, 손해는 파랑이에요.`,
        result.limitedBy.length ? ` 비교 기간(${formatSpan(result.period.years)})은 가장 늦게 시작한 ${result.limitedBy.join(", ")}에 맞췄어요.` : "",
        result.fxLimited
          ? ` 환율 기록이 ${formatMonth(result.fxLimited.start)}부터 ${formatMonth(result.fxLimited.end)}까지만 있어서, 환율이 없는 ${result.fxLimited.droppedDays}일은 계산에서 뺐어요.`
          : "",
      ),
    ),
    excludedNote(result),
    h(
      "details",
      { class: "how" },
      h("summary", {}, "순위는 이렇게 정했어요"),
      h(
        "ul",
        {},
        h("li", {}, `모든 ETF를 같은 규칙으로 계산해요. 시장이 열리는 날마다 ${amount}어치씩, 달러 가격에 그날 환율을 곱한 원화 가격으로 샀다고 쳐요. 1주가 안 되는 만큼도 살 수 있다고 봐요.`),
        h(
          "li",
          {},
          `비교 기간은 모든 ETF의 기록이 겹치는 ${formatMonth(result.period.start)}부터 ${formatMonth(result.period.end)}까지, ${formatSpan(result.period.years)}이에요.`,
          result.limitedBy.length ? ` 가장 늦게 시작한 ${result.limitedBy.join(", ")}에 맞췄어요.` : "",
          " 모든 ETF가 함께 거래된 날만 계산해요.",
          result.period.skippedDays ? ` 일부 ETF만 거래된 ${result.period.skippedDays}일은 뺐어요.` : "",
        ),
        h(
          "li",
          {},
          `얼마나 불었나(비중 ${pct.profit}%): 비교 기간 내내 모았을 때의 수익률이에요. `,
          anyProfit ? "목록에서 가장 많이 불어난 ETF가 100점, 손해면 0점이에요." : "이익이 나야 점수가 있는데, 이번에는 이익이 난 ETF가 없어서 모두 0점이에요.",
        ),
        h(
          "li",
          {},
          `언제 시작했어도 괜찮았나(비중 ${pct.steady}%): 시작하는 달을 ${result.windowCount}번 바꿔 가며 ${result.windowYears}년씩 모아 보고, 손해 없이 끝난 비율을 그대로 점수로 써요.`,
        ),
        h(
          "li",
          {},
          `가장 나빴던 ${result.windowYears}년(비중 ${pct.worst}%): 그 ${result.windowCount}번 중 결과가 가장 나빴던 경우예요. 손해가 없으면 100점, ${formatPct(result.worstFloor)} 이하면 0점이에요.`,
        ),
        h("li", {}, "세 점수를 비중대로 합친 종합 점수(100점 만점)가 높은 순서예요."),
        h(
          "li",
          {},
          `맨 위에 크게 보여 주는 ETF는 1위부터 차례로 최대 ${wanted}개예요. 이익이 났고, ${result.windowYears}년씩 모아 본 ${result.windowCount}번 중 절반 이상이 손해 없이 끝난 ETF만 보여 줘요.`,
        ),
        h("li", {}, `시작하는 달을 바꿔 본 ${result.windowCount}번은 서로 기간이 많이 겹쳐요. 서로 다른 ${result.windowCount}번의 경험이라기보다 같은 시기를 조금씩 옮겨 본 것이에요.`),
        h("li", {}, "간단히 참고하는 용도라 수수료와 세금은 계산에 넣지 않았어요. 배당은 따로 더하지 않고, 배당이 반영된 가격을 쓴다고 봐요."),
      ),
    ),
    footnote(result, "rank"),
  );
}

function weightPercents(weights) {
  const sum = weights.profit + weights.steady + weights.worst;
  return {
    profit: Math.round((weights.profit / sum) * 100),
    steady: Math.round((weights.steady / sum) * 100),
    worst: Math.round((weights.worst / sum) * 100),
  };
}

/** 둘째 화면: 종목 하나의 그래프와 숫자 몇 개 */
export function renderDetail(result, item, { onBack }) {
  const count = result.items.length;
  const timeline = dcaTimeline(item.prices, result.amount);
  const gain = item.total.value - item.total.invested;
  const w = item.windows;
  const ok = w.count - w.lossCount;
  const rankLine = (key) => `좋은 순서로 ${count}개 중 ${ordinal(item.ranks[key])} · ${Math.round(item.points[key])}점`;

  return h(
    "main",
    { class: "page page-detail" },
    h("button", { class: "back", type: "button", onClick: onBack }, "‹ 순위로 돌아가기"),
    h(
      "header",
      { class: "masthead" },
      h("p", { class: "eyebrow" }, `${count}개 중 ${item.rank}위 · 종합 ${Math.round(item.score)}점(100점 만점)`),
      h("h1", {}, item.title, fakeTag(result)),
      item.subtitle ? h("p", { class: "lede" }, item.subtitle) : null,
    ),
    fakeBanner(result),
    h(
      "section",
      { class: "hero" },
      h("p", { class: "hero-label" }, fakeTag(result), `${formatDate(result.period.start)}부터 시장이 열리는 날마다 ${formatKrwExact(result.amount)}씩 모았다면`),
      h(
        "p",
        { class: "hero-flow" },
        h("span", { class: "hero-from" }, h("small", {}, "넣은 돈"), formatKrw(item.total.invested)),
        h("span", { class: "hero-arrow", "aria-hidden": "true" }, "→"),
        h("span", { class: "hero-to" }, h("small", {}, `지금(${formatDate(result.period.end)})`), formatKrw(item.total.value)),
      ),
      h(
        "p",
        { class: "hero-ret" },
        retSpan(item.total.ret),
        h("span", { class: "hero-gain" }, gain >= 0 ? `${formatKrw(gain)} 이익` : `${formatKrw(-gain)} 손해`),
      ),
    ),
    h(
      "section",
      { class: "chart-section" },
      h("h2", {}, "모은 돈은 이렇게 변했어요", fakeTag(result)),
      createChart({ dates: result.dates, ...timeline, fake: isFake(result) }),
    ),
    h(
      "section",
      { class: "stats" },
      h("h2", {}, "숫자 세 개로 보기", fakeTag(result)),
      h(
        "dl",
        { class: "tiles" },
        tile(
          "평균 매수가",
          formatWon(item.total.avgCost),
          `1주를 평균 이 값에 산 셈이에요. 지금 가격은 ${formatWon(item.total.lastPrice)}이에요. 둘 다 원화로 바꾼 값이에요.`,
          `불어난 정도: ${rankLine("profit")}`,
        ),
        tile(
          "언제 시작했어도 괜찮았나",
          `${w.count}번 중 ${ok}번`,
          `시작하는 달을 바꿔 가며 ${result.windowYears}년씩 모았을 때 손해 없이 끝난 횟수예요.`,
          rankLine("steady"),
        ),
        tile(
          `가장 나빴던 ${result.windowYears}년`,
          formatPct(w.worst.ret),
          `${formatMonth(w.worst.start)}에 시작해 ${result.windowYears}년 모은 경우예요.`,
          rankLine("worst"),
          direction(w.worst.ret),
        ),
      ),
    ),
    footnote(result, "value"),
  );
}

function tile(label, value, help, rankText, dir = "") {
  return h(
    "div",
    { class: "tile" },
    h("dt", {}, label),
    h("dd", {}, h("span", { class: `tile-value ${dir}`.trim() }, value), h("span", { class: "tile-help" }, help), h("span", { class: "tile-rank" }, rankText)),
  );
}
