import { useMemo, useState } from "react";
import type { ReactNode } from "react";
import { addMonths } from "../../feed/dates.js";
import { close, open, openSheet, useRoute } from "../app/router.ts";
import { placeOf, update, useSettings } from "../app/settings.ts";
import { InstallTip } from "./Install.tsx";
import { change, day, fineWon, lossSize, month, object, roundWon, shortWon, span, won } from "../format.ts";
import { belowHigh, dip, worstDrop } from "../market/dca.ts";
import type { Etf } from "../market/etfs.ts";
import { etfOf } from "../market/etfs.ts";
import { multiplied } from "../market/lever.ts";
import type { Market } from "../market/market.ts";
import type { Crowd } from "../market/people.ts";
import { CROWD } from "../market/people.ts";
import type { Peers } from "../market/peers.ts";
import { peers } from "../market/peers.ts";
import type { Holding, Plan, PlanResult } from "../market/plan.ts";
import { addReasons, averageRate, holdingsCurve, openPlan, planResult, reasons } from "../market/plan.ts";
import { AccountChart } from "../ui/AccountChart.tsx";
import { Bloom } from "../ui/Bloom.tsx";
import { bloom, bloomReach } from "../ui/bloom.ts";
import { FallChart, Falls } from "../ui/FallChart.tsx";
import { BackIcon, HelpIcon, NextIcon, PlusIcon } from "../ui/icons.tsx";
import { ReasonBars } from "../ui/ReasonBars.tsx";
import { Sheet } from "../ui/Sheet.tsx";
import { say } from "../ui/Toast.tsx";

export const EVERY = { day: "매일", week: "매주", month: "매달" } as const;

/** Below this many trading days a chart is only a few dots. */
const CHART_DAYS = 10;
/** Smaller falls come and go all the time. */
const DIP = 0.95;
/** Points across the picture of earlier falls. */
const FALL_POINTS = 240;
/** Money that is easy to picture. */
const SAMPLE = 1_000_000;

const lastDay = (market: Market) => market.dates.length - 1;
const resultOf = (market: Market, { series, days, plan }: Holding) => planResult(series, days, plan.amount, lastDay(market));

export function Mine({ market }: { market: Market }) {
  const { plans } = useSettings();
  const holdings = useMemo(() => plans.map((plan) => openPlan(market, plan)), [market, plans]);
  if (!plans.length) return <Example market={market} />;
  if (plans.length === 1) return <OnePlan market={market} holding={holdings[0]!} at={0} />;
  return (
    <main className="mine">
      <Head title={`${plans.length}가지`} />
      <Result market={market} holdings={holdings} />
      <section className="plans">
        <ul>
          {holdings.map((holding, i) => (
            <li key={i}>
              <PlanRow market={market} holding={holding} at={i} />
            </li>
          ))}
        </ul>
        <AddButton />
        <InstallTip />
      </section>
    </main>
  );
}

export function PlanScreen({ market, at }: { market: Market; at: number }) {
  const { plans } = useSettings();
  const plan = plans[at];
  const holding = useMemo(() => plan && openPlan(market, plan), [market, plan]);
  if (!holding) return <Mine market={market} />;
  return <OnePlan market={market} holding={holding} at={at} back />;
}

function OnePlan({ market, holding, at, back = false }: { market: Market; holding: Holding; at: number; back?: boolean }) {
  const { plan } = holding;
  const etf = etfOf(plan.ticker)!;
  return (
    <main className="mine">
      <Head title={etf.name} about={rhythm(plan)} back={back}>
        <button className="quiet" onClick={() => open(`mine/edit/${at}`)}>
          고치기
        </button>
      </Head>
      <Result market={market} holdings={[holding]} />
      <div className="tiles">
        {etf.lever ? (
          <Leverage market={market} lever={etf.lever} />
        ) : (
          <>
            {resultOf(market, holding) && <Fall market={market} etf={etf} />}
            {!plan.until && <Others market={market} holding={holding} />}
          </>
        )}
      </div>
      {!back && (
        <section>
          <AddButton />
          <InstallTip />
        </section>
      )}
    </main>
  );
}

interface HeadProps {
  title: string;
  about?: string;
  back?: boolean;
  children?: ReactNode;
}

const Head = ({ title, about, back, children }: HeadProps) => (
  <header className="bar">
    {back && (
      <button className="round" aria-label="뒤로" onClick={close}>
        <BackIcon />
      </button>
    )}
    <p>
      <strong>{title}</strong>
      {about && <small>{about}</small>}
    </p>
    {children}
    <button className="round" aria-label="어떻게 계산했나요?" onClick={() => openSheet("about")}>
      <HelpIcon />
    </button>
  </header>
);

const rhythm = ({ every, amount, until }: Plan) => `${EVERY[every]} ${shortWon(amount)}${until ? `, ${month(until)}까지` : ""}`;

const AddButton = () => (
  <button className="secondary" onClick={() => open("mine/new")}>
    <PlusIcon /> 하나 더
  </button>
);

/** Shown before anything is saved: the answer someone who began a year ago would get. */
function Example({ market }: { market: Market }) {
  const holding = openPlan(market, { ticker: "SPY", amount: 10_000, every: "day", since: addMonths(market.dates.at(-1)!, -12) });
  return (
    <main className="mine">
      <h1>
        내 계좌는
        <br />왜 이럴까요?
      </h1>
      <button className="primary" onClick={() => open("mine/new")}>
        <PlusIcon /> 내 것 적기
      </button>
      <div className="panel">
        <p className="sample">
          <b>보기</b> {etfOf("SPY")!.name} {rhythm(holding.plan)}
        </p>
        <Result market={market} holdings={[holding]} sample />
      </div>
    </main>
  );
}

/** The one number someone came for, the way there, and what made it. */
function Result({ market, holdings, sample = false }: { market: Market; holdings: Holding[]; sample?: boolean }) {
  const to = lastDay(market);
  const Title = sample ? "h2" : "h1";
  const results = holdings.map((holding) => resultOf(market, holding)).filter((result): result is PlanResult => result !== null);
  if (!results.length) {
    return (
      <Title>
        아직 첫 구매
        <br />
        전이에요
      </Title>
    );
  }
  const putIn = results.reduce((sum, result) => sum + result.putIn, 0);
  const value = results.reduce((sum, result) => sum + result.value, 0);
  const lost = value < putIn;
  const gain = fineWon(Math.abs(value - putIn));
  const even = gain === won(0);
  // Rounded to 10,000 won, a gain of 3,682 won would read as "110,000 won became 110,000 won".
  const sum = gain === won(Math.abs(value - putIn)) ? won : roundWon;
  return (
    <>
      <Title className="result">
        {!even && <span className="spoken">{lost ? "마이너스" : "플러스"} </span>}
        <b data-lost={lost || undefined} data-long={gain.length > 7 || undefined}>
          {!even && <span aria-hidden="true">{lost ? "−" : "+"}</span>}
          {gain}
        </b>{" "}
        <small data-lost={lost || undefined}>{change(value / putIn)}</small>
      </Title>
      <Curve market={market} holdings={holdings} putIn={sum(putIn)} value={sum(value)} />
      <section className="why">
        <h2>왜 그럴까요?</h2>
        <ReasonBars reasons={addReasons(holdings.map(({ series, days, plan }) => reasons(market, series, days, plan.amount, to)))} />
        <p className="rate">
          1달러 {won(averageRate(market, holdings))} <span aria-hidden="true">→</span> {won(market.fx[to]!)}
        </p>
      </section>
    </>
  );
}

function Curve({ market, holdings, putIn, value }: { market: Market; holdings: Holding[]; putIn: string; value: string }) {
  const points = holdingsCurve(holdings, lastDay(market), 180);
  const [first, last] = [points[0], points.at(-1)];
  if (!first || !last || last.at - first.at < CHART_DAYS) {
    return (
      <p className="lead">
        {putIn} <span aria-hidden="true">→</span> {value}
      </p>
    );
  }
  const [began, newest] = [month(market.dates[first.at]!), day(market.dates[last.at]!)];
  return (
    <AccountChart
      points={points}
      label={`${began}부터 ${newest}까지, 넣은 돈 ${putIn}, 가진 돈 ${value}`}
      from={began}
      to={newest}
      putIn={putIn}
      value={value}
      describe={(point) => ({ title: fineWon(point.value), body: `${month(market.dates[point.at]!)}, 넣은 돈 ${fineWon(point.putIn)}` })}
    />
  );
}

/** A picture small enough to stand beside another. The words are behind a tap. */
const Tile = ({ title, sheet, children }: { title: string; sheet: string; children: ReactNode }) => (
  <button className="tile" onClick={() => openSheet(sheet)}>
    <strong>{title}</strong>
    {children}
  </button>
);

/** How far the price stands below its last high, against every earlier fall. */
function Fall({ market, etf }: { market: Market; etf: Etf }) {
  const { sheet } = useRoute();
  const { dates } = market;
  const series = market.series.get(etf.ticker)!;
  const { high, multiple, before, lows } = useMemo(() => ({ ...dip(series), lows: belowHigh(series, FALL_POINTS) }), [series]);
  if (multiple > DIP) return null;
  const waits = [...before].sort((a, b) => a.back - a.high - (b.back - b.high)).map(({ high, back }) => span(dates[high]!, dates[back]!));
  const times = waits.length;
  return (
    <>
      <Tile title={`최고보다 ${change(multiple)}, ${times ? `전에도 ${times}번` : "처음이에요"}`} sheet="falls">
        <Falls lows={lows} now={multiple} />
      </Tile>
      {sheet === "falls" && (
        <Sheet title={`${month(dates[high]!)}보다 ${lossSize(multiple)} 떨어졌어요`} onClose={close}>
          <FallChart lows={lows} now={multiple} label={`${month(dates[series.start]!)}부터 ${object(etf.name)} 산 사람이 겪은 하락, 가장 깊을 때 ${change(Math.min(...lows))}`} from={`${dates[series.start]!.slice(0, 4)}년`} to="지금" />
          <p className="lead">{times ? `전에도 ${times}번, 되찾는 데 ${times > 1 ? `${waits[0]}~${waits.at(-1)}` : waits[0]}` : "이만큼은 처음이에요"}</p>
          <p className="fact">원으로 본 가격이에요. 앞으로는 다를 수 있어요.</p>
          <CloseButton />
        </Sheet>
      )}
    </>
  );
}

/** Where this plan stands among people in history who had collected as long, and what became of them. */
function Others({ market, holding }: { market: Market; holding: Holding }) {
  const { sheet } = useRoute();
  const { series, days, plan } = holding;
  const result = resultOf(market, holding);
  const found = useMemo(() => result && peers(market, series, result.to - result.from + 1, result.multiple), [market, series, days, plan]);
  if (!found) return null;
  const me = Math.min(CROWD - 1, found.worseOff);
  const title = `옛날 100명 중 ${CROWD - me}등`;
  return (
    <>
      <Tile title={title} sheet="others">
        <People crowd={found.now} room={bloomReach(found.now.sizes)} me={me} />
      </Tile>
      {sheet === "others" && <OthersSheet peers={found} me={me} title={title} />}
    </>
  );
}

function OthersSheet({ peers: { now, later }, me, title }: { peers: Peers; me: number; title: string }) {
  const [ahead, setAhead] = useState(0);
  const crowd = later.find(({ years }) => years === ahead)?.crowd ?? now;
  const room = Math.max(...[now, ...later.map((one) => one.crowd)].map(({ sizes }) => bloomReach(sizes)));
  const lost = CROWD - crowd.winners;
  return (
    <Sheet title={title} onClose={close}>
      {later.length > 0 && (
        <div className="choice">
          {[0, ...later.map(({ years }) => years)].map((years) => (
            <button key={years} aria-pressed={years === ahead} onClick={() => setAhead(years)}>
              {years ? `${years}년 더` : "지금"}
            </button>
          ))}
        </div>
      )}
      <People crowd={crowd} room={room} me={crowd === now ? me : null} />
      <p className="lead" aria-live="polite">
        {ahead ? `${ahead}년 더 모으니 ` : ""}
        {lost ? `${lost}명이 마이너스였어요` : "모두 플러스였어요"}
      </p>
      <p className="fact">옛날에 나만큼 오래 모은 사람들이에요. 앞으로는 다를 수 있어요.</p>
      <CloseButton />
    </Sheet>
  );
}

const CloseButton = () => (
  <button className="primary" onClick={close}>
    닫기
  </button>
);

function People({ crowd, room, me }: { crowd: Crowd; room: number; me: number | null }) {
  const place = me === null ? null : bloom(crowd.sizes)[me]!;
  return (
    <span className="crowd">
      <Bloom crowd={crowd} room={room} picked={me} />
      {place && (
        <b className="me" style={{ left: `${50 + (50 * place.x) / room}%`, top: `${50 + (50 * place.y) / room}%` }}>
          나
        </b>
      )}
    </span>
  );
}

/** Such ETFs began after the worst falls of what they multiply, so their own past would only flatter them. */
function Leverage({ market, lever: { times, ticker } }: { market: Market; lever: NonNullable<Etf["lever"]> }) {
  const { fall, lows, start } = useMemo(() => {
    const imagined = multiplied(market, market.series.get(ticker)!, times);
    return { fall: worstDrop(imagined), lows: belowHigh(imagined, FALL_POINTS), start: imagined.start };
  }, [market, ticker, times]);
  const [high, low] = [month(market.dates[fall.high]!), month(market.dates[fall.low]!)];
  return (
    <section className="tile">
      <h2>
        {times}배는 {roundWon(SAMPLE)}이 {roundWon(SAMPLE * fall.multiple)}이 될 수도 있어요
      </h2>
      <FallChart lows={lows} label={`${high}부터 ${low}까지 ${lossSize(fall.multiple)} 떨어졌을 거예요`} from={`${market.dates[start]!.slice(0, 4)}년`} to="지금" />
      <p className="fact">
        {high}~{low}에 {times}배였다면
      </p>
    </section>
  );
}

function PlanRow({ market, holding, at }: { market: Market; holding: Holding; at: number }) {
  const result = resultOf(market, holding);
  return (
    <button className="plan" onClick={() => open(`mine/${at}`)}>
      <span>
        <strong>{etfOf(holding.plan.ticker)!.name}</strong>
        <small>{rhythm(holding.plan)}</small>
      </span>
      {result ? (
        <span>
          <strong>{fineWon(result.value)}</strong>
          <small data-lost={result.multiple < 1}>{change(result.multiple)}</small>
        </span>
      ) : (
        <span>
          <small>첫 구매 전</small>
        </span>
      )}
      <NextIcon />
    </button>
  );
}

export function removePlan(plan: Plan): void {
  let undo: (() => void) | undefined;
  update(({ plans }) => {
    const at = placeOf(plans, plan);
    const gone = plans[at];
    if (gone) undo = () => update((now) => ({ plans: now.plans.toSpliced(at, 0, gone) }));
    return { plans: plans.filter((one) => one !== gone) };
  });
  say(`${object(etfOf(plan.ticker)!.name)} 지웠어요`, undo);
}
