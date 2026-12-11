// 화면 둘: 순위 목록(renderRanking)과 자세히 보기(renderDetail).
// 둘 다 analyze() 결과를 받아 화면 조각을 돌려줘요.

import { h } from "./dom.js";
import { createChart } from "./chart.js";
import { reasonFor } from "./reason.js";
import { dcaTimeline } from "../core/dca.js";
import { formatKrw, formatWon, formatPct, formatDate, formatMonth, formatSpan, direction } from "./format.js";

/** 가짜 데이터일 때 화면마다 붙는 안내 띠 */
function fakeBanner(result, { short = false } = {}) {
  if (!result.source?.isFake) return null;
  const names = result.source.pendingNames || [];
  return h(
    "aside",
    { class: "fake-banner", role: "note" },
    h("strong", {}, "가짜 데이터로 보는 중"),
    h(
      "p",
      {},
      short
        ? "이 화면의 숫자는 연습용으로 지어낸 값이에요. 실제 ETF 성적이 아니에요."
        : "지금 화면의 숫자와 순위는 연습용으로 지어낸 값이에요. 실제 ETF 성적이 아니니 이걸 보고 투자를 정하지 마세요.",
    ),
    !short && names.length
      ? h("p", { class: "fake-next" }, `실제 시세를 연결하면 ${names.join(", ")}의 순위로 바뀌어요.`)
      : null,
  );
}

function fakeTag(result) {
  return result.source?.isFake ? h("span", { class: "fake-tag" }, "가짜") : null;
}

function amountLabel(result) {
  return formatKrw(result.amount);
}

function periodText(result) {
  return `${formatMonth(result.period.start)}부터 ${formatMonth(result.period.end)}까지(${formatSpan(result.period.years)})`;
}

function retSpan(ratio, cls = "") {
  return h("span", { class: `ret ${direction(ratio)} ${cls}`.trim() }, formatPct(ratio));
}

/** 계산을 못 한 경우의 안내 화면 */
export function renderProblem(result) {
  const message =
    result.reason === "no-eligible"
      ? "비교할 만큼 기록이 긴 ETF가 없어요. 목록(src/etfs.js)을 확인해 주세요."
      : "ETF들의 기록이 겹치는 기간이 2년보다 짧아서 비교하지 못했어요. 최근에 생긴 ETF를 목록에서 빼면 볼 수 있어요.";
  return h(
    "main",
    { class: "page" },
    h("header", { class: "masthead" }, h("h1", {}, "뭘 모을까?")),
    h("p", { class: "problem" }, message),
    excludedNote(result),
  );
}

function excludedNote(result, minYears) {
  if (!result.excluded?.length) return null;
  return h(
    "section",
    { class: "excluded" },
    h("h2", {}, "아직 비교하지 않은 ETF"),
    h(
      "p",
      {},
      minYears ? `기록이 ${minYears}년보다 짧아서 순위에 넣지 않았어요: ` : "기록이 짧아서 순위에 넣지 않았어요: ",
      result.excluded.map((e) => `${e.title}(${e.years > 0 ? formatSpan(e.years) : "기록 없음"})`).join(", "),
    ),
  );
}

/** 첫 화면: 모으기 좋았던 1~3위 + 전체 순위 */
export function renderRanking(result, settings, { onOpen }) {
  const count = result.items.length;
  const top = result.items.slice(0, settings.topCount).filter((it) => it.total.ret > 0);
  const pct = weightPercents(result.weights);

  const podium = top.length
    ? h(
        "ol",
        { class: "podium" },
        top.map((it) =>
          h(
            "li",
            { class: `pick pick-${it.rank}` },
            h(
              "button",
              { class: "pick-button", type: "button", onClick: () => onOpen(it.id) },
              h("span", { class: "stamp", "aria-hidden": "true" }, `${it.rank}위`),
              h(
                "span",
                { class: "pick-head" },
                h("span", { class: "visually-hidden" }, `${it.rank}위 `),
                h("span", { class: "pick-name" }, it.title),
                fakeTag(result),
                it.subtitle ? h("span", { class: "pick-sub" }, it.subtitle) : null,
              ),
              retSpan(it.total.ret, "pick-ret"),
              h("span", { class: "pick-money" }, `넣은 돈 ${formatKrw(it.total.invested)} → 지금 ${formatKrw(it.total.value)}`),
              h("span", { class: "pick-reason" }, reasonFor(it, count)),
              h("span", { class: "more" }, "자세히 보기"),
            ),
          ),
        ),
      )
    : h("p", { class: "problem" }, "이 기간에는 모아서 이익이 난 ETF가 없었어요. 아래 전체 순위를 참고하세요.");

  return h(
    "main",
    { class: "page" },
    h(
      "header",
      { class: "masthead" },
      h("p", { class: "eyebrow" }, `매일 ${amountLabel(result)} 적립 비교`),
      h("h1", {}, "뭘 모을까?"),
      h("p", { class: "lede" }, `ETF ${count}개를 ${periodText(result)} 매일 ${amountLabel(result)}씩 똑같이 모았다고 치고 비교했어요.`),
    ),
    fakeBanner(result),
    h("section", { class: "top" }, h("h2", {}, top.length > 1 ? "모으기 좋았던 ETF" : "가장 모으기 좋았던 ETF"), podium),
    h(
      "section",
      { class: "ledger" },
      h("h2", {}, "전체 순위"),
      h(
        "ol",
        { class: "rows" },
        result.items.map((it) =>
          h(
            "li",
            {},
            h(
              "button",
              { class: "row", type: "button", onClick: () => onOpen(it.id) },
              h("span", { class: "row-rank" }, String(it.rank)),
              h(
                "span",
                { class: "row-main" },
                h("span", { class: "row-name" }, it.title, fakeTag(result)),
                h("span", { class: "row-sub" }, `지금 ${formatKrw(it.total.value)} · 종합 ${Math.round(it.score)}점`),
              ),
              retSpan(it.total.ret, "row-ret"),
              h("span", { class: "chev", "aria-hidden": "true" }, "›"),
            ),
          ),
        ),
      ),
      h("p", { class: "ledger-note" }, `모두 넣은 돈은 ${formatKrw(result.items[0].total.invested)}으로 같아요. 수익은 빨강, 손해는 파랑이에요.`),
    ),
    excludedNote(result, settings.minHistoryYears),
    h(
      "details",
      { class: "how" },
      h("summary", {}, "순위는 이렇게 정했어요"),
      h(
        "ul",
        {},
        h("li", {}, `모든 ETF를 같은 규칙으로 계산해요. 시장이 열리는 날마다 ${amountLabel(result)}어치씩, 달러 가격에 그날 환율을 곱한 원화 가격으로 샀다고 쳐요.`),
        h(
          "li",
          {},
          `비교 기간은 모든 ETF의 기록이 겹치는 ${periodText(result)}예요.`,
          result.limitedBy.length ? ` 가장 늦게 시작한 ${result.limitedBy.join(", ")}에 맞췄어요.` : "",
        ),
        h("li", {}, `얼마나 불었나(비중 ${pct.profit}%): 비교 기간 내내 모았을 때의 수익률이에요.`),
        h(
          "li",
          {},
          `언제 시작했어도 괜찮았나(비중 ${pct.steady}%): 시작하는 달을 ${result.windowCount}번 바꿔 가며 ${result.windowYears}년씩 모아 보고, 손해 없이 끝난 비율을 봐요.`,
        ),
        h("li", {}, `가장 나빴던 때(비중 ${pct.worst}%): 그 ${result.windowCount}번 중 결과가 가장 나빴던 경우예요.`),
        h("li", {}, "세 가지를 목록 안에서 0~100점으로 매기고 비중대로 합친 점수가 높은 순서예요. 목록에 ETF를 넣거나 빼면 점수가 달라질 수 있어요."),
        h("li", {}, "간단히 참고하는 용도라 수수료와 세금은 계산에 넣지 않았어요."),
      ),
    ),
    h("p", { class: "footnote" }, "과거 기록으로 계산한 순위예요. 앞으로도 같다는 뜻은 아니에요."),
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

  return h(
    "main",
    { class: "page page-detail" },
    h("button", { class: "back", type: "button", onClick: onBack }, "‹ 순위로 돌아가기"),
    h(
      "header",
      { class: "masthead" },
      h("p", { class: "eyebrow" }, `${count}개 중 ${item.rank}위 · 종합 ${Math.round(item.score)}점`),
      h("h1", {}, item.title, fakeTag(result)),
      item.subtitle ? h("p", { class: "lede" }, item.subtitle) : null,
    ),
    fakeBanner(result, { short: true }),
    h(
      "section",
      { class: "hero" },
      h("p", { class: "hero-label" }, `${formatDate(result.period.start)}부터 매일 ${amountLabel(result)}씩 모았다면`),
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
    h("section", { class: "chart-section" }, h("h2", {}, "모은 돈은 이렇게 변했어요"), createChart({ dates: result.dates, ...timeline })),
    h(
      "section",
      { class: "stats" },
      h("h2", {}, "숫자 세 개로 보기"),
      h(
        "dl",
        { class: "tiles" },
        tile(
          "평균 매수가",
          formatWon(item.total.avgCost),
          `1주를 평균 이 값에 산 셈이에요. 지금 가격은 ${formatWon(item.total.lastPrice)}.`,
          `불어난 정도 ${count}개 중 ${item.ranks.profit}번째`,
        ),
        tile(
          "언제 시작했어도 괜찮았나",
          `${w.count}번 중 ${ok}번`,
          `시작하는 달을 바꿔 가며 ${result.windowYears}년씩 모았을 때 손해 없이 끝난 횟수예요. 열에 여덟은 ${formatPct(w.p10)}에서 ${formatPct(w.p90)} 사이였어요.`,
          `손해 없이 끝난 횟수로 ${count}개 중 ${item.ranks.steady}번째`,
        ),
        tile(
          `가장 나빴던 ${result.windowYears}년`,
          formatPct(w.worst.ret),
          `${formatMonth(w.worst.start)}에 시작해 ${result.windowYears}년 모은 경우예요.`,
          `덜 나빴던 순서로 ${count}개 중 ${item.ranks.worst}번째`,
          direction(w.worst.ret),
        ),
      ),
    ),
    h("p", { class: "footnote" }, "과거 기록으로 계산한 값이에요. 수수료와 세금은 넣지 않았어요."),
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
