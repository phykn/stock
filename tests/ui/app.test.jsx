import { describe, expect, test } from "vitest";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "../../src/ui/App.jsx";
import { makeFakeMarket } from "../../src/data/fake.js";
import { ETFS } from "../../src/etfs.js";
import { SETTINGS } from "../../src/settings.js";
import { pointsOf, starsOf } from "../../src/ui/parts.jsx";
import { steadyFact } from "../../src/ui/Detail.jsx";

const rows = () => screen.getAllByRole("button").filter((b) => b.hasAttribute("data-row"));

describe("화면", () => {
  test("순위 화면: 가짜 표시, 크게 보이는 1위 카드 하나, 나머지는 한 줄씩", async () => {
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    expect(screen.getByText("가짜 데이터")).toBeTruthy();
    expect(document.title).toContain("가짜 데이터");
    // 실제 종목 이름은 화면 어디에도 없어요.
    for (const etf of ETFS) {
      expect(document.body.textContent).not.toContain(etf.ticker);
      // "금"처럼 한두 글자인 이름은 다른 낱말("지금")에도 들어 있어서 빼고 봐요.
      if (etf.name.length > 2) expect(document.body.textContent).not.toContain(etf.name);
    }
    expect(screen.getByText("매일 5만원씩 8년 3개월 모았다면")).toBeTruthy();
    // 같은 ETF가 두 번 나오지 않아요: 1위 카드 하나 + 나머지 6줄.
    expect(rows().length).toBe(7);
    const heroes = document.querySelectorAll("[data-hero]");
    expect(heroes.length).toBe(1);
    const hero = heroes[0];
    expect(hero).toBe(rows()[0]);
    expect(hero.getAttribute("aria-label")).toMatch(/^1위 가짜 E, 별 다섯 개 중 4개 84점, 수익률 \+81%, 넣은 돈 1억\s795만원, 지금 가치 1억\s9,503만원, 자세히 보기$/);
    expect(hero.textContent).toContain("넣은 돈");
    expect(hero.textContent).toContain("지금 가치");
    expect(hero.textContent).toContain("84점");
    // 카드 안에는 버튼 말고 따로 초점을 받는 곳이 없어요.
    expect(hero.querySelectorAll("[tabindex]").length).toBe(0);
    expect(hero.getAttribute("tabindex")).toBe("0");
    const rest = screen.getByRole("list", { name: "나머지 순위" });
    expect(screen.getByRole("heading", { level: 2, name: "나머지 순위" })).toBeTruthy();
    const items = within(rest).getAllByRole("listitem");
    expect(items.length).toBe(6);
    expect(rest.getAttribute("start")).toBe("2");
    expect(rows()[1].getAttribute("aria-label")).toMatch(/^2위 가짜 B, 별 다섯 개 중 4개 75점, 수익률 \+60%, 자세히 보기$/);
    // 줄마다 별점과 점수가 보여요. 예전의 점수 막대는 없어요.
    for (const li of items) expect(li.textContent).toMatch(/\d+점/);
    expect(screen.queryAllByRole("progressbar").length).toBe(0);
    // 덜 중요한 글은 흐린 색이에요.
    expect(getComputedStyle(screen.getByText(/지어낸 값으로 계산했어요/)).color).toBe("rgba(0, 0, 0, 0.6)");
    // 무엇의 순서인지 목록 바로 위에 적혀 있어요(수익률 순서와 다를 수 있으니까요).
    expect(screen.getByText("별점이 높은 순서예요. 수익률만 보고 정하지 않아요.")).toBeTruthy();
    // 뺀 ETF가 있으면 눌러서 까닭을 볼 수 있어요.
    fireEvent.click(screen.getByRole("button", { name: "순위에서 뺀 ETF 1개 보기" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/가짜 D/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/undefined|NaN/);
  });

  test("1위가 조건에 못 미치면 크게 보여 주지 않고 모든 순위를 한 줄씩 보여 준다", async () => {
    const load = async (etfs) => {
      const market = makeFakeMarket(etfs);
      // 모든 가격을 날마다 조금씩 떨어지게 바꿔서 이익이 난 ETF가 없게 해요.
      for (const s of market.series) s.closes = s.closes.map((_, i) => 100 * 0.9995 ** i);
      return market;
    };
    render(<App load={load} />);
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    expect(document.querySelector("[data-hero]")).toBeNull();
    expect(screen.getByRole("status").textContent).toMatch(/크게 보여 줄 만한 ETF가 없어요/);
    const all = screen.getByRole("list", { name: "순위" });
    expect(within(all).getAllByRole("listitem").length).toBe(rows().length);
    expect(rows()[0].getAttribute("aria-label")).toMatch(/^1위 /);
  });

  test("줄을 누르면 자세히 보기, 돌아가면 다시 순위", async () => {
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    const row = rows()[2];
    const name = row.getAttribute("data-row");
    fireEvent.click(row);
    const heading = await screen.findByRole("heading", { level: 1 });
    expect(heading.textContent).toBe("가짜 C");
    expect(location.hash).toBe(`#${name}`);
    expect(screen.getByText("가짜 데이터")).toBeTruthy();
    expect(screen.getByText("7개 중 3위")).toBeTruthy();
    expect(screen.getByText("매일 5만원씩 8년 3개월 모았다면")).toBeTruthy();
    expect(screen.getAllByText("넣은 돈").length).toBeGreaterThan(0);
    expect(screen.getAllByText("지금 가치").length).toBeGreaterThan(0);
    // 별점이 어떻게 나왔는지 세 줄로 보여요.
    const why = screen.getByRole("region", { name: "별점은 이렇게 나왔어요" });
    const lines = within(why).getAllByRole("listitem");
    expect(lines.length).toBe(3);
    ["얼마나 불었나", "언제 시작해도 괜찮았나", "가장 나빴을 때"].forEach((label, i) => expect(lines[i].textContent.startsWith(label)).toBe(true));
    expect(lines[0].textContent).toMatch(/처음부터 끝까지 모아 \+91%/);
    expect(lines[1].textContent).toMatch(/3년씩 모아 본 64번 중 \d+번은 손해 없이 끝났어요/);
    expect(lines[2].textContent).toMatch(/가장 나빴던 3년은 (0%|[+-][\d.]+%) \(\d{4}년 \d+월 시작\)/);
    expect(within(why).getAllByRole("img").length).toBe(3);
    // 자세한 숫자는 접어 둬요.
    expect(screen.getByRole("button", { name: "숫자로 더 보기" }).getAttribute("aria-expanded")).toBe("false");
    expect(screen.getByText(/1주당 평균 [\d,]+원에 샀고, 마지막 가격은 1주당 [\d,]+원이에요\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "숫자로 더 보기" }));
    // 지난해의 금액은 "지금"이 아니라 "그때" 가치예요.
    expect(screen.getAllByRole("columnheader").map((th) => th.textContent)).toEqual(["언제", "넣은 돈", "그때 가치", "수익률"]);
    expect(document.body.textContent).not.toMatch(/undefined|NaN/);
    fireEvent.click(screen.getByRole("button", { name: "순위로 돌아가기" }));
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    expect(rows().length).toBe(7);
    // 눌렀던 줄로 초점이 돌아와요.
    await waitFor(() => expect(document.activeElement?.getAttribute("data-row")).toBe(name));
  });

  test("1위 카드를 눌러 들어갔다 돌아오면 그 카드로 초점이 돌아온다", async () => {
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    fireEvent.click(document.querySelector("[data-hero]"));
    await screen.findByRole("heading", { level: 1, name: "가짜 E" });
    expect(screen.getByText("7개 중 1위")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "순위로 돌아가기" }));
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    await waitFor(() => expect(document.activeElement?.hasAttribute("data-hero")).toBe(true));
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

  test("'별점은 어떻게 매겼나요?'를 누르면 매긴 방법과 뺀 ETF가 나온다", async () => {
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "뭘 모을까?" });
    fireEvent.click(screen.getByRole("button", { name: "별점은 어떻게 매겼나요?" }));
    const dialog = await screen.findByRole("dialog", { name: "별점은 이렇게 매겼어요" });
    expect(within(dialog).getByText(/지어낸 값으로 계산했어요/)).toBeTruthy();
    expect(within(dialog).getByText(/별 하나가 20점/)).toBeTruthy();
    for (const label of ["얼마나 불었나", "언제 시작해도 괜찮았나", "가장 나빴을 때"]) expect(within(dialog).getByText(label)).toBeTruthy();
    expect(within(dialog).getByText("점수의 50%")).toBeTruthy();
    expect(within(dialog).getByText(/수익률 순서와 다를 수 있어요/)).toBeTruthy();
    expect(within(dialog).getByText("순위에 넣지 않은 ETF")).toBeTruthy();
    // 긴 계산 설명은 접어 둬요.
    const more = within(dialog).getByRole("button", { name: "계산 방법 더 자세히" });
    expect(more.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(more);
    expect(more.getAttribute("aria-expanded")).toBe("true");
    expect(within(dialog).getByText(/장이 열리는 날마다 5만원어치씩/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "닫기" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  test("자세히 보기에서도 별점 설명을 열 수 있다", async () => {
    location.hash = "#fake-b";
    render(<App />);
    await screen.findByRole("heading", { level: 1, name: "가짜 B" });
    fireEvent.click(screen.getByRole("button", { name: "별점은 어떻게 매겼나요?" }));
    await screen.findByRole("dialog", { name: "별점은 이렇게 매겼어요" });
  });

  test("같은 점수면 별도 같다: 별은 화면에 적는 점수에서 계산한다", () => {
    expect([0, 4.9, 5, 24.6, 25.4, 74.76, 75, 94.4, 94.5, 100, 120, -3].map((s) => [pointsOf(s), starsOf(s)])).toEqual([
      [0, 0], [5, 0.5], [5, 0.5], [25, 1.5], [25, 1.5], [75, 4], [75, 4], [94, 4.5], [95, 5], [100, 5], [100, 5], [0, 0],
    ]);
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
    // 이름 아래에 펀드 이름이 보이고, 읽어 주는 말에도 들어가요.
    for (const row of rows()) {
      const etf = ETFS.find((e) => row.getAttribute("aria-label").includes(` ${e.ticker} (${e.name}), `));
      expect(etf).toBeTruthy();
      expect(row.textContent).toContain(etf.name);
    }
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
    await waitFor(() => expect(getComputedStyle(document.body).backgroundColor).toBe("rgb(16, 17, 20)"));
  });

  test("손해 없이 끝난 횟수가 0번이거나 전부일 때는 '모두'로 말한다", () => {
    expect(steadyFact(3, 64, 51)).toBe("3년씩 모아 본 64번 중 51번은 손해 없이 끝났어요");
    expect(steadyFact(3, 64, 0)).toBe("3년씩 모아 본 64번 모두 손해로 끝났어요");
    expect(steadyFact(3, 64, 64)).toBe("3년씩 모아 본 64번 모두 손해 없이 끝났어요");
  });
});
