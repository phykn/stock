import { useLayoutEffect, useState } from "react";
import { addMonths, fromDay, toDay } from "../../feed/dates.js";
import { close, finish, open, openSheet, useRoute } from "../app/router.ts";
import { swapPlan, update, useSettings } from "../app/settings.ts";
import { change, day, fineWon, object, shortWon } from "../format.ts";
import type { Etf } from "../market/etfs.ts";
import { ETFS, OTHERS, etfOf } from "../market/etfs.ts";
import type { Market } from "../market/market.ts";
import { SAVINGS } from "../market/market.ts";
import type { Every, Plan } from "../market/plan.ts";
import { openPlan, planResult } from "../market/plan.ts";
import { AmountField } from "../ui/AmountField.tsx";
import { BackIcon } from "../ui/icons.tsx";
import { say } from "../ui/Toast.tsx";
import { useHeadingFocus } from "../ui/useHeadingFocus.ts";
import { EVERY, removePlan } from "./Mine.tsx";

const AGO = [
  { months: 0, label: "오늘" },
  { months: 6, label: "6개월 전" },
  { months: 12, label: "1년 전" },
  { months: 24, label: "2년 전" },
];

/** Today where the phone is, as "YYYY-MM-DD", which is how dates are written in Sweden. */
const phoneDay = () => new Date().toLocaleDateString("sv-SE");

const newId = () => Date.now().toString(36);

/** Adds a plan, or changes the saved one at `at`. A `fresh` one begins today, so nobody is shown a loss they never had. */
export function PlanForm({ market, at, ticker, fresh = false }: { market: Market; at?: number; ticker?: string; fresh?: boolean }) {
  const { plans, amount } = useSettings();
  const newest = market.dates.at(-1)!;
  const today = phoneDay();
  // Without a connection the newest prices can be older than a month.
  const latest = [today, addMonths(newest, 1)].sort().at(-1)!;
  // As it was when the form opened. By now another plan can stand at this place.
  const [saved] = useState(() => plans[at ?? -1]);
  const changing = useRoute().sheet === "pick";
  const [draft, setDraft] = useState<Omit<Plan, "ticker"> & { ticker: string | null }>(
    () => saved ?? { id: newId(), ticker: ticker ?? null, amount, every: "day", since: fresh ? today : addMonths(newest, -12) },
  );
  const set = (part: Partial<typeof draft>) => setDraft({ ...draft, ...part });
  const etf = draft.ticker ? etfOf(draft.ticker) : undefined;

  // The list and the form are long, and each starts at its own top.
  useLayoutEffect(() => void scrollTo(0, 0), [changing]);
  useHeadingFocus(changing);

  // From the list on its own screen, the back button leads from the form to the list again.
  if (!etf) return <Pick onBack={close} onPick={(choice) => open(`mine/new/${choice.ticker}`)} />;
  if (changing) {
    const pick = (choice: Etf) => {
      set({ ticker: choice.ticker });
      close();
    };
    return <Pick onBack={close} onPick={pick} />;
  }

  const plan: Plan = { ...draft, ticker: etf.ticker };
  const inRange = plan.since >= market.dates[0]! && plan.since <= latest;
  const holding = inRange && plan.amount ? openPlan(market, plan) : null;
  const result = holding && planResult(holding.series, holding.days, plan.amount, market.dates.length - 1);
  const ready = holding && (plan.until === undefined || (plan.until !== "" && result));

  // Another amount can put a mistake right or be a change in real life, and what was bought until then must not be lost.
  const differs = saved && (saved.ticker !== plan.ticker || saved.amount !== plan.amount || saved.every !== plan.every);
  const asks = ready && differs && saved.until === undefined && plan.until === undefined && openPlan(market, saved).days.length > 0;
  const changed = saved && plan.since > saved.since ? plan.since : today;

  const keep = (next: Plan[]) => {
    if (!update((now) => ({ plans: swapPlan(now.plans, saved, next) }))) say("이 브라우저에는 저장할 수 없어요. 닫으면 지워져요");
  };
  const save = () => {
    keep([plan]);
    void navigator.storage?.persist?.();
    if (at === undefined) finish("mine");
    else close();
  };
  const carryOn = () => {
    keep([{ ...saved!, since: plan.since < saved!.since ? plan.since : saved!.since, until: fromDay(toDay(changed) - 1) }, { ...plan, id: newId(), since: changed }]);
    finish("mine");
  };

  return (
    <main className="form">
      <Head title={at === undefined ? "모으는 것 적기" : "고치기"} />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (ready && !asks) save();
        }}
      >
        <div className="chosen">
          <h1>{etf.name}</h1>
          <button type="button" className="quiet" onClick={() => openSheet("pick")}>
            바꾸기
          </button>
        </div>
        <fieldset>
          <legend className="spoken">얼마나 자주 사나요?</legend>
          <div className="choice">
            {(Object.keys(EVERY) as Every[]).map((every) => (
              <button key={every} type="button" aria-pressed={plan.every === every} onClick={() => set({ every })}>
                {EVERY[every]}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="spoken">한 번에 얼마씩 사나요?</legend>
          <AmountField label="한 번에 사는 금액" value={plan.amount} onChange={(next) => set({ amount: next })} />
        </fieldset>
        <fieldset>
          <legend>언제부터 샀나요?</legend>
          <input className="date" type="date" aria-label="시작한 날" required min={market.dates[0]} max={latest} value={plan.since} onChange={(event) => set({ since: event.target.value })} />
          <div className="presets">
            {AGO.map(({ months, label }) => {
              const date = months ? addMonths(newest, -months) : today;
              return (
                <button key={months} type="button" aria-pressed={plan.since === date} onClick={() => set({ since: date })}>
                  {label}
                </button>
              );
            })}
          </div>
        </fieldset>
        {plan.until !== undefined && (
          <fieldset>
            <legend>언제까지?</legend>
            <input className="date" type="date" aria-label="마지막으로 산 날" required min={plan.since} max={today} value={plan.until} onChange={(event) => set({ until: event.target.value })} />
          </fieldset>
        )}
        <button type="button" className="quiet stop" onClick={() => set({ until: plan.until === undefined ? today : undefined })}>
          {plan.until === undefined ? "지금은 안 모아요" : "지금도 모아요"}
        </button>
        {asks ? (
          <fieldset aria-live="polite">
            <legend>
              그 전에는 {object(etfOf(saved.ticker)!.name)} {EVERY[saved.every]} {shortWon(saved.amount)}씩 모았나요?
            </legend>
            <button type="button" className="primary" onClick={carryOn}>
              네, {changed === today ? "오늘" : day(changed)}부터 바꿨어요
            </button>
            <button type="button" className="secondary" onClick={save}>
              아니요, 잘못 적었어요
            </button>
          </fieldset>
        ) : (
          <>
            <p className="preview" aria-live="polite">
              {ready && result ? `${fineWon(result.putIn)} → ${fineWon(result.value)} (${change(result.multiple)})` : ready ? "아직 첫 구매 전이에요" : !plan.amount ? "금액을 적어요" : "날짜를 확인해 주세요"}
            </p>
            <button className="primary" disabled={!ready}>
              저장
            </button>
          </>
        )}
        {at !== undefined && saved && (
          <button
            type="button"
            className="quiet remove"
            onClick={() => {
              removePlan(saved);
              finish("mine");
            }}
          >
            지우기
          </button>
        )}
      </form>
    </main>
  );
}

const Head = ({ title, onBack = close }: { title: string; onBack?: () => void }) => (
  <header className="bar">
    <button className="round" aria-label="뒤로" onClick={onBack}>
      <BackIcon />
    </button>
    <strong>{title}</strong>
  </header>
);

const Choices = ({ etfs, onPick }: { etfs: readonly Etf[]; onPick: (etf: Etf) => void }) => (
  <ul className="picks">
    {etfs.map((etf) => (
      <li key={etf.ticker}>
        <button onClick={() => onPick(etf)}>
          <strong>{etf.name}</strong>
          <small>{Object.keys(etf.funds).join(", ")}</small>
        </button>
      </li>
    ))}
  </ul>
);

function Pick({ onBack, onPick }: { onBack: () => void; onPick: (etf: Etf) => void }) {
  return (
    <main className="form">
      <Head title="모으는 것 적기" onBack={onBack} />
      <h1>무엇을 모으나요?</h1>
      <Choices etfs={ETFS.filter(({ ticker }) => ticker !== SAVINGS)} onPick={onPick} />
      <h2>그 밖에</h2>
      <Choices etfs={OTHERS} onPick={onPick} />
    </main>
  );
}
