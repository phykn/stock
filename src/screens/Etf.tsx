import { useMemo, useState } from "react";
import { close, open } from "../app/router.ts";
import { update, useSettings } from "../app/settings.ts";
import { change, lossSize, month, object, roundWon, shortWon } from "../format.ts";
import { accountCurve } from "../market/account.ts";
import { crowdOf, depthOf, hardestCrowdOf, longestYears, safeYears, sameDays } from "../market/crowds.ts";
import type { Run } from "../market/dca.ts";
import { hardestDay, multiple } from "../market/dca.ts";
import type { Etf } from "../market/etfs.ts";
import { ETFS, missedFall } from "../market/etfs.ts";
import { byRhythm, byWaiting } from "../market/habits.ts";
import type { Market } from "../market/market.ts";
import { SAVINGS } from "../market/market.ts";
import type { Crowd } from "../market/people.ts";
import { CROWD, TYPICAL } from "../market/people.ts";
import { AccountChart } from "../ui/AccountChart.tsx";
import { Ask } from "../ui/Ask.tsx";
import { Bloom } from "../ui/Bloom.tsx";
import { bloomRadius, bloomReach } from "../ui/bloom.ts";
import { Field } from "../ui/Field.tsx";
import { BackIcon, PlusIcon, ShareIcon } from "../ui/icons.tsx";
import { say } from "../ui/Toast.tsx";
import { useHeadingFocus } from "../ui/useHeadingFocus.ts";

/** The places in the line that have a name. */
const PLACES = [
  { at: 0, name: "최악" },
  { at: TYPICAL, name: "보통" },
  { at: CROWD - 1, name: "최고" },
];
/** How much of the growth over the years the flower shows. */
const GROWTH = 0.35;
/** On their hardest days hardly anyone has more than was put in, so the flower may fill most of the picture. */
const HARD_ROOM = 1.3 * bloomRadius(CROWD);

const reach = (market: Market, ticker: string, years: number) => bloomReach(crowdOf(market, ticker, years)!.sizes);

async function send(market: Market, etf: Etf, crowd: Crowd, years: number, amount: number): Promise<void> {
  const url = new URL(`#/${etf.ticker}/${years}`, location.href).href;
  const depth = depthOf(market, etf.ticker, years);
  const missed = missedFall(market, etf);
  const text = [
    `실제 가격으로 계산해 보니, ${object(etf.name)} 매일 ${shortWon(amount)}씩 ${years}년 모은 100명 중 `,
    crowd.winners === CROWD ? "잃은 사람은 없었어요." : `${crowd.winners}명은 벌고 ${CROWD - crowd.winners}명은 잃었어요.`,
    depth < 1 ? ` 가장 힘들 때는 넣은 돈보다 ${lossSize(depth)} 적었어요.` : "",
    missed ? ` ${missed}가 시작된 뒤에 나온 ETF예요.` : "",
    " 지난 기록이라 앞으로는 다를 수 있어요.",
  ].join("");
  // Closing the share menu counts as an error, and needs no answer.
  const share: typeof navigator.share | undefined = navigator.share?.bind(navigator);
  if (share) return share({ title: "뭘 모을까?", text, url }).catch(() => {});
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    say("주소를 복사했어요");
  } catch {
    say("이 브라우저에서는 보낼 수 없어요");
  }
}

export function EtfScreen({ market, etf }: { market: Market; etf: Etf }) {
  const { amount, years } = useSettings();
  const crowd = crowdOf(market, etf.ticker, years);
  const longest = longestYears(market, etf.ticker);
  useHeadingFocus(crowd === null);

  return (
    <main className="etf">
      <header className="bar">
        <button className="round" aria-label="뒤로" onClick={close}>
          <BackIcon />
        </button>
        <p>
          <strong>{etf.name}</strong>
          <small>{etf.about}</small>
        </p>
        {crowd && (
          <button className="round" aria-label="보내기" onClick={() => void send(market, etf, crowd, years, amount)}>
            <ShareIcon />
          </button>
        )}
      </header>
      {crowd ? (
        <People market={market} etf={etf} crowd={crowd} room={reach(market, etf.ticker, years) ** (1 - GROWTH) * reach(market, etf.ticker, longest) ** GROWTH} years={years} amount={amount} />
      ) : (
        <>
          <h1>
            아직 {years}년이
            <br />안 된 ETF예요
          </h1>
          <button className="secondary" onClick={() => update({ years: longest })}>
            {longest}년으로 보기
          </button>
        </>
      )}
      {etf.ticker !== SAVINGS && <More market={market} etf={etf} years={Math.min(years, longest)} />}
    </main>
  );
}

interface PeopleProps {
  market: Market;
  etf: Etf;
  crowd: Crowd;
  room: number;
  years: number;
  amount: number;
}

function People({ market, etf, crowd, room, years, amount }: PeopleProps) {
  const [hard, setHard] = useState(false);
  const [picked, setPicked] = useState(TYPICAL);
  const shown = hard ? hardestCrowdOf(market, etf.ticker, years)! : crowd;
  const { winners, sizes } = shown;
  const losers = CROWD - winners;
  const missed = missedFall(market, etf);
  const usual = crowd.people[TYPICAL]!;
  const rival = missed && sameDays(market, etf.ticker, ETFS[0]!.ticker, years);
  const space = hard ? HARD_ROOM : room;
  const place = PLACES.find(({ at }) => at === picked);
  return (
    <>
      <h1>
        {(losers === 0 || (!hard && winners > 0)) && (
          <>
            <i className="dot" />
            {losers ? `${winners}명 벌고 ` : "100명 모두 벌었어요"}
          </>
        )}
        {losers > 0 && (
          <>
            <i className="dot" data-lost="hollow" />
            {losers === CROWD ? "100명 모두 " : hard ? `${losers}명은 ` : `${losers}명 `}
            {hard ? "한때 잃었어요" : "잃었어요"}
          </>
        )}
      </h1>
      {missed && (
        <p className="warning">
          {missed}가 시작된 뒤 나왔어요
          {!hard && rival && (
            <>
              <br />
              같은 때 S&P 500은 <b>{roundWon((usual.to - usual.from + 1) * amount * rival)}</b>
            </>
          )}
        </p>
      )}
      {etf.ticker !== SAVINGS && (
        <div className="choice when">
          <button aria-pressed={!hard} onClick={() => setHard(false)}>
            {years}년 뒤
          </button>
          <button aria-pressed={hard} onClick={() => setHard(true)}>
            가장 힘들 때
          </button>
        </div>
      )}
      <Field crowd={shown} room={space} picked={picked} text={`${place?.name ?? `${picked + 1}번째`}, ${change(sizes[picked]!)}`} onPick={setPicked}>
        <Bloom crowd={shown} room={space} picked={picked} />
      </Field>
      <div className="people">
        {PLACES.map(({ at, name }) => (
          <button key={at} aria-pressed={picked === at} onClick={() => setPicked(at)}>
            {name}
            <b data-lost={sizes[at]! < 1 || undefined}>{change(sizes[at]!)}</b>
          </button>
        ))}
      </div>
      <Story market={market} etf={etf} run={shown.people[picked]!} name={place?.name} hard={hard} amount={amount} />
    </>
  );
}

interface StoryProps {
  market: Market;
  etf: Etf;
  run: Run;
  name: string | undefined;
  hard: boolean;
  amount: number;
}

/** One person's way: to the end of the years, or to their hardest day. */
function Story({ market, etf, run, name, hard, amount }: StoryProps) {
  const series = market.series.get(etf.ticker)!;
  const { dates } = market;
  const to = useMemo(() => (hard ? hardestDay(series, run) : run.to), [series, run, hard]);
  const points = useMemo(() => accountCurve(series, run.from, to, 180), [series, run, to]);
  const stood = multiple(series, run.from, to);
  const spent = (to - run.from + 1) * amount;
  const [putIn, value] = [roundWon(spent), roundWon(spent * stood)];
  const [began, ended] = [month(dates[run.from]!), month(dates[to]!)];

  return (
    <section className="story">
      <AccountChart
        points={points}
        label={`${began}부터 ${ended}까지, 넣은 돈 ${putIn}, 가진 돈 ${value}`}
        from={began}
        to={ended}
        putIn={putIn}
        value={
          <>
            {value}
            {!name && <small> {change(stood)}</small>}
          </>
        }
        describe={(point) => ({ title: roundWon(point.value * amount), body: `${month(dates[point.at]!)}, 넣은 돈 ${roundWon(point.putIn * amount)}` })}
      />
    </section>
  );
}

function More({ market, etf, years }: { market: Market; etf: Etf; years: number }) {
  const series = market.series.get(etf.ticker)!;
  return (
    <>
      <section className="panel">
        <h2>
          증권 앱에서 찾기 <small>1년 비용</small>
        </h2>
        <ul className="funds">
          {Object.entries(etf.funds).map(([ticker, fee]) => (
            <li key={ticker}>
              <strong>{ticker}</strong>
              <small>{Number(fee.toFixed(2))}%</small>
            </li>
          ))}
        </ul>
        <button className="primary" onClick={() => open(`mine/new/${etf.ticker}/today`)}>
          <PlusIcon /> 내 것 적기
        </button>
      </section>
      <section className="asks">
        <Ask question="몇 년이면 안 잃었나요?">{() => <Safety market={market} etf={etf} />}</Ask>
        <Ask question="매일? 매주? 매달?">
          {() => {
            const { week, month } = byRhythm(market, series, years);
            const apart = Math.max(...[week, month].map((one) => Math.abs(one - 1) * 100));
            return (
              <p>
                <b>거의 같아요.</b> 차이는 보통 {Math.ceil(apart * 2) / 2 || 0.5}%도 안 돼요.
              </p>
            );
          }}
        </Ask>
        <Ask question="떨어질 때 시작하면요?">
          {() => {
            const { ahead, better, worse, overall } = byWaiting(market, series, years, 0.2);
            return (
              <>
                <p>적금에 모으며 20% 떨어지길 기다렸다면, 바로 시작한 것보다</p>
                <dl className="rows">
                  {ahead > 0 && <Row name={`${ahead}명`}>{change(better)}</Row>}
                  {ahead < CROWD && <Row name={`${CROWD - ahead}명`}>{change(worse)}</Row>}
                  <Row name="평균">{change(overall)}</Row>
                </dl>
              </>
            );
          }}
        </Ask>
      </section>
    </>
  );
}

const Row = ({ name, children }: { name: string; children: string }) => (
  <div>
    <dt>{name}</dt>
    <dd>{children}</dd>
  </div>
);

function Safety({ market, etf }: { market: Market; etf: Etf }) {
  const years = safeYears(market, etf.ticker);
  if (!years) return <p>몇 년을 모아도 잃은 사람이 있었어요.</p>;
  return (
    <p>
      {market.dates[market.series.get(etf.ticker)!.start]!.slice(0, 4)}년부터는 <b>{years}년</b>이요. 앞으로는 다를 수 있어요.
    </p>
  );
}
