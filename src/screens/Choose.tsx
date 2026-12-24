import { useMemo } from "react";
import type { CSSProperties } from "react";
import { open, openSheet } from "../app/router.ts";
import { useSettings } from "../app/settings.ts";
import { change, roundWon, shortWon } from "../format.ts";
import { MAX_YEARS, crowdOf, depthOf, longestYears, sameDays } from "../market/crowds.ts";
import type { Etf } from "../market/etfs.ts";
import { ETFS, missedFall } from "../market/etfs.ts";
import type { Market } from "../market/market.ts";
import { TYPICAL } from "../market/people.ts";
import { HelpIcon, NextIcon } from "../ui/icons.tsx";

/** Share of a row that every doubling of the money takes, and every halving. Ten times the money still fits. */
const DOUBLING = 0.184;
const lengthOf = (times: number) => `${(Math.log2(times) * DOUBLING * 100).toFixed(2)}%`;

export function Choose({ market, years }: { market: Market; years: number }) {
  const { amount } = useSettings();
  const { from, to } = crowdOf(market, ETFS[0]!.ticker, years)!.people[TYPICAL]!;
  const putIn = roundWon((to - from + 1) * amount);
  const [whole, short] = useMemo(() => {
    const calmest = [...ETFS].sort((a, b) => depthOf(market, b.ticker, MAX_YEARS) - depthOf(market, a.ticker, MAX_YEARS));
    return [calmest.filter((etf) => !missedFall(market, etf)), calmest.filter((etf) => missedFall(market, etf))];
  }, [market]);
  const list = (etfs: readonly Etf[]) => (
    <ul className="pairs">
      {etfs.map((etf) => (
        <li key={etf.ticker}>
          <Pair market={market} etf={etf} years={years} amount={amount} />
        </li>
      ))}
    </ul>
  );

  return (
    <main className="choose">
      <header className="top">
        <h1>
          매일{" "}
          <button className="blank" onClick={() => openSheet("amount")}>
            {shortWon(amount)}
          </button>
          씩
          <br />
          {years}년 모았다면<span className="spoken">, 넣은 돈 {putIn}</span>
        </h1>
        <button className="round" aria-label="어떻게 계산했나요?" onClick={() => openSheet("about")}>
          <HelpIcon />
        </button>
      </header>
      <p className="axis" aria-hidden="true">
        <b>넣은 돈 {putIn}</b>
        <span>
          <i className="dot" data-lost /> 최악일 때
        </span>
        <span>
          <i className="dot" /> {years}년 뒤 보통
        </span>
      </p>
      {list(whole)}
      <p className="aside">
        큰 위기가 덜 담겼어요 <span aria-hidden="true">같은 때 S&P 500</span>
      </p>
      {list(short)}
    </main>
  );
}

/** One ETF: how far down it took someone at the worst moment, and how far up it took the usual person in the end. */
function Pair({ market, etf, years, amount }: { market: Market; etf: Etf; years: number; amount: number }) {
  const usual = crowdOf(market, etf.ticker, years)?.people[TYPICAL];
  const depth = depthOf(market, etf.ticker, years);
  const missed = missedFall(market, etf);
  const rival = missed && usual ? sameDays(market, etf.ticker, ETFS[0]!.ticker, years) : null;
  return (
    <button
      className="pair"
      onClick={() => open(etf.ticker)}
      style={{ "--down": lengthOf(1 / depth), "--up": lengthOf(Math.max(1, usual?.multiple ?? 1)), "--rival": lengthOf(rival ?? 1) } as CSSProperties}
    >
      <strong>{etf.name}</strong>
      {usual ? (
        <span className="pair-result">
          <span className="spoken">{years}년 뒤 보통</span> {roundWon((usual.to - usual.from + 1) * amount * usual.multiple)}
        </span>
      ) : (
        <span className="pair-result" data-none>
          {longestYears(market, etf.ticker)}년까지
        </span>
      )}
      <NextIcon />
      <span className="pair-bars">
        <span className="pair-lowest" data-lost={depth < 1 || undefined}>
          <span>
            <span className="spoken">최악일 때</span> {change(depth)}
          </span>
          {missed && <i aria-hidden="true">?</i>}
        </span>
        {rival && (
          <span className="pair-rival">
            <span className="spoken">같은 때 S&P 500 {roundWon((usual!.to - usual!.from + 1) * amount * rival)}</span>
          </span>
        )}
      </span>
    </button>
  );
}
