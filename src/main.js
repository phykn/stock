// 앱 시작점: 데이터를 가져와 계산하고, 주소 뒤 #에 따라 화면을 골라 보여 줘요.

import { ETFS } from "./etfs.js";
import { SETTINGS } from "./settings.js";
import { loadMarket } from "./data/index.js";
import { analyze } from "./core/analyze.js";
import { h } from "./ui/dom.js";
import { renderRanking, renderDetail, renderProblem } from "./ui/views.js";

const root = document.getElementById("app");
let result = null;
let currentId = "";
// 순위에서 종목을 눌러 들어오면서 브라우저 기록에 한 칸을 쌓았는지. 쌓았으면 돌아갈 때 그 칸을 되돌려요.
let pushed = false;

function show(id, { focus = false } = {}) {
  const item = result.ok ? result.items.find((it) => it.id === id) : null;
  const cameFrom = currentId;
  currentId = item ? item.id : "";
  let view;
  if (!result.ok) view = renderProblem(result);
  else if (item) view = renderDetail(result, item, { onBack: back });
  else view = renderRanking(result, SETTINGS, { onOpen: (next) => go(next) });
  root.replaceChildren(view);
  const fake = result.ok && result.source?.isFake !== false ? " (가짜 데이터)" : "";
  document.title = item ? `${item.title} · 뭘 모을까?${fake}` : `뭘 모을까?${fake}`;
  if (!focus) return;
  // 자세히 보기에서 순위로 돌아오면 보던 줄로 되돌아가요.
  const origin = !item && cameFrom ? root.querySelector(`.row[data-id="${cameFrom}"]`) : null;
  if (origin) {
    origin.focus({ preventScroll: true });
    origin.scrollIntoView?.({ block: "center" });
    return;
  }
  window.scrollTo(0, 0);
  const heading = root.querySelector("h1");
  heading?.setAttribute("tabindex", "-1");
  heading?.focus({ preventScroll: true });
  root.scrollIntoView?.({ block: "start" });
}

function back() {
  // 종목을 눌러 들어왔으면 브라우저의 뒤로 가기와 똑같이 한 칸 돌아가요(기록이 쌓이지 않게).
  if (pushed) {
    pushed = false;
    try {
      history.back();
      return;
    } catch {
      /* 아래에서 화면만 바꿔요 */
    }
  }
  go("", { replace: true });
}

function go(id, { replace = false } = {}) {
  show(id, { focus: true });
  // 주소 뒤 #에도 남겨서 뒤로 가기와 링크 공유가 되게 해요. 막힌 환경이면 화면만 바꿔요.
  // "순위로 돌아가기"는 기록을 새로 쌓지 않고 지금 주소만 바꿔요.
  try {
    if (idFromHash() === id) return;
    if (replace) location.replace(`#${id}`);
    else {
      location.hash = id;
      pushed = idFromHash() === id;
    }
  } catch {
    /* 주소를 못 바꿔도 화면은 이미 바뀌었어요 */
  }
}

function idFromHash() {
  try {
    return decodeURIComponent(location.hash.replace(/^#/, ""));
  } catch {
    return "";
  }
}

async function start() {
  try {
    const market = await loadMarket(ETFS, SETTINGS);
    result = analyze(market, SETTINGS);
    show(idFromHash());
  } catch (err) {
    root.replaceChildren(
      h(
        "main",
        { class: "page" },
        h("header", { class: "masthead" }, h("h1", {}, "뭘 모을까?")),
        h("p", { class: "problem" }, `데이터를 불러오거나 계산하지 못했어요. ${err?.message || ""}`),
      ),
    );
    return;
  }
  const onNav = () => {
    const id = idFromHash();
    if (id !== currentId) {
      pushed = false;
      show(id, { focus: true });
    }
  };
  window.addEventListener("hashchange", onNav);
}

start();
