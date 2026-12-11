import { describe, expect, test } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "../../src/ui/App.jsx";
import { makeFakeMarket } from "../../src/data/fake.js";
import { ETFS } from "../../src/etfs.js";
import { SETTINGS } from "../../src/settings.js";

const rows = () => screen.getAllByRole("button").filter((b) => b.hasAttribute("data-row"));

describe("화면", () => {
  test("순위 화면: 가짜 표시, 크게 보여 주는 카드, 전체 순위", async () => {
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    expect(screen.getByText("가짜 데이터")).toBeTruthy();
    expect(document.title).toContain("가짜 데이터");
    // 실제 종목 이름은 화면 어디에도 없어요.
    for (const etf of ETFS) expect(document.body.textContent).not.toContain(etf.ticker);
    const top = screen.getByRole("list", { name: "모으기 좋았던 ETF" });
    expect(within(top).getAllByRole("listitem").length).toBeGreaterThan(0);
    expect(rows().length).toBe(7);
    expect(rows()[0].getAttribute("aria-label")).toMatch(/^1위 가짜 /);
    expect(document.body.textContent).not.toMatch(/undefined|NaN/);
  });

  test("줄을 누르면 자세히 보기, 돌아가면 다시 순위", async () => {
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    const first = rows()[0];
    const name = first.getAttribute("data-row");
    fireEvent.click(first);
    const heading = await screen.findByRole("heading", { level: 1 });
    expect(heading.textContent).toMatch(/^가짜 /);
    expect(location.hash).toBe(`#${name}`);
    expect(screen.getByText("가짜 데이터")).toBeTruthy();
    expect(screen.getAllByText("넣은 돈").length).toBeGreaterThan(0);
    expect(screen.getByText(/평균 매수가/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/undefined|NaN/);
    fireEvent.click(screen.getByRole("button", { name: "순위로 돌아가기" }));
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    expect(rows().length).toBe(7);
  });

  test("주소의 #이름으로 바로 열리고, 모르는 이름이면 순위를 보여 준다", async () => {
    location.hash = "#fake-e";
    render(<App />);
    expect((await screen.findByRole("heading", { level: 1 })).textContent).toBe("가짜 E");
    await act(async () => {
      location.hash = "#nothing";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
  });

  test("ⓘ를 누르면 순위를 매긴 방법과 뺀 ETF가 나온다", async () => {
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    fireEvent.click(screen.getByRole("button", { name: "순위는 이렇게 매겼어요" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/얼마나 불었나/)).toBeTruthy();
    expect(within(dialog).getByText("순위에 넣지 않은 ETF")).toBeTruthy();
    expect(within(dialog).getByText(/지어낸 값으로 계산했어요/)).toBeTruthy();
  });

  test("실제 데이터라고 분명히 적힌 경우에만 가짜 표시가 사라진다", async () => {
    const load = async (etfs, settings) => {
      const market = makeFakeMarket(etfs);
      market.source = { id: "api", isFake: false };
      market.series.forEach((s, i) => Object.assign(s, { title: etfs[i].ticker, subtitle: etfs[i].name }));
      return market;
    };
    render(<App load={load} />);
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    expect(screen.queryByText("가짜 데이터")).toBeNull();
    expect(document.title).toBe("뭘 모을까?");
    expect(screen.getByText(/과거 기록으로 계산했어요/)).toBeTruthy();
  });

  test("순위를 못 내면 이유를 보여 주고, 불러오기에 실패하면 알려 준다", async () => {
    const { unmount } = render(<App etfs={[]} />);
    await screen.findByText(/비교할 ETF가 없어요/);
    expect(screen.getByText("가짜 데이터")).toBeTruthy();
    unmount();
    render(
      <App
        load={async () => {
          throw new Error("연결 실패");
        }}
      />,
    );
    await screen.findByText(/불러오지 못했어요. 연결 실패/);
  });

  test("어두운 화면 설정을 따른다", async () => {
    document.documentElement.setAttribute("data-theme", "dark");
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    await waitFor(() => expect(getComputedStyle(document.body).backgroundColor).toBe("rgb(18, 18, 18)"));
  });
});
