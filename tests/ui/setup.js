// jsdom에 없는 것들을 채워 줘요.
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";

class FakeResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ||= FakeResizeObserver;
window.matchMedia ||= (query) => ({ matches: false, media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
window.scrollTo = () => {};
Element.prototype.scrollIntoView ||= () => {};

afterEach(() => {
  cleanup();
  location.hash = "";
  document.documentElement.removeAttribute("data-theme");
});
