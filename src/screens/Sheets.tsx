import { useState } from "react";
import { close } from "../app/router.ts";
import { update, useSettings } from "../app/settings.ts";
import { fullDay, roundWon, shortWon } from "../format.ts";
import { runs } from "../market/dca.ts";
import { ETFS } from "../market/etfs.ts";
import type { Market } from "../market/market.ts";
import { AmountField } from "../ui/AmountField.tsx";
import { Ask } from "../ui/Ask.tsx";
import { Sheet } from "../ui/Sheet.tsx";
import { InstallTip } from "./Install.tsx";

/** Trading days in a month. */
const MONTH = 21;

export function AmountSheet() {
  const [amount, setAmount] = useState(useSettings().amount);
  const save = (value: number) => {
    update({ amount: value });
    close();
  };
  return (
    <Sheet title="매일 얼마씩?" onClose={close}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (amount) save(amount);
        }}
      >
        <p className="fact">미국 시장이 여는 날마다, 한 달에 {amount ? `약 ${roundWon(amount * MONTH)}` : "21번쯤"}</p>
        <AmountField label="매일 모으는 금액" value={amount} onChange={setAmount} onPreset={save} />
        <button className="primary" disabled={!amount}>
          {amount ? `${shortWon(amount)}으로 보기` : "금액을 적어요"}
        </button>
      </form>
    </Sheet>
  );
}

export function AboutSheet({ market }: { market: Market }) {
  const { years } = useSettings();
  const count = runs(market.dates, market.series.get(ETFS[0]!.ticker)!, years * 12).length.toLocaleString("ko-KR");
  return (
    <Sheet title="어떻게 계산했나요?" onClose={close}>
      <div className="asks">
        <Ask question="보통은 누구예요?">{() => <p>1999년부터 날마다 한 명씩 S&P 500을 모으기 시작했다고 보고, {years}년 모은 {count}명을 결과대로 줄 세웠을 때 한가운데 사람이에요.</p>}</Ask>
        <Ask question="가장 힘들 때는요?">{() => <p>가진 돈이 넣은 돈보다 가장 적었던 날이에요. 첫 화면은 모든 사람 가운데 최악이라, 보통 사람의 기록이 아니에요. 처음 석 달은 뺐어요.</p>}</Ask>
        <Ask question="물음표는 뭐예요?">{() => <p>큰 위기가 시작된 뒤에 나온 ETF예요. 더 떨어졌을 수도 있어요. 막대의 검은 금은 같은 때 S&P 500을 모은 보통 사람이에요.</p>}</Ask>
        <Ask question="비용도 뺐나요?">{() => <p>살 때 환전 비용 0.5%, 배당 세금 15%, ETF의 1년 비용은 뺐어요. 팔 때 드는 세금과 비용, 물가가 오른 만큼은 안 뺐어요. 배당은 다시 산 걸로 쳤어요.</p>}</Ask>
        <Ask question="세금은 얼마예요?">{() => <p>팔아서 1년에 250만원 넘게 벌면, 넘는 만큼의 22%를 이듬해 5월에 내요. 일반 ISA나 연금저축에서 비슷한 한국 ETF를 모으면 줄 수 있어요.</p>}</Ask>
        <Ask question="믿어도 되나요?">{() => <p>지난 기록이라 앞으로는 다를 수 있어요. 살아남아 잘된 ETF만 골라 보여 주는 점도 생각해 주세요. 무엇을 사라는 뜻이 아니에요.</p>}</Ask>
        <Ask question="어디 자료예요?">{() => <p>Yahoo Finance, 유럽중앙은행, OECD예요. {fullDay(market.dates.at(-1)!)}까지의 미국 종가와 환율이에요. 적은 내용은 이 휴대폰에만 남아요.</p>}</Ask>
      </div>
      <InstallTip />
      <button className="primary" onClick={close}>
        닫기
      </button>
    </Sheet>
  );
}
