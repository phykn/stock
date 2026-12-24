import { useEffect, useState } from "react";
import { useMarket } from "../data/useMarket.ts";
import { MAX_YEARS } from "../market/crowds.ts";
import { etfOf } from "../market/etfs.ts";
import type { Market } from "../market/market.ts";
import { Choose } from "../screens/Choose.tsx";
import { EtfScreen } from "../screens/Etf.tsx";
import { InstallSheet } from "../screens/Install.tsx";
import { Mine, PlanScreen } from "../screens/Mine.tsx";
import { PlanForm } from "../screens/PlanForm.tsx";
import { AboutSheet, AmountSheet } from "../screens/Sheets.tsx";
import { FlowerIcon, MineIcon } from "../ui/icons.tsx";
import { Slider } from "../ui/Slider.tsx";
import { Toast } from "../ui/Toast.tsx";
import { Trouble } from "../ui/Trouble.tsx";
import { finish, open, replace, useRoute } from "./router.ts";
import { update, useSettings } from "./settings.ts";

const HOLD_MS = 700;
const STEP_MS = 130;

/** Once per launch the years run from one up to the chosen number, which shows what the slider does without a word. */
function useOpening(ready: boolean, years: number): [years: number, stop: () => void] {
  const [at, setAt] = useState<number | null>(() => (matchMedia("(prefers-reduced-motion: reduce)").matches ? null : 1));
  useEffect(() => {
    if (!ready || at === null) return;
    const timer = setTimeout(() => setAt(at < years ? at + 1 : null), at === 1 ? HOLD_MS : STEP_MS);
    return () => clearTimeout(timer);
  }, [ready, at, years]);
  return [Math.min(at ?? years, years), () => setAt(null)];
}

export function App() {
  const { market, failed, retry } = useMarket();
  if (market) return <Screens market={market} />;
  if (!failed) {
    return (
      <main className="wait" role="status">
        <FlowerIcon />
        시세를 불러오고 있어요
      </main>
    );
  }
  return <Trouble title="시세를 불러오지 못했어요" text="인터넷 연결을 확인하고 다시 눌러 주세요." button="다시 불러오기" onClick={retry} />;
}

function Screens({ market }: { market: Market }) {
  const settings = useSettings();
  const { screen, sheet } = useRoute();
  const [name = "", second, third, fourth] = screen;
  const etf = etfOf(name);
  const choosing = name !== "mine" && !etf;
  const form = name === "mine" && (second === "new" || second === "edit");
  const [years, stopOpening] = useOpening(choosing && !sheet, settings.years);

  // A shared link such as "#/SPY/15" carries its number of years.
  const shared = etf && second ? Number(second) : null;
  useEffect(() => {
    if (shared === null) return;
    if (Number.isInteger(shared) && shared >= 1 && shared <= MAX_YEARS) update({ years: shared });
    replace(name);
  }, [shared, name]);

  const title = etf?.name ?? (name === "mine" ? "내 모으기" : null);
  useEffect(() => void (document.title = title ? `${title} - 뭘 모을까?` : "뭘 모을까?"), [title]);

  return (
    <div className="app">
      {choosing && <Choose market={market} years={years} />}
      {etf && <EtfScreen key={etf.ticker} market={market} etf={etf} />}
      {name === "mine" && !second && <Mine market={market} />}
      {name === "mine" && second && !form && <PlanScreen market={market} at={Number(second)} />}
      {form && second === "new" && <PlanForm key={`new ${third}`} market={market} {...(third ? { ticker: third } : {})} fresh={fourth === "today"} />}
      {form && second === "edit" && <PlanForm key={third} market={market} at={Number(third)} />}

      {!form && (
        <footer className="dock">
          {name !== "mine" && (
            <Slider
              label="모으는 기간"
              min={1}
              max={MAX_YEARS}
              value={choosing ? years : settings.years}
              say={(value) => `${value}년`}
              onChange={(next) => {
                stopOpening();
                update({ years: next });
              }}
            />
          )}
          {!etf && (
            <nav className="tabs">
              <button aria-current={choosing ? "page" : undefined} onClick={() => !choosing && finish("")}>
                <FlowerIcon />
                고르기
              </button>
              <button aria-current={!choosing ? "page" : undefined} onClick={() => (choosing ? open("mine") : second && finish("mine"))}>
                <MineIcon />내 모으기
              </button>
            </nav>
          )}
        </footer>
      )}

      {sheet === "amount" && <AmountSheet />}
      {sheet === "about" && <AboutSheet market={market} />}
      {sheet === "install" && <InstallSheet />}
      <Toast />
    </div>
  );
}
