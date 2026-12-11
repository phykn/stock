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
    // 지금 가짜 데이터에서는 조건을 채운 1위와 2위만 크게 보여요.
    const cards = within(top).getAllByRole("listitem");
    expect(cards.length).toBe(2);
    // 카드에도 순서를 정한 종합 점수와 세 기준의 숫자가 보여요.
    expect(cards[0].textContent).toMatch(/종합 \d+점/);
    expect(within(cards[0]).getAllByRole("progressbar").length).toBe(3);
    // 카드 안에는 버튼 말고 따로 초점을 받는 곳이 없어요.
    expect(cards[0].querySelectorAll("[tabindex]").length).toBe(1);
    expect(screen.getByText(/장이 열리는 날마다 5만원/)).toBeTruthy();
    // 아이콘 뜻이 첫 화면에 보이고, 덜 중요한 글은 흐린 색이에요.
    const legend = screen.getByRole("button", { name: "세 점수가 무슨 뜻인지 보기" });
    expect(legend.textContent).toBe("수익꾸준함최악일 때");
    expect(getComputedStyle(screen.getByText(/지어낸 값으로 계산했어요/)).color).toBe("rgba(0, 0, 0, 0.6)");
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
    // 자세히 보기에서도 세 기준 점수가 보여요.
    expect(screen.getAllByRole("progressbar").length).toBe(3);
    expect(document.body.textContent).not.toMatch(/undefined|NaN/);
    fireEvent.click(screen.getByRole("button", { name: "순위로 돌아가기" }));
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    expect(rows().length).toBe(7);
    // 눌렀던 줄로 초점이 돌아와요.
    await waitFor(() => expect(document.activeElement?.getAttribute("data-row")).toBe(name));
  });

  test("카드를 눌러 들어갔다 돌아오면 그 카드로 초점이 돌아온다", async () => {
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    const card = document.querySelector("[data-row-top]");
    const name = card.getAttribute("data-row-top");
    fireEvent.click(card);
    await screen.findByRole("button", { name: "순위로 돌아가기" });
    fireEvent.click(screen.getByRole("button", { name: "순위로 돌아가기" }));
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    await waitFor(() => expect(document.activeElement?.getAttribute("data-row-top")).toBe(name));
  });

  test("주소의 #이름으로 바로 열리고, 모르는 이름이면 순위를 보여 준다", async () => {
    location.hash = "#fake-e";
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "가짜 E" });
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
    // 실패한 화면에도 제목과 가짜 표시가 있어요.
    expect(screen.getByRole("heading", { level: 1, name: "뭘 모을까?" })).toBeTruthy();
    expect(screen.getByText("가짜 데이터")).toBeTruthy();
  });

  test("실제 데이터로 설정했는데 불러오지 못하면 가짜라고 하지 않는다", async () => {
    render(
      <App
        settings={{ ...SETTINGS, dataSource: "api" }}
        load={async () => {
          throw new Error("연결 실패");
        }}
      />,
    );
    await screen.findByText(/불러오지 못했어요. 연결 실패/);
    expect(screen.queryByText("가짜 데이터")).toBeNull();
    expect(document.title).toBe("뭘 모을까?");
  });

  test("어두운 화면 설정을 따른다", async () => {
    document.documentElement.setAttribute("data-theme", "dark");
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    await waitFor(() => expect(getComputedStyle(document.body).backgroundColor).toBe("rgb(18, 18, 18)"));
  });
});
