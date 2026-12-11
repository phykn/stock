// 화면 조각을 만드는 작은 도우미. 글자는 항상 textContent로 넣어서 데이터에 섞인 태그가 실행되지 않게 해요.

const SVG_NS = "http://www.w3.org/2000/svg";

function build(el, props, children) {
  for (const [key, val] of Object.entries(props || {})) {
    if (val === null || val === undefined || val === false) continue;
    if (key === "class") el.setAttribute("class", val);
    else if (key === "text") el.textContent = val;
    else if (key.startsWith("on")) el.addEventListener(key.slice(2).toLowerCase(), val);
    else el.setAttribute(key, val === true ? "" : String(val));
  }
  for (const child of children.flat(Infinity)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child.nodeType ? child : document.createTextNode(String(child)));
  }
  return el;
}

/** HTML 요소 만들기: h("p", { class: "note" }, "글자") */
export function h(tag, props, ...children) {
  return build(document.createElement(tag), props, children);
}

/** SVG 요소 만들기 */
export function s(tag, props, ...children) {
  return build(document.createElementNS(SVG_NS, tag), props, children);
}
