// 자세히 보기의 그래프: 넣은 돈과 평가 금액이 시간에 따라 어떻게 변했는지.
// 외부 라이브러리 없이 SVG로 그려요. 마우스·터치·키보드(←/→)로 날짜별 값을 볼 수 있어요.

import { h, s } from "./dom.js";
import { formatKrw, formatKrwShort, formatPct, formatDate, direction } from "./format.js";

const HEIGHT = 260;
const PAD = { top: 18, right: 14, bottom: 26, left: 14 };
// 그래프가 이보다 좁으면 날짜별 값을 떠 있는 상자 대신 그래프 위 한 칸에 보여 줘요(손가락에 가리지 않게).
const NARROW = 440;
const HINT = "그래프를 누르거나 문지르면 그날의 값이 보여요.";

/** 눈금 3~6개가 나오는 보기 좋은 간격 */
export function niceStep(max) {
  const rough = max / 5;
  const pow = 10 ** Math.floor(Math.log10(rough));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= rough) return m * pow;
  return 10 * pow;
}

/**
 * @param {{dates: string[], invested: number[], value: number[], fake?: boolean}} data
 * @returns {HTMLElement} 그래프가 든 figure
 */
export function createChart(data) {
  const { dates, invested, value, fake = false } = data;
  const n = dates.length;
  const last = n - 1;

  const plot = h("div", { class: "chart-plot" });
  const tip = h("div", { class: "chart-tip", hidden: true });
  // 키보드로 날짜를 옮길 때만 화면 낭독기에 읽어 주는 칸(마우스를 움직일 때마다 읽지 않게 따로 둬요).
  const spoken = h("p", { class: "visually-hidden", "aria-live": "polite", "aria-atomic": "true" });
  plot.append(tip, spoken);

  const figure = h(
    "figure",
    { class: "chart" },
    h(
      "figcaption",
      { class: "chart-legend" },
      h("span", { class: "key key-value" }, h("i", {}), "평가 금액(그날 팔면 받는 돈)"),
      h("span", { class: "key key-invested" }, h("i", {}), "넣은 돈"),
    ),
    plot,
    yearTable(data),
  );

  let svg = null;
  let geom = null;
  let active = null;
  let narrow = false;

  function draw() {
    const width = Math.max(280, Math.floor(plot.clientWidth || 600));
    narrow = width < NARROW;
    plot.classList.toggle("is-narrow", narrow);
    const innerW = width - PAD.left - PAD.right;
    const innerH = HEIGHT - PAD.top - PAD.bottom;
    const maxVal = Math.max(...value, invested[last]);
    const step = niceStep(maxVal);
    const top = Math.ceil(maxVal / step) * step;
    const x = (i) => PAD.left + (last ? (i / last) * innerW : 0);
    const y = (v) => PAD.top + innerH - (v / top) * innerH;
    geom = { width, innerW, x, y };

    const stride = Math.max(1, Math.ceil(n / 500));
    const idx = [];
    for (let i = 0; i < n; i += stride) idx.push(i);
    if (idx.at(-1) !== last) idx.push(last);
    const line = (arr) => idx.map((i, k) => `${k ? "L" : "M"}${x(i).toFixed(1)},${y(arr[i]).toFixed(1)}`).join("");

    const grid = [];
    for (let v = 0; v <= top + step / 2; v += step) {
      grid.push(
        s("line", { class: v === 0 ? "axis" : "grid", x1: PAD.left, x2: width - PAD.right, y1: y(v), y2: y(v) }),
        v > 0 && s("text", { class: "tick", x: PAD.left + 2, y: y(v) - 5 }, formatKrwShort(v)),
      );
    }

    // 해가 바뀌는 자리에 눈금. 좁으면 한 해씩 건너뛰어요.
    const yearMarks = [];
    for (let i = 1; i < n; i++) {
      if (dates[i].slice(0, 4) !== dates[i - 1].slice(0, 4)) yearMarks.push(i);
    }
    const skip = Math.max(1, Math.ceil((yearMarks.length * 46) / innerW));
    const ticks = yearMarks
      .filter((_, k) => (yearMarks.length - 1 - k) % skip === 0)
      .filter((i) => x(i) > PAD.left + 16 && x(i) < width - PAD.right - 16)
      .map((i) => [
        s("line", { class: "axis", x1: x(i), x2: x(i), y1: PAD.top + innerH, y2: PAD.top + innerH + 4 }),
        s("text", { class: "tick tick-x", x: x(i), y: HEIGHT - 6, "text-anchor": "middle" }, dates[i].slice(0, 4)),
      ]);

    const cross = s(
      "g",
      { class: "cross", visibility: "hidden" },
      s("line", { class: "cross-line", y1: PAD.top, y2: PAD.top + innerH }),
      s("circle", { class: "dot dot-invested", r: 4 }),
      s("circle", { class: "dot dot-value", r: 4.5 }),
    );

    const next = s(
      "svg",
      {
        class: "chart-svg",
        width,
        height: HEIGHT,
        viewBox: `0 0 ${width} ${HEIGHT}`,
        role: "img",
        tabindex: 0,
        "aria-label":
          (fake ? "가짜 데이터. " : "") +
          `${formatDate(dates[0])}부터 ${formatDate(dates[last])}까지 넣은 돈과 평가 금액 그래프. ` +
          `마지막 날 넣은 돈 ${formatKrw(invested[last])}, 평가 금액 ${formatKrw(value[last])}. ` +
          "왼쪽·오른쪽 화살표 키로 한 달쯤씩 옮겨 가며 값을 볼 수 있어요. 아래 표에도 같은 숫자가 있어요.",
      },
      grid,
      ticks,
      s("path", { class: "area", d: `${line(value)}L${x(last).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z` }),
      s("path", { class: "line line-invested", d: line(invested) }),
      s("path", { class: "line line-value", d: line(value) }),
      s("circle", { class: "dot dot-invested", cx: x(last), cy: y(invested[last]), r: 3.5 }),
      s("circle", { class: "dot dot-value", cx: x(last), cy: y(value[last]), r: 4.5 }),
      cross,
    );

    next.addEventListener("pointermove", (ev) => show(indexAt(ev)));
    next.addEventListener("pointerdown", (ev) => show(indexAt(ev)));
    next.addEventListener("pointerleave", (ev) => {
      if (ev.pointerType === "mouse") hide();
    });
    next.addEventListener("focus", () => {
      if (active === null) show(last);
    });
    next.addEventListener("blur", hide);
    next.addEventListener("keydown", (ev) => {
      // 한 번에 거래일 21일(한 달쯤)씩. 기록이 짧으면 더 잘게 옮겨요.
      const jump = Math.max(1, Math.min(21, Math.round(n / 20)));
      const moves = { ArrowLeft: -jump, ArrowRight: jump, Home: -n, End: n };
      if (ev.key === "Escape") return hide();
      if (!(ev.key in moves)) return;
      ev.preventDefault();
      const i = Math.min(last, Math.max(0, (active ?? last) + moves[ev.key]));
      show(i);
      spoken.textContent =
        `${fake ? "가짜 데이터. " : ""}${formatDate(dates[i])}, 평가 금액 ${formatKrw(value[i])}, 넣은 돈 ${formatKrw(invested[i])}, ` +
        `수익률 ${formatPct(value[i] / invested[i] - 1)}`;
    });

    // 다시 그려도 보고 있던 날짜와 키보드 초점은 그대로 둬요.
    const keep = active;
    const hadFocus = Boolean(svg) && document.activeElement === svg;
    if (svg) svg.replaceWith(next);
    else plot.prepend(next);
    svg = next;
    if (hadFocus) next.focus({ preventScroll: true });
    if (keep !== null) show(keep);
    else hide();
  }

  function indexAt(ev) {
    const box = svg.getBoundingClientRect();
    // 그림이 줄어들어 보일 때(아주 좁은 화면)도 누른 자리와 날짜가 맞도록 비율을 되돌려요.
    const scale = box.width ? geom.width / box.width : 1;
    const ratio = ((ev.clientX - box.left) * scale - PAD.left) / geom.innerW;
    return Math.min(last, Math.max(0, Math.round(ratio * last)));
  }

  function show(i) {
    active = i;
    const { x, y, width } = geom;
    const cross = svg.querySelector(".cross");
    cross.setAttribute("visibility", "visible");
    const lineEl = cross.querySelector(".cross-line");
    lineEl.setAttribute("x1", x(i));
    lineEl.setAttribute("x2", x(i));
    const [dotInv, dotVal] = cross.querySelectorAll("circle");
    dotInv.setAttribute("cx", x(i));
    dotInv.setAttribute("cy", y(invested[i]));
    dotVal.setAttribute("cx", x(i));
    dotVal.setAttribute("cy", y(value[i]));

    const ret = value[i] / invested[i] - 1;
    tip.replaceChildren(
      h("p", { class: "tip-date" }, formatDate(dates[i]), fake ? h("span", { class: "fake-tag" }, "가짜") : null),
      h("p", { class: "tip-row" }, h("i", { class: "tip-key tip-key-value" }), "평가 금액 ", h("b", {}, formatKrw(value[i]))),
      h("p", { class: "tip-row" }, h("i", { class: "tip-key tip-key-invested" }), "넣은 돈 ", h("b", {}, formatKrw(invested[i]))),
      h("p", { class: `tip-ret ${direction(ret)}` }, formatPct(ret)),
    );
    tip.hidden = false;
    if (narrow) {
      tip.style.left = "";
      return;
    }
    const tipW = tip.offsetWidth || 170;
    const leftSide = x(i) > width / 2;
    const px = leftSide ? x(i) - tipW - 12 : x(i) + 12;
    tip.style.left = `${Math.min(width - tipW - 4, Math.max(4, px))}px`;
  }

  function hide() {
    active = null;
    svg?.querySelector(".cross")?.setAttribute("visibility", "hidden");
    // 좁은 화면에서는 자리를 비우지 않고 안내 글을 보여 줘요(그래프가 위아래로 움직이지 않게).
    tip.hidden = !narrow;
    tip.style.left = "";
    if (narrow) tip.replaceChildren(h("p", { class: "tip-hint" }, HINT));
  }

  let lastWidth = 0;
  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => {
      const w = Math.floor(plot.clientWidth);
      if (w && w !== lastWidth) {
        lastWidth = w;
        draw();
      }
    }).observe(plot);
  }
  // 화면에 붙기 전에도 한 번 그려 둬요(크기를 모르면 기본 폭).
  draw();
  return figure;
}

/** 그래프의 숫자를 표로도 볼 수 있게: 해마다 마지막 거래일 기준 */
function yearTable({ dates, invested, value, fake = false }) {
  const rows = [];
  for (let i = 0; i < dates.length; i++) {
    const isYearEnd = i === dates.length - 1 || dates[i + 1].slice(0, 4) !== dates[i].slice(0, 4);
    if (!isYearEnd) continue;
    const ret = value[i] / invested[i] - 1;
    rows.push(
      h(
        "tr",
        {},
        h("th", { scope: "row" }, i === dates.length - 1 ? "지금" : `${dates[i].slice(0, 4)}년 말`),
        h("td", {}, formatKrw(invested[i])),
        h("td", {}, formatKrw(value[i])),
        h("td", { class: direction(ret) }, formatPct(ret)),
      ),
    );
  }
  return h(
    "details",
    { class: "chart-table" },
    h("summary", {}, "해마다 숫자로 보기", fake ? h("span", { class: "fake-tag" }, "가짜") : null),
    h(
      "div",
      { class: "table-scroll" },
      h(
        "table",
        {},
        h("thead", {}, h("tr", {}, ...["언제", "넣은 돈", "평가 금액", "수익률"].map((t) => h("th", { scope: "col" }, t)))),
        h("tbody", {}, rows),
      ),
    ),
  );
}
